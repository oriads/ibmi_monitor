const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const fs = require('fs');
const path = require('path');
const db = require('./database');
const authController = require('./authController');
const thresholdsController = require('./thresholdsController');
const { verifyToken, verifyAdmin } = require('./middleware');
const { logAction } = require('./auditService');
const { evaluateThresholds } = require('./alertService');

const app = express();
const PORT = 5025;
const LOG_FILE = path.join(__dirname, 'backend.log');

function log(message, type = 'INFO') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${type}] ${message}\n`;
    console.log(logMessage.trim());
    fs.appendFileSync(LOG_FILE, logMessage);
}

log('Starting Backend Server...', 'INFO');

app.use(cors());
app.use(bodyParser.json());

// Auth Routes
app.post('/api/login', authController.login);

// In-memory storage for the latest metrics
// In a production app, use a database (SQLite, TimescaleDB, etc.)
let currentMetrics = {
    system: {
        cpu_usage: 0,
        asp_usage: 0,
        active_jobs: 0,
        timestamp: Date.now()
    },
    jobs: []
};

// Root endpoint to check if server is running
app.get('/', (req, res) => {
    res.send('IBM i Monitor Backend is Running. Metrics available at /api/metrics');
});

// Endpoint for the Agent to push data
app.post('/api/metrics', (req, res) => {
    const data = req.body;
    log(`Received metrics from agent. CPU: ${data.system.cpu_usage}%`, 'INFO');

    if (data && data.system) {
        currentMetrics = data;
        // Persist metrics to DB
        db.run(`INSERT INTO metrics_history (cpu_usage, active_jobs, asp_usage, env) VALUES (?, ?, ?, ?)`,
            [data.system.cpu_usage, data.system.active_jobs, data.system.asp_usage, 'DEV']); // Env hardcoded for now

        res.status(200).json({ message: 'Metrics received' });
    } else {
        res.status(400).json({ message: 'Invalid data format' });
    }
});

// Kill Process Endpoint (Admin Only)
app.post('/api/kill-job', verifyToken, verifyAdmin, (req, res) => {
    const { jobName, user } = req.body;
    const adminUser = req.user.username;
    const ip = req.ip;

    // Log the attempt
    logAction(adminUser, 'KILL_PROCESS_ATTEMPT', `Target: ${jobName} User: ${user}`, ip);

    // In a real scenario, we would send a command to the Agent to kill the job
    // For now, we just log it and return success
    log(`[SECURITY] Admin ${adminUser} killed job ${jobName} owned by ${user}`, 'WARNING');
    logAction(adminUser, 'KILL_PROCESS_SUCCESS', `Killed ${jobName}`, ip);

    res.json({ message: `Job ${jobName} terminated successfully.` });
});

// Update Configuration Endpoint (Admin Only)
app.post('/api/config', verifyToken, verifyAdmin, (req, res) => {
    const { env, db_user, db_password } = req.body;
    const adminUser = req.user.username;

    // Path to agent config
    const configPath = path.join(__dirname, '../agent/config.json');

    const newConfig = {
        env,
        db_user,
        db_password
    };

    try {
        fs.writeFileSync(configPath, JSON.stringify(newConfig, null, 4));
        logAction(adminUser, 'UPDATE_CONFIG', `Updated IBM i credentials for ${env}`, req.ip);
        res.json({ message: 'Configuration updated successfully. Agent will pick up changes.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Failed to save configuration' });
    }
});

// Threshold Management Routes (Admin Only)
app.get('/api/thresholds', verifyToken, verifyAdmin, thresholdsController.getThresholds);
app.post('/api/thresholds', verifyToken, verifyAdmin, thresholdsController.createThreshold);
app.delete('/api/thresholds/:id', verifyToken, verifyAdmin, thresholdsController.deleteThreshold);

// Endpoint for the Dashboard to get data (Protected)
app.get('/api/metrics', verifyToken, (req, res) => {
    // Log who viewed the data (optional, can be noisy)
    // logAction(req.user.username, 'VIEW_METRICS', 'Viewed dashboard', req.ip);
    res.json(currentMetrics);
});

app.listen(PORT, () => {
    log(`Server running on http://localhost:${PORT}`, 'INFO');
});
