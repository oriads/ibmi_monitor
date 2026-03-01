const db = require('./database');

function logAction(user, action, details, ip) {
    const sql = `INSERT INTO audit_logs (user, action, details, ip_address) VALUES (?, ?, ?, ?)`;
    db.run(sql, [user, action, details, ip], (err) => {
        if (err) {
            console.error('Error writing to audit log:', err.message);
        }
    });
}

module.exports = { logAction };
