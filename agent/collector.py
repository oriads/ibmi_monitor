import time
import json
import requests
import random
import os
import sys

import logging

import logging
import pyodbc

# Configuration
API_URL = "http://localhost:5025/api/metrics"
import time
import json
import requests
import random
import os
import sys
import logging
import pyodbc

# Configuration
API_URL = "http://localhost:5025/api/metrics"
INTERVAL = 5  # Seconds
MOCK_MODE = False # Set to False to use ODBC
CONFIG_FILE = "config.json"

# Environments
ENVIRONMENTS = {
    "DEV": "172.30.143.218",
    "QA":  "172.30.143.226",
    "PROD": "172.30.143.234"
}

def load_config():
    try:
        if os.path.exists(CONFIG_FILE):
            with open(CONFIG_FILE, 'r') as f:
                return json.load(f)
    except Exception as e:
        logging.error(f"Error loading config: {e}")
    return None

def get_db_connection():
    """Establishes an ODBC connection to the IBM i"""
    config = load_config()
    if not config or not config.get("db_user"):
        logging.warning("No credentials found in config.json. Waiting for configuration...")
        return None

    current_env = config.get("env", "DEV")
    ip = ENVIRONMENTS.get(current_env)
    
    try:
        # IBM i Access ODBC Driver connection string
        conn_str = (
            f"DRIVER={{IBM i Access ODBC Driver}};"
            f"SYSTEM={ip};"
            f"UID={config['db_user']};"
            f"PWD={config['db_password']};"
            f"Naming=1;DBQ=QGPL;"
        )
        conn = pyodbc.connect(conn_str)
        logging.info(f"Connected to {current_env} ({ip})")
        return conn
    except Exception as e:
        # Check for authentication errors to prevent account lockout
        error_str = str(e)
        if '28000' in error_str or 'CWBSY0011' in error_str:
            logging.critical(f"AUTHENTICATION ERROR: {error_str}")
            logging.critical("STOPPING AGENT TO PREVENT ACCOUNT LOCKOUT. Please fix config.json or enable the user.")
            sys.exit(1)
            
        logging.error(f"Failed to connect to {current_env} ({ip}): {e}")
        return None

# Setup Logging
logging.basicConfig(
    filename='agent.log',
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
console = logging.StreamHandler()
console.setLevel(logging.INFO)
formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
console.setFormatter(formatter)
logging.getLogger('').addHandler(console)

def get_system_status(conn):
    """
    Fetches system status (CPU, ASP, Jobs) using existing connection
    """
    if MOCK_MODE:
        return {
            "cpu_usage": round(random.uniform(10, 90), 2),
            "asp_usage": round(random.uniform(40, 80), 2),
            "active_jobs": random.randint(100, 500),
            "timestamp": time.time()
        }
    else:
        try:
            cursor = conn.cursor()
            
            # Query combining SYSTEM_STATUS_INFO_BASIC and SYSTEM_ACTIVITY_INFO
            # This provides a more robust view of system health
            sql = """
            SELECT 
                a.SYSTEM_ASP_USED,
                a.ACTIVE_JOBS_IN_SYSTEM,
                b.AVERAGE_CPU_UTILIZATION
            FROM QSYS2.SYSTEM_STATUS_INFO_BASIC AS a
            JOIN TABLE(QSYS2.SYSTEM_ACTIVITY_INFO()) AS b
            ON 1=1
            """
            cursor.execute(sql)
            row = cursor.fetchone()
            logging.info(f"DEBUG: Raw System Status Row: {row}")
            
            return {
                "cpu_usage": float(row[2]) if row[2] else 0.0,
                "asp_usage": float(row[0]) if row[0] else 0.0,
                "active_jobs": int(row[1]) if row[1] else 0,
                "timestamp": time.time()
            }
        except Exception as e:
            logging.error(f"Error fetching system status: {e}")
            return None

def get_top_jobs(conn):
    """
    Fetches top 5 jobs by CPU usage using existing connection
    """
    if MOCK_MODE:
        jobs = []
        for i in range(5):
            jobs.append({
                "job_name": f"JOB_{random.randint(1000,9999)}",
                "user": f"USER{random.randint(1,10)}",
                "cpu": round(random.uniform(0, 20), 2),
                "status": "RUN"
            })
        return jobs
    else:
        try:
            cursor = conn.cursor()
            
            # Query QSYS2.ACTIVE_JOB_INFO based on user request
            # We keep RESET_STATISTICS => 'YES' to calculate CPU % for the dashboard
            sql = """
            SELECT 
                JOB_NAME, 
                AUTHORIZATION_NAME, 
                CPU_TIME, 
                JOB_STATUS,
                SUBSYSTEM
            FROM TABLE(QSYS2.ACTIVE_JOB_INFO(
                RESET_STATISTICS => 'YES',
                SUBSYSTEM_LIST_FILTER => '',
                JOB_NAME_FILTER => '*ALL',
                CURRENT_USER_LIST_FILTER => '',
                DETAILED_INFO => 'NONE'
            )) X
            ORDER BY SUBSYSTEM, JOB_STATUS, CPU_TIME DESC
            FETCH FIRST 100 ROWS ONLY
            """
            cursor.execute(sql)
            rows = cursor.fetchall()
            
            jobs = []
            for row in rows:
                jobs.append({
                    "job_name": row[0],
                    "user": row[1],
                    "cpu_ms": float(row[2]) if row[2] else 0.0,
                    "status": row[3],
                    "subsystem": row[4] if row[4] else 'N/A'
                })
            return jobs
        except Exception as e:
            logging.error(f"Error fetching jobs: {e}")
            return []

def get_subsystems(conn):
    """
    Fetches status of key subsystems using existing connection
    """
    if MOCK_MODE:
        return [
            {"name": "QINTER", "status": "ACTIVE"},
            {"name": "QBATCH", "status": "ACTIVE"},
            {"name": "QCTL", "status": "ACTIVE"},
            {"name": "QSPL", "status": "ACTIVE"}
        ]
    else:
        try:
            cursor = conn.cursor()
            
            # Query QSYS2.SUBSYSTEM_INFO
            sql = """
            SELECT SUBSYSTEM_DESCRIPTION, STATUS 
            FROM QSYS2.SUBSYSTEM_INFO
            """
            cursor.execute(sql)
            rows = cursor.fetchall()
            
            subsystems = []
            for row in rows:
                subsystems.append({
                    "name": row[0],
                    "status": row[1]
                })
            return subsystems
        except Exception as e:
            logging.error(f"Error fetching subsystems: {e}")
            return []

def main():
    logging.info(f"Starting IBM i Monitor Agent (Mock Mode: {MOCK_MODE})...")
    logging.info(f"Sending metrics to {API_URL}")
    
    conn = None
    
    while True:
        try:
            # Establish connection if not exists
            if not MOCK_MODE and conn is None:
                conn = get_db_connection()
                if not conn:
                    time.sleep(INTERVAL)
                    continue

            status = get_system_status(conn)
            jobs = get_top_jobs(conn)
            subsystems = get_subsystems(conn)
            
            if status:
                payload = {
                    "system": status,
                    "jobs": jobs,
                    "subsystems": subsystems
                }
                
                # Send data to Backend
                try:
                    response = requests.post(API_URL, json=payload)
                    if response.status_code == 200:
                        logging.info(f"Sent metrics: CPU {status['cpu_usage']}%")
                    else:
                        logging.error(f"Failed to send metrics: {response.status_code}")
                except Exception as req_err:
                     logging.error(f"Connection error: {req_err}")

                logging.info(f"Collected: CPU {status['cpu_usage']}% | Jobs: {len(jobs)}")
                
        except Exception as e:
            logging.error(f"Error in main loop: {e}")
            # Force reconnection on error
            if conn:
                try:
                    conn.close()
                except:
                    pass
                conn = None
            
        time.sleep(INTERVAL)

if __name__ == "__main__":
    main()
