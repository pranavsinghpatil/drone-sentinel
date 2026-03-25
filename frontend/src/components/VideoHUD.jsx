import React from 'react';

const VideoHUD = ({ isPatrolling, telemetry }) => {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      
      {/* Central Clean Crosshair */}
      <div style={{ width: '200px', height: '200px', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '50%', position: 'relative' }}>
        <div style={{ position: 'absolute', top: '50%', left: '50%', width: '10px', height: '1px', background: 'rgba(255,255,255,0.2)', transform: 'translate(-50%, -50%)' }}></div>
        <div style={{ position: 'absolute', top: '50%', left: '50%', width: '1px', height: '10px', background: 'rgba(255,255,255,0.2)', transform: 'translate(-50%, -50%)' }}></div>
      </div>

      {/* Visual Simulation Text in background */}
      {!isPatrolling && <div className="mono small" style={{ opacity: 0.3 }}>STANDBY FOR SIGNAL...</div>}

      {/* Discreet HUD Overlay */}
      <div className="hud-overlay">
        <div className="hud-top">
          <div className="mono small">{isPatrolling ? 'VLM_STREAM_OK' : 'LINK_DOWN'}</div>
          <div className="mono small" style={{ color: 'var(--accent-main)' }}>TRK: {telemetry.zone || 'N/A'}</div>
        </div>
        <div className="hud-bottom">
           <div className="mono small">ISO 400 | F2.8</div>
           <div className="mono small" style={{ color: 'var(--accent-secondary)' }}>UAV-NEXUS-A1</div>
        </div>
      </div>
      
    </div>
  );
};

export default VideoHUD;
