const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const db = require('./database');
const { logAction } = require('./auditService');

const SECRET_KEY = 'YOUR_SECRET_KEY_HERE'; // In production, use env var

exports.login = (req, res) => {
    const { username, password } = req.body;
    const ip = req.ip;

    db.get("SELECT * FROM users WHERE username = ?", [username], (err, user) => {
        if (err) return res.status(500).json({ message: 'Server error' });
        if (!user) {
            logAction(username, 'LOGIN_FAILED', 'User not found', ip);
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        bcrypt.compare(password, user.password_hash, (err, result) => {
            if (result) {
                const token = jwt.sign(
                    { id: user.id, username: user.username, role: user.role },
                    SECRET_KEY,
                    { expiresIn: '1h' } // Token expires in 1 hour (Session Kill)
                );
                logAction(username, 'LOGIN_SUCCESS', 'User logged in', ip);
                res.json({ token, role: user.role });
            } else {
                logAction(username, 'LOGIN_FAILED', 'Incorrect password', ip);
                res.status(401).json({ message: 'Invalid credentials' });
            }
        });
    });
};
