const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const DB_PATH = path.join(__dirname, 'monitor.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password_hash TEXT,
            role TEXT CHECK(role IN ('ADMIN', 'VIEWER'))
        )`);

        // Audit Logs Table
        db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            user TEXT,
            action TEXT,
            details TEXT,
            ip_address TEXT
        )`);

        // Metrics History Table (for persistence)
        db.run(`CREATE TABLE IF NOT EXISTS metrics_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            cpu_usage REAL,
            active_jobs INTEGER,
            asp_usage REAL,
            env TEXT
        )`);

        // Thresholds Table
        db.run(`CREATE TABLE IF NOT EXISTS thresholds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            metric_type TEXT, -- 'CPU', 'ASP', 'SUBSYSTEM', 'JOB_STATUS'
            target_name TEXT, -- 'Global', 'QBATCH', 'QINTER', 'NIGHT_JOB'
            operator TEXT,    -- '>', '<', '=', '!='
            value TEXT,       -- '90', 'ACTIVE', 'MSGW'
            severity TEXT     -- 'WARNING', 'CRITICAL'
        )`);

        // Alerts Table
        db.run(`CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            severity TEXT,
            message TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            resolved BOOLEAN DEFAULT 0
        )`);

        // Create Default Admin if not exists
        const adminUser = 'admin';
        const adminPass = 'admin123'; // Default password, should be changed
        const saltRounds = 10;

        db.get("SELECT * FROM users WHERE username = ?", [adminUser], (err, row) => {
            if (!row) {
                bcrypt.hash(adminPass, saltRounds, (err, hash) => {
                    if (err) console.error(err);
                    db.run("INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
                        [adminUser, hash, 'ADMIN'],
                        (err) => {
                            if (err) console.error(err);
                            else console.log('Default admin user created.');
                        }
                    );
                });
            }
        });
    });
}

module.exports = db;
