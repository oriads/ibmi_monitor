const db = require('./database');

function evaluateThresholds(metrics) {
    if (!metrics || !metrics.system) return;

    db.all("SELECT * FROM thresholds", [], (err, rules) => {
        if (err) return console.error("Error fetching thresholds:", err);

        rules.forEach(rule => {
            let triggered = false;
            let currentValue = null;

            // 1. Evaluate CPU / ASP
            if (rule.metric_type === 'CPU') {
                currentValue = metrics.system.cpu_usage;
                triggered = compare(currentValue, rule.operator, parseFloat(rule.value));
            } else if (rule.metric_type === 'ASP') {
                currentValue = metrics.system.asp_usage;
                triggered = compare(currentValue, rule.operator, parseFloat(rule.value));
            }
            // 2. Evaluate Subsystems
            else if (rule.metric_type === 'SUBSYSTEM' && metrics.subsystems) {
                const sub = metrics.subsystems.find(s => s.name === rule.target_name);
                if (sub) {
                    currentValue = sub.status;
                    triggered = compare(currentValue, rule.operator, rule.value);
                }
            }

            if (triggered) {
                createAlert(rule.severity, `Threshold Breached: ${rule.metric_type} ${rule.target_name || ''} is ${currentValue} (Rule: ${rule.operator} ${rule.value})`);
            }
        });
    });
}

function compare(actual, operator, target) {
    switch (operator) {
        case '>': return actual > target;
        case '<': return actual < target;
        case '=': return actual == target;
        case '!=': return actual != target;
        default: return false;
    }
}

function createAlert(severity, message) {
    // Check if a similar active alert exists to avoid spamming
    // For simplicity, we just insert for now. In production, we'd dedup.
    const sql = `INSERT INTO alerts (severity, message) VALUES (?, ?)`;
    db.run(sql, [severity, message], (err) => {
        if (err) console.error("Error creating alert:", err);
        else console.log(`[ALERT] ${severity}: ${message}`);
    });
}

module.exports = { evaluateThresholds };
