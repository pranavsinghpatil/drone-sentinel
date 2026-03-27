import { useEffect, useRef, useState } from 'react';
import ChatInterface from './components/ChatInterface';
import './index.css';

const API = 'http://localhost:8000';

function MetricRow({ label, value }) {
  return (
    <div className="metric-row">
      <span className="metric-label">{label}</span>
      <span className="metric-value">{value}</span>
    </div>
  );
}

export default function App() {
  const [status, setStatus] = useState('idle');
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [telemetry, setTelemetry] = useState({ altitude: 0, latitude: 0, longitude: 0, zone: '-' });
  const [timestamp, setTimestamp] = useState(0);
  const [frame, setFrame] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const sseRef = useRef(null);
  const logEndRef = useRef(null);

  const isRunning = status === 'running';

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const startPatrol = () => {
    if (isRunning) return;
    setStatus('running');
    setError('');
    setSummary(null);
    setLogs([]);
    setAlerts([]);
    setTimestamp(0);
    setFrame(null);

    const sse = new EventSource(`${API}/api/patrol/start`);
    sseRef.current = sse;

    sse.addEventListener('message', (event) => {
      const data = JSON.parse(event.data);

      if (data.status === 'completed') {
        sse.close();
        setStatus('done');
        if (data.reason === 'already_patrolling') {
          setError('A patrol is already running in another session.');
        }
        return;
      }

      setTimestamp(data.timestamp || 0);
      if (data.telemetry) setTelemetry(data.telemetry);
      if (data.frame_base64) setFrame(data.frame_base64);

      if (data.description) {
        setLogs((prev) => [...prev, { text: data.description, time: data.timestamp, zone: data.telemetry?.zone || '-' }]);
      }

      if (data.new_alerts?.length) {
        const next = data.new_alerts.map((text) => ({
          id: crypto.randomUUID(),
          text,
          time: data.timestamp,
          thumb: data.frame_base64 || null,
        }));
        setAlerts((prev) => [...prev, ...next]);
      }
    });

    sse.onerror = () => {
      sse.close();
      setStatus('idle');
      setError('Connection lost. Check backend server.');
    };
  };

  const stopPatrol = () => {
    sseRef.current?.close();
    setStatus('done');
  };

  const fetchSummary = async () => {
    try {
      const res = await fetch(`${API}/api/qa/summary`);
      const data = await res.json();
      setSummary(data.summary || 'No summary available.');
    } catch {
      setSummary('Failed to fetch summary.');
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="title-wrap">
          <h1>Security Patrol Dashboard</h1>
          <p>Real-time monitoring and incident review</p>
        </div>
        <div className={`status-pill ${isRunning ? 'live' : ''}`}>
          {isRunning ? 'Running' : status === 'done' ? 'Completed' : 'Idle'}
        </div>
      </header>

      <main className="content">
        <section className="video-panel card">
          <div className="card-title">Live Feed</div>
          <div className="video-frame">
            {frame ? (
              <>
                <img src={`data:image/jpeg;base64,${frame}`} alt="Drone feed" />
                <div className="corner tl" />
                <div className="corner tr" />
                <div className="corner bl" />
                <div className="corner br" />
                {isRunning && <div className="hud-label-rec">LINK ACTIVE</div>}
              </>
            ) : (
              <div className="empty-feed">AWAITING VIDEO LINK</div>
            )}
          </div>
          <div className="video-meta">
            <span>UPTIME: {timestamp.toFixed(1)}s</span>
            <span>ZONE: {telemetry.zone || 'P-01'}</span>
          </div>
        </section>

        <aside className="right-col">
          <section className="card">
            <div className="card-title">Telemetry</div>
            <MetricRow label="Latitude" value={`${telemetry.latitude.toFixed(4)}`} />
            <MetricRow label="Longitude" value={`${telemetry.longitude.toFixed(4)}`} />
            <MetricRow label="Altitude" value={`${telemetry.altitude.toFixed(1)} m`} />
            <MetricRow label="Zone" value={telemetry.zone || '-'} />
          </section>

          <section className="card grow">
            <div className="card-title">Analysis Log</div>
            <div className="scroll-list">
              {logs.length === 0 ? (
                <div className="empty-text">No analysis events yet.</div>
              ) : (
                logs.map((log, idx) => (
                  <div className="log-item" key={`${log.time}-${idx}`}>
                    <div className="log-meta">T+{log.time?.toFixed(1)}s | {log.zone}</div>
                    <div>{log.text}</div>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </section>

          <section className="card">
            <div className="card-title">Alerts ({alerts.length})</div>
            <div className="scroll-list alerts">
              {alerts.length === 0 ? (
                <div className="empty-text">No alerts.</div>
              ) : (
                alerts.slice().reverse().map((alert) => (
                  <div className="alert-item" key={alert.id}>
                    {alert.thumb && <img src={`data:image/jpeg;base64,${alert.thumb}`} alt="Alert evidence" />}
                    <div>
                      <div className="alert-text">{alert.text}</div>
                      <div className="alert-time">T+{alert.time?.toFixed(1)}s</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </main>

      <footer className="toolbar">
        <div className="actions">
          <button className="btn primary" onClick={isRunning ? stopPatrol : startPatrol}>
            {isRunning ? 'Stop Patrol' : 'Start Patrol'}
          </button>
          <button className="btn" onClick={fetchSummary} disabled={isRunning || logs.length === 0}>
            Generate Summary
          </button>
        </div>
        {error && <div className="error-text">{error}</div>}
      </footer>

      <button className="chat-fab" onClick={() => setChatOpen((v) => !v)} title="Open assistant">
        Chat
      </button>
      <div className={`chat-widget ${chatOpen ? '' : 'hidden'}`}>
        <ChatInterface onClose={() => setChatOpen(false)} />
      </div>

      {summary && (
        <div className="modal-backdrop" onClick={() => setSummary(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>Patrol Summary</strong>
              <button className="modal-close" onClick={() => setSummary(null)}>x</button>
            </div>
            <div className="modal-body">{summary}</div>
          </div>
        </div>
      )}
    </div>
  );
}
