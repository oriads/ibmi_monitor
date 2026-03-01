const db = require('./database');
const { logAction } = require('./auditService');

exports.getThresholds = (req, res) => {
    db.all("SELECT * FROM thresholds", [], (err, rows) => {
        if (err) return res.status(500).json({ message: err.message });
        res.json(rows);
    });
};

exports.createThreshold = (req, res) => {
    const { metric_type, target_name, operator, value, severity } = req.body;
    const user = req.user.username;

    const sql = `INSERT INTO thresholds (metric_type, target_name, operator, value, severity) VALUES (?, ?, ?, ?, ?)`;
    db.run(sql, [metric_type, target_name, operator, value, severity], function (err) {
        if (err) return res.status(500).json({ message: err.message });

        logAction(user, 'CREATE_THRESHOLD', `Created rule: ${metric_type} ${operator} ${value}`, req.ip);
        res.json({ id: this.lastID, message: 'Threshold created' });
    });
};

exports.deleteThreshold = (req, res) => {
    const { id } = req.params;
    const user = req.user.username;

    db.run("DELETE FROM thresholds WHERE id = ?", [id], function (err) {
        if (err) return res.status(500).json({ message: err.message });

        logAction(user, 'DELETE_THRESHOLD', `Deleted rule ID: ${id}`, req.ip);
        res.json({ message: 'Threshold deleted' });
    });
};
