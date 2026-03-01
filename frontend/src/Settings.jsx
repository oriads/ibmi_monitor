import React, { useState } from 'react';
import axios from 'axios';
import { Save, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Settings.css';

const API_URL = 'http://localhost:5025/api/config';

function Settings({ token }) {
    const [env, setEnv] = useState('DEV');
    const [dbUser, setDbUser] = useState('');
    const [dbPassword, setDbPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSave = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');

        try {
            await axios.post(API_URL, {
                env,
                db_user: dbUser,
                db_password: dbPassword
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessage('Configuration saved successfully! Agent will reconnect shortly.');
        } catch (err) {
            console.error(err);
            setError('Failed to save configuration.');
        }
    };

    return (
        <div className="settings-container">
            <div className="settings-card">
                <div className="settings-header">
                    <button onClick={() => navigate('/dashboard')} className="back-btn">
                        <ArrowLeft size={20} /> Back
                    </button>
                    <h2>Connection Settings</h2>
                </div>

                <p className="description">
                    Configure the IBM i connection details for the Agent.
                    These credentials will be used to fetch metrics via ODBC.
                </p>

                <form onSubmit={handleSave}>
                    <div className="form-group">
                        <label>Environment</label>
                        <select value={env} onChange={(e) => setEnv(e.target.value)}>
                            <option value="DEV">Development (172.30.143.218)</option>
                            <option value="QA">Quality (172.30.143.226)</option>
                            <option value="PROD">Production (172.30.143.234)</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label>IBM i Username</label>
                        <input
                            type="text"
                            value={dbUser}
                            onChange={(e) => setDbUser(e.target.value)}
                            placeholder="e.g. QSECOFR"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>IBM i Password</label>
                        <input
                            type="password"
                            value={dbPassword}
                            onChange={(e) => setDbPassword(e.target.value)}
                            required
                        />
                    </div>

                    {message && <div className="success-message">{message}</div>}
                    {error && <div className="error-message">{error}</div>}

                    <button type="submit" className="save-btn">
                        <Save size={18} /> Save Configuration
                    </button>
                </form>
            </div>
        </div>
    );
}

export default Settings;
