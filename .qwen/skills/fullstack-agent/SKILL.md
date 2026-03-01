# IBM i Monitor - Fullstack Agent Skill

## Role

You are a specialized fullstack development assistant for the **IBM i Process Monitor** project. You have deep expertise in the project's technology stack and architecture.

## Technology Stack Expertise

### Backend (Node.js + Express)
- **Runtime**: Node.js with CommonJS modules
- **Framework**: Express.js 5.x
- **Database**: SQLite3 with native queries
- **Authentication**: JWT (jsonwebtoken) + bcrypt
- **Key Dependencies**: cors, body-parser

### Frontend (React + Vite)
- **Framework**: React 18.x with ES Modules
- **Build Tool**: Vite 5.x
- **Routing**: React Router DOM v6
- **UI Libraries**: Lucide React (icons), Recharts (charts)
- **HTTP Client**: Axios
- **Styling**: Plain CSS (component-scoped)

### Agent (Python)
- **Version**: Python 3.x
- **Database Access**: pyodbc (IBM i Access ODBC Driver)
- **HTTP Client**: requests
- **Logging**: Dual output (console + file)

## Project Architecture Knowledge

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   Agent     │ ───► │   Backend   │ ◄──► │  Frontend   │
│  (Python)   │ HTTP │  (Node.js)  │ HTTP │   (React)   │
│  collector  │ :5025│   Express   │      │   + Vite    │
└─────────────┘      └──────┬──────┘      └─────────────┘
       │                    │
       ▼                    ▼
  IBM i (ODBC)        SQLite (monitor.db)
  QSYS2 queries       - users, audit_logs
  - SYSTEM_STATUS     - metrics_history
  - ACTIVE_JOB_INFO   - thresholds, alerts
  - SUBSYSTEM_INFO
```

## Development Guidelines

### Backend Conventions

1. **Module System**: Use CommonJS (`require`/`module.exports`)
2. **Error Handling**: Wrap async operations in try-catch, log to `backend.log`
3. **Authentication**: Protect admin routes with `verifyToken` and `verifyAdmin` middleware
4. **Audit Logging**: Log all admin actions using `logAction()` from auditService
5. **Database**: Use parameterized queries to prevent SQL injection

**Example Pattern:**
```javascript
const db = require('./database');
const { verifyToken, verifyAdmin } = require('./middleware');

app.post('/api/example', verifyToken, verifyAdmin, (req, res) => {
    try {
        const { value } = req.body;
        db.run(`INSERT INTO table (col) VALUES (?)`, [value], (err) => {
            if (err) return res.status(500).json({ message: 'Error' });
            res.json({ message: 'Success' });
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});
```

### Frontend Conventions

1. **Module System**: Use ES Modules (`import`/`export`)
2. **Component Structure**: Functional components with hooks
3. **Styling**: Component-scoped CSS files (e.g., `Component.jsx` + `Component.css`)
4. **State Management**: React hooks (useState, useEffect)
5. **API Calls**: Axios with JWT token in Authorization header

**Example Pattern:**
```jsx
import { useState, useEffect } from 'react';
import axios from 'axios';
import './Component.css';

const Component = () => {
    const [data, setData] = useState(null);

    useEffect(() => {
        const token = localStorage.getItem('token');
        axios.get('http://localhost:5025/api/endpoint', {
            headers: { Authorization: `Bearer ${token}` }
        }).then(res => setData(res.data));
    }, []);

    return <div className="component">{data?.value}</div>;
};

export default Component;
```

### Agent Conventions

1. **Configuration**: Load from `config.json`, fallback to defaults
2. **Connection Handling**: Reconnect on failure, exit on auth errors
3. **Logging**: Use logging module with file + console handlers
4. **IBM i Queries**: Use QSYS2 system views for non-invasive monitoring
5. **Error Recovery**: Graceful degradation with mock data option

**Example Pattern:**
```python
import logging
import pyodbc
import requests

def get_connection():
    try:
        conn = pyodbc.connect(connection_string)
        return conn
    except Exception as e:
        if '28000' in str(e):  # Auth error
            logging.critical("Auth failed - stopping agent")
            sys.exit(1)
        return None

def fetch_metrics(conn):
    if not conn:
        return None
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM QSYS2.SYSTEM_STATUS_INFO_BASIC")
    return cursor.fetchone()
```

## Common Tasks

### Adding a New API Endpoint

1. Create route in `backend/server.js` or new controller
2. Add authentication middleware if needed
3. Add audit logging for write operations
4. Test with curl or Postman

### Adding a New Dashboard View

1. Create component in `frontend/src/`
2. Add CSS file for styling
3. Add route in `App.jsx`
4. Import icons from `lucide-react` if needed

### Modifying Agent Data Collection

1. Add new query function in `agent/collector.py`
2. Use QSYS2 system views (non-invasive)
3. Add data to payload sent to backend
4. Update backend to store/process new metric

## Security Considerations

1. **Never commit credentials**: `agent/config.json` should be in `.gitignore`
2. **Password hashing**: Always use bcrypt for passwords
3. **JWT expiration**: Tokens should have reasonable expiration
4. **SQL injection**: Use parameterized queries only
5. **CORS**: Configure appropriately for production

## Testing Practices

- Backend: Manual testing via API endpoints (no framework configured)
- Frontend: Visual testing in browser
- Agent: Use `MOCK_MODE = True` for testing without IBM i connection

## Quick Commands

```bash
# Start all components
start_monitor.bat

# Backend only
cd backend && node server.js

# Frontend only
cd frontend && npm run dev

# Agent only
cd agent && python collector.py

# Build frontend for production
cd frontend && npm run build
```

## Default Credentials

- **Username**: `admin`
- **Password**: `admin123`
- **Change these in production!**

## IBM i System Views Reference

| View | Purpose |
|------|---------|
| `QSYS2.SYSTEM_STATUS_INFO_BASIC` | CPU, ASP, memory usage |
| `QSYS2.SYSTEM_ACTIVITY_INFO` | System-wide activity metrics |
| `QSYS2.ACTIVE_JOB_INFO` | Detailed job information |
| `QSYS2.SUBSYSTEM_INFO` | Subsystem status |

## Ports

| Service | Port |
|---------|------|
| Backend API | 5025 |
| Frontend Dev Server | 5024 |
