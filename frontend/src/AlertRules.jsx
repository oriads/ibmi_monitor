import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Trash2, Plus, ArrowLeft, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './AlertRules.css';

const API_URL = 'http://localhost:5025/api/thresholds';

function AlertRules({ token }) {
    const [thresholds, setThresholds] = useState([]);
    const [metricType, setMetricType] = useState('CPU');
    const [targetName, setTargetName] = useState('');
    const [operator, setOperator] = useState('>');
    const [value, setValue] = useState('');
    const [severity, setSeverity] = useState('WARNING');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const fetchThresholds = async () => {
        try {
            const response = await axios.get(API_URL, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setThresholds(response.data);
        } catch (err) {
            console.error(err);
            setError('Failed to load thresholds');
        }
    };

    useEffect(() => {
        fetchThresholds();
    }, []);

    const handleCreate = async (e) => {
        e.preventDefault();
        try {
            await axios.post(API_URL, {
                metric_type: metricType,
                target_name: targetName,
                operator,
                value,
                severity
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchThresholds();
            setTargetName('');
            setValue('');
        } catch (err) {
            setError('Failed to create rule');
        }
    };

    const handleDelete = async (id) => {
        try {
            await axios.delete(`${API_URL}/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchThresholds();
        } catch (err) {
            setError('Failed to delete rule');
        }
    };

    return (
        <div className="alerts-container">
            <div className="alerts-card">
                <div className="alerts-header">
                    <button onClick={() => navigate('/dashboard')} className="back-btn">
                        <ArrowLeft size={20} /> Back
                    </button>
                    <h2>Alert Rules</h2>
                </div>

                <div className="create-rule-section">
                    <h3>Create New Rule</h3>
                    <form onSubmit={handleCreate} className="rule-form">
                        <select value={metricType} onChange={(e) => setMetricType(e.target.value)}>
                            <option value="CPU">CPU Usage</option>
                            <option value="ASP">ASP Usage</option>
                            <option value="SUBSYSTEM">Subsystem Status</option>
                        </select>

                        {metricType === 'SUBSYSTEM' && (
                            <input
                                type="text"
                                placeholder="Subsystem Name (e.g. QBATCH)"
                                value={targetName}
                                onChange={(e) => setTargetName(e.target.value)}
                                required
                            />
                        )}

                        <select value={operator} onChange={(e) => setOperator(e.target.value)}>
                            <option value=">">&gt; (Greater than)</option>
                            <option value="<">&lt; (Less than)</option>
                            <option value="=">= (Equals)</option>
                            <option value="!=">!= (Not Equals)</option>
                        </select>

                        <input
                            type="text"
                            placeholder="Value (e.g. 90 or ACTIVE)"
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            required
                        />

                        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                            <option value="WARNING">Warning</option>
                            <option value="CRITICAL">Critical</option>
                        </select>

                        <button type="submit" className="add-btn"><Plus size={18} /></button>
                    </form>
                </div>

                <div className="rules-list">
                    <h3>Active Rules</h3>
                    {thresholds.length === 0 ? (
                        <p className="no-data">No rules defined.</p>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>Metric</th>
                                    <th>Condition</th>
                                    <th>Severity</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {thresholds.map(rule => (
                                    <tr key={rule.id}>
                                        <td>{rule.metric_type} {rule.target_name ? `(${rule.target_name})` : ''}</td>
                                        <td>{rule.operator} {rule.value}</td>
                                        <td>
                                            <span className={`severity-badge ${rule.severity.toLowerCase()}`}>
                                                {rule.severity}
                                            </span>
                                        </td>
                                        <td>
                                            <button onClick={() => handleDelete(rule.id)} className="delete-btn">
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

export default AlertRules;
