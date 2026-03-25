import React, { useState, useEffect, useRef } from 'react';
import VideoHUD from './components/VideoHUD';
import LiveLogs from './components/LiveLogs';
import ChatInterface from './components/ChatInterface';
import './index.css';

function App() {
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [telemetry, setTelemetry] = useState({ altitude: 0, latitude: 0, longitude: 0, zone: '-' });
  const [isPatrolling, setIsPatrolling] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const eventSourceRef = useRef(null);

  const startPatrol = () => {
    if (isPatrolling) return;
    setLogs([]); setAlerts([]); setIsPatrolling(true);

    const sse = new EventSource('http://localhost:8000/api/patrol/start');
    eventSourceRef.current = sse;

    sse.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.status === 'completed') { sse.close(); setIsPatrolling(false); return; }
      
      setTelemetry(data.telemetry);
      if (data.description) setLogs(p => [...p, { time: data.timestamp, text: data.description }]);
      if (data.new_alerts?.length > 0) setAlerts(p => [...p, ...data.new_alerts]);
    });
  };

  return (
    <div className="main-wrapper">
      <header className="header">
        <div className="mono" style={{fontWeight: 700, fontSize: '0.9rem', color: '#fff'}}>NEXUS // SEC-OPS</div>
        <div className="mono small">{isPatrolling ? '● LIVE ENCRYPTED LINK' : '● SIGNAL OFFLINE'}</div>
      </header>

      <main className="video-container">
        <VideoHUD isPatrolling={isPatrolling} telemetry={telemetry} />
      </main>

      <aside className="sidebar">
        <div className="tab-header">Activity Feed</div>
        <div className="feed-container">
          <LiveLogs logs={logs} alerts={alerts} />
        </div>
      </aside>

      <footer className="footer">
        <button className="btn-start" onClick={startPatrol} disabled={isPatrolling}>
          {isPatrolling ? 'Mission Active' : 'Engage Mission'}
        </button>
        <div className="mono small">GPS: {telemetry.latitude.toFixed(4)}N, {telemetry.longitude.toFixed(4)}W | ALT: {telemetry.altitude.toFixed(1)}m</div>
      </footer>

      <div className="bot-trigger" onClick={() => setIsChatOpen(!isChatOpen)}>💬</div>
      <div className={`bot-panel ${isChatOpen ? '' : 'hidden'}`}>
        <ChatInterface isPatrolling={isPatrolling} onClose={() => setIsChatOpen(false)} />
      </div>
    </div>
  );
}

export default App;
