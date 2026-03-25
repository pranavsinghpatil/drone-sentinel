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
  const [currentFrame, setCurrentFrame] = useState(null);
  const [summary, setSummary] = useState(null);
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
      setCurrentFrame(data.frame_base64); // Actual image
      
      if (data.description) setLogs(p => [...p, { time: data.timestamp, text: data.description, zone: data.telemetry.zone }]);
      if (data.new_alerts?.length > 0) {
          const alertsWithThumbs = data.new_alerts.map(text => ({ 
              id: Math.random(), 
              text, 
              time: data.timestamp,
              thumb: data.frame_base64 
          }));
          setAlerts(p => [...p, ...alertsWithThumbs]);
      }
    });
  };

  const terminatePatrol = () => {
    eventSourceRef.current?.close();
    setIsPatrolling(false);
  };

  return (
    <div className="app-container">
      <div className="background-feed">
         <VideoHUD isPatrolling={isPatrolling} alerts={alerts} currentFrame={currentFrame} />
      </div>

      <div className="overlay-layer">
        
        {/* TOP HUD ROW */}
        <div className="top-nav">
           <div className="hud-card" style={{ width: '320px' }}>
              <div className="hud-title"><span>UAV_LINK_STATUS</span><span className={isPatrolling ? 'safe' : 'danger'}>● {isPatrolling? 'CONNECTED' : 'STANDBY'}</span></div>
              <div className="metric"><span className="metric-label">Signal Str.</span><span className="metric-value accent">88% [UP]</span></div>
              <div className="metric"><span className="metric-label">Uplink Lag</span><span className="metric-value accent">12 ms</span></div>
              <div className="metric"><span className="metric-label">Bitrate</span><span className="metric-value accent">940.2 Mbps</span></div>
           </div>

           <div style={{ textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '1.4rem', fontWeight: 900, letterSpacing: '6px', textShadow: '0 0 20px rgba(0,0,0,1)' }}>AEGIS // FLIGHT-OS</div>
              <div className="mono" style={{ fontSize: '0.65rem', letterSpacing: '3px', color: 'var(--text-secondary)', marginTop: '4px' }}>AUTONOMOUS PATROL TERMINAL v2.1</div>
           </div>

           <TelemetryBox telemetry={telemetry} timestamp={timestamp} />
        </div>

        {/* ANALYTICS SECTION */}
        <div className="side-bars">
           {/* LEFT SIDEBAR */}
           <div style={{ width: '380px', display: 'flex', flexDirection: 'column' }}>
              <div className="hud-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: '400px' }}>
                 <div className="hud-title"><span>VISION_ANALYTICS_CORE</span><span className="safe">REC ●</span></div>
                 <LiveLogs logs={logs} />
              </div>
           </div>

           {/* RIGHT SIDEBAR */}
           <div style={{ width: '380px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Alert Segment */}
              <div className="hud-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: '200px' }}>
                 <div className="hud-title">CRITICAL_EXCEPTION_ALERT_STACK</div>
                 <div style={{ overflowY: 'auto', flex: 1 }}>
                    {alerts.length === 0 ? <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textAlign: 'center', padding: '10px' }}>NO ANOMALIES DETECTED</div> : 
                     alerts.slice().reverse().map(a => (
                        <div key={a.id} className="alert-small" style={{ display: 'flex', gap: '10px' }}>
                           {a.thumb && <img src={`data:image/jpeg;base64,${a.thumb}`} style={{ width: '60px', height: '40px', objectFit: 'cover', borderRadius: '2px', border: '1px solid var(--danger)' }} alt="alert" />}
                           <div>
                              <div className="mono danger" style={{ fontWeight: 800, fontSize: '0.65rem' }}>[ALERT_TRIGGER]</div>
                              <div>{a.text}</div>
                           </div>
                        </div>
                     ))}
                 </div>
              </div>

              {/* Mission State Segment */}
              <MissionStats />

              {/* Power / Energy Segment moved here to avoid overlap */}
              <div className="hud-card">
                 <div className="hud-title">ENERGY_STORAGE_DEPLETION</div>
                 <div style={{ background: 'rgba(255,255,255,0.05)', height: '8px', borderRadius: '1px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: 'var(--accent)', width: isPatrolling ? '84%' : '100%', transition: 'width 2s' }}></div>
                 </div>
                 <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                    <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-secondary)' }}>BUS_LOAD: 82.1%</div>
                    <div className="mono" style={{ fontSize: '0.6rem', fontWeight: 800 }}>{isPatrolling ? '84% [DISCHARGING]' : '100.0% [OPTIMAL]'}</div>
                 </div>
              </div>
           </div>
        </div>

        {/* COMMAND FOOTER */}
        <div className="footer-nav">
           <div style={{ display: 'flex', gap: '15px' }}>
              <button 
                 className="btn-primary" 
                 onClick={isPatrolling ? terminatePatrol : startPatrol}
              >
                 {isPatrolling ? 'TERMINATE_MISSION_OP' : 'INITIATE_TACTICAL_PATROL'}
              </button>
              
              {!isPatrolling && logs.length > 0 && (
                 <button className="btn-primary" style={{ background: '#1e293b', color: 'var(--accent)', border: '1px solid var(--accent)' }} onClick={async () => {
                    const res = await fetch('http://localhost:8000/api/qa/summary');
                    const data = await res.json();
                    setSummary(data.summary);
                 }}>
                    GENERATE_SUMMARY_REPORT
                 </button>
              )}
           </div>

           <div className="mono" style={{ color: 'var(--text-secondary)', fontSize: '0.65rem', letterSpacing: '2px', textAlign: 'right' }}>
              SATELLITE_UPLINK_READY // FB-2026-AEGIS-PRNAV<br/>
              NODE: ASIA-CENTRAL-01C // T+ {timestamp.toFixed(1)}s
           </div>
        </div>

        {/* SUMMARY OVERLAY */}
        {summary && (
           <div className="hud-card" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '500px', zIndex: 200, border: '1px solid var(--safe)' }}>
              <div className="hud-title"><span>MISSION_SUMMARY_REPORT</span><button onClick={() => setSummary(null)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}>[X]</button></div>
              <div className="mono" style={{ fontSize: '0.9rem', lineHeight: '1.6', color: '#fff' }}>{summary}</div>
           </div>
        )}

        {/* FLOATING BOT TRIGGER */}
        <button 
           className="btn-primary" 
           style={{ position: 'fixed', bottom: '24px', right: '350px', padding: '12px', width: '56px', height: '56px', borderRadius: '50%', fontSize: '1.4rem', border: '2px solid rgba(255,255,255,0.1)' }} 
           onClick={() => setIsChatOpen(!isChatOpen)}
        >
           🛰️
        </button>
        <div className={`hud-card ${isChatOpen ? '' : 'hidden'}`} style={{ position: 'fixed', bottom: '100px', right: '30px', width: '450px', height: '600px', borderRadius: '4px', zIndex: 100, border: '1px solid var(--accent)' }}>
           <ChatInterface isPatrolling={isPatrolling} onClose={() => setIsChatOpen(false)} />
        </div>

      </div>
    </div>
  );
}

export default App;
