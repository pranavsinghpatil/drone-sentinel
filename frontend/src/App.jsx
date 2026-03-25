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
  const [isChatOpen, setIsChatOpen] = useState(false);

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
      
      setTimestamp(data.timestamp);
      setTelemetry(data.telemetry);
      
      if (data.description) {
         setLogs(prev => [...prev, { time: data.timestamp, text: data.description, zone: data.telemetry.zone }]);
      }
      
      if (data.new_alerts && data.new_alerts.length > 0) {
         // Create mock radar coordinates for the new alerts to simulate tracking
         const newThreats = data.new_alerts.map(a => ({
             id: Math.random(), 
             text: a, 
             time: data.timestamp,
             // Random quadrant for radar blip simulation
             radarAngle: Math.random() * 360,
             dir: ['NNW', 'NE', 'SW', 'SSE'][Math.floor(Math.random()*4)]
         }));
         setAlerts(prev => [...prev, ...newThreats]);
      }
    });

    sse.addEventListener('error', (e) => {
      sse.close();
      setIsPatrolling(false);
    });
  };

  useEffect(() => {
    return () => eventSourceRef.current?.close();
  }, []);

  return (
    <div className="dashboard-grid">
      <header className="header-bar">
         <div className="header-brand">
            <h1 className="mono">AEGIS // SEC-OPS TERMINAL</h1>
         </div>
         <button 
           className="btn-primary mono" 
           onClick={startPatrol} 
           disabled={isPatrolling}
         >
           {isPatrolling ? 'ACTIVE PATROL' : 'INITIATE PATROL'}
         </button>
      </header>

      {/* Main Full-Screen Split */}
      <div className="main-content" style={{ display: 'flex', flex: 1 }}>
          
          {/* Left Side: Overlays (Logs and Alerts) */}
          <div style={{ width: '400px', display: 'flex', flexDirection: 'column', padding: '24px', gap: '20px', zIndex: 10 }}>
              <AlertPanel alerts={alerts} />
              <LiveLogs logs={logs} />
          </div>

          {/* Right Side: Massive Video HUD */}
          <div style={{ flex: 1, padding: '24px', paddingLeft: 0, zIndex: 5 }}>
              <VideoHUD telemetry={telemetry} timestamp={timestamp} isPatrolling={isPatrolling} activeThreats={alerts} />
          </div>

      </div>

      {/* Floating Chat Interface */}
      <button 
        className="floating-chat-btn"
        onClick={() => setIsChatOpen(!isChatOpen)}
        title="Open AI Analyst Chat"
      >
        🛰️
      </button>
      
      <div className={`floating-chat-panel ${isChatOpen ? 'chat-visible' : 'chat-hidden'}`}>
         <ChatInterface isPatrolling={isPatrolling} onClose={() => setIsChatOpen(false)} />
      </div>

    </div>
  );
}

export default App;
