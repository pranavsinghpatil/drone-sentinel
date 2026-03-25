import React from 'react';

const VideoHUD = ({ telemetry, timestamp, isPatrolling }) => {
  return (
    <div className="glass-panel" style={{ position: 'relative', overflow: 'hidden', minHeight: '600px', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
      
      {/* HUD Overlays */}
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
             {isPatrolling ? <span className="pulse-dot"></span> : <span style={{width: 8, height: 8, borderRadius: '50%', background: 'grey', display: 'inline-block'}}></span>}
             <span className="mono" style={{ color: isPatrolling ? 'var(--neon-crimson)' : 'grey', fontWeight: 600, letterSpacing: '1px' }}>
                {isPatrolling ? 'LIVE AI ANALYSIS' : 'STANDBY'}
             </span>
        </div>
      </div>

      <div style={{ position: 'absolute', top: 20, right: 20, zIndex: 10, textAlign: 'right' }}>
         <div className="mono neon-text-cyan" style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>T-{timestamp.toFixed(1)}s</div>
         <div className="mono" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>SYNC: NORMAL</div>
      </div>

      {/* Target Crosshair */}
      {isPatrolling && (
         <div style={{ position: 'absolute', width: '200px', height: '200px', border: '1px solid rgba(0, 240, 255, 0.3)', borderRadius: '50%', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
             <div style={{ position: 'absolute', top: '-10px', left: '50%', height: '20px', width: '2px', background: 'var(--neon-cyan)', transform: 'translateX(-50%)' }}></div>
             <div style={{ position: 'absolute', bottom: '-10px', left: '50%', height: '20px', width: '2px', background: 'var(--neon-cyan)', transform: 'translateX(-50%)' }}></div>
             <div style={{ position: 'absolute', top: '50%', left: '-10px', width: '20px', height: '2px', background: 'var(--neon-cyan)', transform: 'translateY(-50%)' }}></div>
             <div style={{ position: 'absolute', top: '50%', right: '-10px', width: '20px', height: '2px', background: 'var(--neon-cyan)', transform: 'translateY(-50%)' }}></div>
         </div>
      )}

      {/* Actual Simulation Box / Stream Placeholder */}
      <div style={{ color: 'rgba(255,255,255,0.1)', fontSize: '2rem', textAlign: 'center', fontWeight: 'bold' }}>
         {isPatrolling ? 'VLM FRAME PROCESSING' : 'LINK OFFLINE'}
      </div>

      {/* Bottom Telemetry Bar */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '16px 24px', background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)', display: 'flex', justifyContent: 'space-between' }}>
          <div className="mono">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>ALTITUDE</div>
              <div style={{ color: 'var(--neon-cyan)', fontWeight: 'bold' }}>{telemetry.altitude.toFixed(1)} m</div>
          </div>
          <div className="mono">
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>CURRENT ZONE</div>
              <div style={{ color: '#fff', fontWeight: 'bold' }}>{telemetry.zone || '-'}</div>
          </div>
          <div className="mono" style={{ textAlign: 'right' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>COORDINATES</div>
              <div style={{ color: 'var(--neon-cyan)', fontWeight: 'bold' }}>{telemetry.latitude ? `${telemetry.latitude.toFixed(4)}, ${telemetry.longitude.toFixed(4)}` : '- , -'}</div>
          </div>
      </div>
    </div>
  );
};

export default VideoHUD;
