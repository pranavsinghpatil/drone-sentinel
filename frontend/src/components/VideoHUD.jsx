import React from 'react';

const VideoHUD = ({ telemetry, timestamp, isPatrolling, activeThreats }) => {
  return (
    <div className="glass-panel" style={{ position: 'relative', overflow: 'hidden', height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#000', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
      
      {/* Top Left Status */}
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
             {isPatrolling ? <span className="pulse-dot" style={{ background: 'var(--accent-primary)', boxShadow: '0 0 10px var(--accent-primary)' }}></span> : <span style={{width: 8, height: 8, borderRadius: '50%', background: 'grey', display: 'inline-block'}}></span>}
             <span className="mono" style={{ color: isPatrolling ? 'var(--text-main)' : 'grey', fontWeight: 600, letterSpacing: '1px' }}>
                {isPatrolling ? 'OPTICAL FEED : LIVE' : 'FEED OFFLINE'}
             </span>
        </div>
      </div>

      {/* Top Right Timer */}
      <div style={{ position: 'absolute', top: 20, right: 20, zIndex: 10, textAlign: 'right' }}>
         <div className="mono" style={{ color: 'var(--accent-primary)', fontSize: '1.2rem', fontWeight: 'bold' }}>T-{timestamp.toFixed(1)}s</div>
      </div>

      {/* Central Drone Crosshair */}
      {isPatrolling && (
         <div style={{ position: 'absolute', width: '250px', height: '250px', border: '1px dashed rgba(16, 185, 129, 0.4)', borderRadius: '50%', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
             {/* Crosshair lines */}
             <div style={{ position: 'absolute', top: '-20px', left: '50%', height: '40px', width: '2px', background: 'var(--accent-secondary)', transform: 'translateX(-50%)' }}></div>
             <div style={{ position: 'absolute', bottom: '-20px', left: '50%', height: '40px', width: '2px', background: 'var(--accent-secondary)', transform: 'translateX(-50%)' }}></div>
             <div style={{ position: 'absolute', top: '50%', left: '-20px', width: '40px', height: '2px', background: 'var(--accent-secondary)', transform: 'translateY(-50%)' }}></div>
             <div style={{ position: 'absolute', top: '50%', right: '-20px', width: '40px', height: '2px', background: 'var(--accent-secondary)', transform: 'translateY(-50%)' }}></div>
         </div>
      )}

      {/* Bottom Right Mini-Radar Overlay */}
      {isPatrolling && (
        <div style={{ position: 'absolute', bottom: 100, right: 30, width: '150px', height: '150px', borderRadius: '50%', border: '1px solid rgba(16, 185, 129, 0.3)', background: 'rgba(0,10,0,0.4)', zIndex: 15 }}>
            <div className="radar-sweep"></div>
            {/* Axis Lines */}
            <div style={{position:'absolute', top:'50%', left:0, width:'100%', height:'1px', background:'rgba(16, 185, 129, 0.2)'}}></div>
            <div style={{position:'absolute', top:0, left:'50%', width:'1px', height:'100%', background:'rgba(16, 185, 129, 0.2)'}}></div>
            {/* Center Dot */}
            <div style={{position:'absolute', top:'50%', left:'50%', width:'4px', height:'4px', background:'var(--accent-secondary)', borderRadius:'50%', transform:'translate(-50%, -50%)'}}></div>
            
            {/* Threat Blips */}
            {activeThreats.map((threat, idx) => {
                // Determine blip position based on random angle assigned during alert creation
                const radius = 50; 
                const rad = threat.radarAngle * (Math.PI / 180);
                const x = 75 + radius * Math.cos(rad);
                const y = 75 + radius * Math.sin(rad);
                return (
                    <div key={threat.id} style={{position: 'absolute', left: `${x}px`, top: `${y}px`, transform: 'translate(-50%, -50%)', display:'flex', flexDirection:'column', alignItems:'center'}}>
                        <div style={{width: 8, height: 8, background: 'var(--alert-critical)', borderRadius: '50%', boxShadow: '0 0 10px red', animation: 'pulse-ring 2s infinite'}}></div>
                        <div className="mono" style={{color: 'var(--alert-critical)', fontSize:'9px', marginTop: '2px', whiteSpace:'nowrap'}}>{threat.dir}</div>
                    </div>
                );
            })}
            <div className="mono" style={{position:'absolute', bottom: '-20px', width:'100%', textAlign:'center', color:'var(--accent-secondary)', fontSize:'10px'}}>ZONE RADAR</div>
        </div>
      )}

      {/* Actual Simulation Box / Stream Placeholder */}
      <div style={{ color: 'rgba(255,255,255,0.05)', fontSize: '2.5rem', textAlign: 'center', fontWeight: 'bold', letterSpacing:'5px' }}>
         {isPatrolling ? 'VLM FEED SIMULATION' : 'NO SIGNAL'}
      </div>

      {/* Bottom Telemetry Bar */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '20px 30px', background: 'linear-gradient(to top, rgba(10,12,16,0.9), transparent)', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="mono">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', letterSpacing: '1px' }}>ALTITUDE</div>
              <div style={{ color: 'var(--accent-primary)', fontWeight: 'bold', fontSize: '1.2rem' }}>{telemetry.altitude.toFixed(1)} m</div>
          </div>
          <div className="mono" style={{ textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', letterSpacing: '1px' }}>SECTOR</div>
              <div style={{ color: '#fff', fontWeight: 'bold', fontSize: '1.2rem', letterSpacing: '2px' }}>{telemetry.zone || '-'}</div>
          </div>
          <div className="mono" style={{ textAlign: 'right' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', letterSpacing: '1px' }}>GPS LOCK</div>
              <div style={{ color: 'var(--accent-primary)', fontWeight: 'bold', fontSize: '1.2rem' }}>{telemetry.latitude ? `${telemetry.latitude.toFixed(4)}N, ${Math.abs(telemetry.longitude).toFixed(4)}W` : '- / -'}</div>
          </div>
      </div>
    </div>
  );
};

export default VideoHUD;
