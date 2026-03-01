import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Activity, Server, Cpu, HardDrive, LogOut } from 'lucide-react';
import Login from './Login';
import Settings from './Settings';
import AlertRules from './AlertRules';
import './App.css';

// Configuration
const API_URL = 'http://localhost:5025/api/metrics';

// Placeholder for specialized dashboards
const OperatorDashboard = ({ metrics }) => (
    <div className="dashboard-view">
        <h2>Operator View</h2>
        <div className="status-traffic-light">
            <div className={`light ${metrics?.system?.cpu_usage > 90 ? 'red' : 'green'}`}>
                System Status: {metrics?.system?.cpu_usage > 90 ? 'CRITICAL' : 'NORMAL'}
            </div>
        </div>
        {/* QSYSOPR Message Queue will go here */}
    </div>
);

import { ChevronDown, ChevronRight } from 'lucide-react';

const SpecialistDashboard = ({ metrics, history }) => {
    const [expanded, setExpanded] = useState({});

    const toggleSubsystem = (subsystem) => {
        setExpanded(prev => ({ ...prev, [subsystem]: !prev[subsystem] }));
    };

    // Group jobs by subsystem
    const jobsBySubsystem = metrics?.jobs?.reduce((acc, job) => {
        const sub = job.subsystem || 'UNKNOWN';
        if (!acc[sub]) acc[sub] = [];
        acc[sub].push(job);
        return acc;
    }, {}) || {};

    return (
        <div className="dashboard-view">
            <h2>Specialist View</h2>
            <div className="charts-grid">
                <div className="card chart-card">
                    <h3>CPU History</h3>
                    <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={history}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#444" />
                                <XAxis dataKey="time" stroke="#888" />
                                <YAxis stroke="#888" />
                                <Tooltip contentStyle={{ backgroundColor: '#333', border: 'none' }} />
                                <Line type="monotone" dataKey="cpu" stroke="#00ff88" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card chart-card">
                    <h3>Active Jobs by Subsystem</h3>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Subsystem / Job</th>
                                    <th>User</th>
                                    <th>CPU (ms)</th>
                                    <th>Est. %</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(jobsBySubsystem).map(([subsystem, jobs]) => (
                                    <React.Fragment key={subsystem}>
                                        <tr className="subsystem-row" onClick={() => toggleSubsystem(subsystem)}>
                                            <td colSpan="5">
                                                <div className="subsystem-header">
                                                    {expanded[subsystem] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                                    <span className="status-dot green"></span>
                                                    <strong>{subsystem}</strong>
                                                    <span className="job-count">({jobs.length} jobs)</span>
                                                </div>
                                            </td>
                                        </tr>
                                        {expanded[subsystem] && jobs.map((job, index) => (
                                            <tr key={`${subsystem}-${index}`} className="job-row">
                                                <td style={{ paddingLeft: '40px' }}>{job.job_name}</td>
                                                <td>{job.user}</td>
                                                <td>{job.cpu_ms}</td>
                                                <td>
                                                    <div className="cpu-bar-container">
                                                        <div className="cpu-bar" style={{ width: `${Math.min((job.cpu_ms / 50) * 1, 100)}%` }}></div>
                                                        <span>{((job.cpu_ms / 5000) * 100).toFixed(1)}%</span>
                                                    </div>
                                                </td>
                                                <td><span className="job-status-text">{job.status}</span></td>
                                            </tr>
                                        ))}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

function Dashboard({ token, role, onLogout }) {
    const [metrics, setMetrics] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    const fetchMetrics = async () => {
        try {
            const response = await axios.get(API_URL, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = response.data;

            setMetrics(data);

            setHistory(prev => {
                const newPoint = {
                    time: new Date().toLocaleTimeString(),
                    cpu: data.system.cpu_usage,
                    active_jobs: data.system.active_jobs
                };
                const newHistory = [...prev, newPoint];
                if (newHistory.length > 20) newHistory.shift();
                return newHistory;
            });

            setLoading(false);
            setError(null);
        } catch (err) {
            console.error("Error fetching metrics:", err);
            if (err.response && err.response.status === 401) {
                onLogout(); // Token expired
            }
            setError("Could not connect to backend agent.");
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMetrics();
        const interval = setInterval(fetchMetrics, 5000);
        return () => clearInterval(interval);
    }, []);

    if (loading && !metrics) return <div className="loading">Connecting to IBM i Agent...</div>;
    if (error && !metrics) return <div className="error">{error}</div>;

    return (
        <div className="dashboard">
            <header className="header">
                <h1><Server className="icon" /> IBM i Process Monitor <span className="role-badge">{role}</span></h1>
                <div className="header-actions">
                    {role === 'ADMIN' && (
                        <>
                            <button onClick={() => navigate('/alerts')} className="settings-btn">Alert Rules</button>
                            <button onClick={() => navigate('/settings')} className="settings-btn">Settings</button>
                        </>
                    )}
                    <button onClick={onLogout} className="logout-btn"><LogOut size={18} /> Logout</button>
                </div>
            </header>

            <div className="stats-grid">
                <div className="card stat-card">
                    <div className="stat-icon"><Cpu /></div>
                    <div className="stat-info">
                        <h3>CPU Usage</h3>
                        <div className="value">{metrics?.system?.cpu_usage}%</div>
                    </div>
                </div>
                <div className="card stat-card">
                    <div className="stat-icon"><Activity /></div>
                    <div className="stat-info">
                        <h3>Active Jobs</h3>
                        <div className="value">{metrics?.system?.active_jobs}</div>
                    </div>
                </div>
                <div className="card stat-card">
                    <div className="stat-icon"><HardDrive /></div>
                    <div className="stat-info">
                        <h3>ASP Usage</h3>
                        <div className="value">{metrics?.system?.asp_usage}%</div>
                    </div>
                </div>
            </div>

            {/* Role-Based View Routing */}
            {role === 'ADMIN' || role === 'SPECIALIST' ? (
                <SpecialistDashboard metrics={metrics} history={history} />
            ) : (
                <OperatorDashboard metrics={metrics} />
            )}

        </div>
    );
}

function App() {
    const [token, setToken] = useState(sessionStorage.getItem('token'));
    const [role, setRole] = useState(sessionStorage.getItem('role'));

    const handleLogout = () => {
        setToken(null);
        setRole(null);
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('role');
    };

    return (
        <Router>
            <Routes>
                <Route path="/login" element={
                    !token ? <Login setToken={setToken} setRole={setRole} /> : <Navigate to="/dashboard" />
                } />
                <Route path="/dashboard" element={
                    token ? <Dashboard token={token} role={role} onLogout={handleLogout} /> : <Navigate to="/login" />
                } />
                <Route path="/settings" element={
                    token && role === 'ADMIN' ? <Settings token={token} /> : <Navigate to="/dashboard" />
                } />
                <Route path="/alerts" element={
                    token && role === 'ADMIN' ? <AlertRules token={token} /> : <Navigate to="/dashboard" />
                } />
                <Route path="*" element={<Navigate to="/dashboard" />} />
            </Routes>
        </Router>
    );
}

export default App;
