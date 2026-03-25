import React from 'react';

const VideoHUD = ({ isPatrolling, alerts }) => {
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
      
      {/* Central Crosshair / Brackets */}
      {isPatrolling && (
        <>
          <div style={{ position: 'absolute', width: '400px', height: '400px', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '50%' }}>
            <div className="radar-line"></div>
          </div>
          
          <div style={{ position: 'absolute', width: '20px', height: '2px', background: 'var(--safe)', top: '50%', left: 'calc(50% - 30px)' }}></div>
          <div style={{ position: 'absolute', width: '20px', height: '2px', background: 'var(--safe)', top: '50%', left: 'calc(50% + 10px)' }}></div>
          <div style={{ position: 'absolute', width: '2px', height: '20px', background: 'var(--safe)', left: '50%', top: 'calc(50% - 30px)' }}></div>
          <div style={{ position: 'absolute', width: '2px', height: '20px', background: 'var(--safe)', left: '50%', top: 'calc(50% + 10px)' }}></div>
          
          {/* Tracking Indicators for alerts */}
          {alerts.map((a, i) => (
             <div key={a.id} style={{ 
               position: 'absolute', 
               top: `${40 + (i * 5)}%`, 
               left: `${55 + (i * 3)}%`, 
               width: '30px', height: '30px', 
               border: '2px solid var(--danger)', 
               animation: 'pulse 1.5s infinite' 
             }}>
                <div className="mono danger" style={{ fontSize: '8px', position: 'absolute', top: '-15px', whiteSpace: 'nowrap' }}>LOCK_TRK: {a.text.slice(0, 10)}...</div>
             </div>
          ))}
        </>
      )}

      {/* Background Decorative Rings */}
      <div style={{ position: 'absolute', width: '60vw', height: '60vw', border: '1px solid rgba(255,255,255,0.02)', borderRadius: '50%' }}></div>
      <div style={{ position: 'absolute', width: '80vw', height: '80vw', border: '1px solid rgba(255,255,255,0.01)', borderRadius: '50%' }}></div>

      {!isPatrolling && <div className="mono" style={{ color: 'rgba(255,255,255,0.1)', letterSpacing: '10px' }}>[ OFFLINE ]</div>}
    </div>
  );
};

export default VideoHUD;
