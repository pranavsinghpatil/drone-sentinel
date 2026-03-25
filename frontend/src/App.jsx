import React, { useState, useEffect, useRef } from 'react';
import VideoHUD from './components/VideoHUD';
import LiveLogs from './components/LiveLogs';
import ChatInterface from './components/ChatInterface';
import TelemetryBox from './components/TelemetryBox';
import MissionStats from './components/MissionStats';
import './index.css';

function App() {
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [telemetry, setTelemetry] = useState({ altitude: 0, latitude: 0, longitude: 0, zone: '-' });
  const [timestamp, setTimestamp] = useState(0);
  const [isPatrolling, setIsPatrolling] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const eventSourceRef = useRef(null);

  const startPatrol = () => {
    if (isPatrolling) return;
    setLogs([]); setAlerts([]); setTimestamp(0); setIsPatrolling(true);
    const sse = new EventSource('http://localhost:8000/api/patrol/start');
    eventSourceRef.current = sse;
    sse.addEventListener('message', (e) => {
      const data = JSON.parse(e.data);
      if (data.status === 'completed') { sse.close(); setIsPatrolling(false); return; }
      setTimestamp(data.timestamp);
      setTelemetry(data.telemetry);
      if (data.description) setLogs(p => [...p, { time: data.timestamp, text: data.description, zone: data.telemetry.zone }]);
      if (data.new_alerts?.length > 0) setAlerts(p => [...p, ...data.new_alerts.map(text => ({ id: Math.random(), text, time: data.timestamp }))]);
    });
  };

  return (
    <div className="app-container">
      <div className="background-feed">
         <VideoHUD isPatrolling={isPatrolling} alerts={alerts} />
      </div>

      <div className="overlay-layer">
        
        {/* TOP BAR */}
        <div className="top-nav">
           <div className="hud-card" style={{ width: '280px' }}>
              <div className="hud-title"><span>UAV STATUS</span><span className={isPatrolling ? 'safe' : 'danger'}>● {isPatrolling? 'ONLINE' : 'OFFLINE'}</span></div>
              <div className="metric"><span className="metric-label">Signal Str.</span><span className="metric-value accent">84%</span></div>
              <div className="metric"><span className="metric-label">Uplink Lag</span><span className="metric-value accent">12 ms</span></div>
              <div className="metric"><span className="metric-label">Bitrate</span><span className="metric-value accent">920 Mbps</span></div>
           </div>

           <div style={{ textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 900, letterSpacing: '4px', textShadow: '0 0 10px rgba(0,0,0,1)' }}>AEGIS // FLIGHT-OS</div>
              <div className="mono" style={{ fontSize: '0.6rem', letterSpacing: '2px', color: 'var(--text-secondary)' }}>AUTONOMOUS ANALYST TERMINAL</div>
           </div>

           <TelemetryBox telemetry={telemetry} timestamp={timestamp} />
        </div>

        {/* MIDDLE SECTION */}
        <div className="side-bars">
           <div style={{ width: '300px' }}>
              <div className="hud-card" style={{ height: '500px', display: 'flex', flexDirection: 'column' }}>
                 <div className="hud-title">VLM_ANALYTICS_LOG</div>
                 <LiveLogs logs={logs} />
              </div>
           </div>

           <div style={{ width: '300px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="hud-card" style={{ minHeight: '150px' }}>
                 <div className="hud-title">EVENT_ALERT_STACK</div>
                 <div style={{ overflowY: 'auto', maxHeight: '180px' }}>
                    {alerts.length === 0 ? <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '10px' }}>NO ANOMALIES DETECTED</div> : 
                     alerts.slice().reverse().map(a => <div key={a.id} className="alert-small"><span className="mono danger">[!] </span>{a.text}</div>)}
                 </div>
              </div>
              <MissionStats />
           </div>
        </div>

        {/* BOTTOM BAR */}
        <div className="footer-nav">
           <button className="btn-primary" onClick={startPatrol} disabled={isPatrolling}>
              {isPatrolling ? 'PATROL ACTIVE' : 'INITIATE SEC-PATROL'}
           </button>

           <div className="hud-card" style={{ width: '200px' }}>
              <div className="hud-title">BATTERY_LEVEL</div>
              <div style={{ background: '#1e293b', height: '12px', borderRadius: '2px', overflow: 'hidden' }}>
                 <div style={{ height: '100%', background: 'var(--accent)', width: isPatrolling ? '78%' : '100%', transition: 'width 2s' }}></div>
              </div>
              <div className="mono" style={{ fontSize: '0.6rem', marginTop: '6px', textAlign: 'right' }}>78% [REMAINING]</div>
           </div>
        </div>

        {/* CHAT INTERFACE */}
        <button className="btn-primary" style={{ position: 'fixed', bottom: '30px', right: '230px', padding: '12px', width: '50px', borderRadius: '50%', fontSize: '1.2rem' }} onClick={() => setIsChatOpen(!isChatOpen)}>
           💬
        </button>
        <div className={`hud-card ${isChatOpen ? '' : 'hidden'}`} style={{ position: 'fixed', bottom: '100px', right: '30px', width: '400px', height: '500px', borderRadius: '8px', zIndex: 100 }}>
           <ChatInterface isPatrolling={isPatrolling} onClose={() => setIsChatOpen(false)} />
        </div>

      </div>
    </div>
  );
}

export default App;
