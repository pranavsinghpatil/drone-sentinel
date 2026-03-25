import React, { useState, useEffect, useRef } from 'react';
import VideoHUD from './components/VideoHUD';
import LiveLogs from './components/LiveLogs';
import AlertPanel from './components/AlertPanel';
import ChatInterface from './components/ChatInterface';
import './index.css';

function App() {
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [telemetry, setTelemetry] = useState({ altitude: 0, latitude: 0, longitude: 0, zone: '-' });
  const [timestamp, setTimestamp] = useState(0);
  const [isPatrolling, setIsPatrolling] = useState(false);
  const eventSourceRef = useRef(null);

  const startPatrol = () => {
    if (isPatrolling) return;
    
    // Clear state
    setLogs([]);
    setAlerts([]);
    setTimestamp(0);
    setIsPatrolling(true);

    const sse = new EventSource('http://localhost:8000/api/patrol/start');
    eventSourceRef.current = sse;

    sse.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.status === 'completed') {
        sse.close();
        setIsPatrolling(false);
        return;
      }
      
      // Update State from SSE Payload
      setTimestamp(data.timestamp);
      setTelemetry(data.telemetry);
      
      if (data.description) {
         setLogs(prev => [...prev, { time: data.timestamp, text: data.description, zone: data.telemetry.zone }]);
      }
      
      if (data.new_alerts && data.new_alerts.length > 0) {
         setAlerts(prev => [...prev, ...data.new_alerts.map(a => ({ id: Math.random(), text: a, time: data.timestamp }))]);
      }
    });

    sse.addEventListener('error', (e) => {
      console.error("SSE Error:", e);
      sse.close();
      setIsPatrolling(false);
    });
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  return (
    <div className="dashboard-grid">
      <header className="header-span">
         <div className="header-brand">
            <h1 className="mono">🚁 NEXUS // Drone Security Ops</h1>
            <span style={{color: 'var(--text-muted)'}}>| PROTOTYPE LAYER 1</span>
         </div>
         <button 
           className="btn-primary mono" 
           onClick={startPatrol} 
           disabled={isPatrolling}
         >
           {isPatrolling ? 'Patrol Active...' : 'Commence Patrol'}
         </button>
      </header>

      {/* Main Container - Left Panel (Video & HUD) */}
      <VideoHUD telemetry={telemetry} timestamp={timestamp} isPatrolling={isPatrolling} />

      {/* Center Panel (Live Logs & Alerts) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
         <AlertPanel alerts={alerts} />
         <LiveLogs logs={logs} />
      </div>

      {/* Right Panel (Chat & Summary) */}
      <ChatInterface isPatrolling={isPatrolling} />
    </div>
  );
}

export default App;
