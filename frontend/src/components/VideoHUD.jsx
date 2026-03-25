import React from 'react';

const VideoHUD = ({ isPatrolling, alerts, currentFrame }) => {
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', pointerEvents: 'none' }}>
      
      {/* REAL-TIME FRAME FEED BACKGROUND */}
      {currentFrame ? (
        <img 
           src={`data:image/jpeg;base64,${currentFrame}`} 
           style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.4, filter: 'grayscale(0.3) contrast(1.2)' }} 
           alt="UAV Feed" 
        />
      ) : (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'radial-gradient(circle at center, #0b0e14 0%, #020305 100%)' }}></div>
      )}

      {/* SCANLINES & CRT EFFECT */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.05), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.05))', backgroundSize: '100% 4px, 3px 100%', zIndex: 1, pointerEvents: 'none' }}></div>

      {/* CENTRAL RADAR HUD */}
      <div style={{ position: 'relative', width: '600px', height: '600px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        
        {/* Radar Rings */}
        {[100, 200, 300].map(size => (
           <div key={size} style={{ position: 'absolute', width: `${size * 2}px`, height: `${size * 2}px`, border: '1px solid rgba(16, 185, 129, 0.1)', borderRadius: '50%' }}></div>
        ))}

        {/* Cardinal Points */}
        <div className="mono" style={{ position: 'absolute', top: '10px', color: 'var(--safe)', fontSize: '0.6rem', opacity: 0.6 }}>NORTH // 000°</div>
        <div className="mono" style={{ position: 'absolute', bottom: '10px', color: 'var(--safe)', fontSize: '0.6rem', opacity: 0.6 }}>SOUTH // 180°</div>
        <div className="mono" style={{ position: 'absolute', right: '10px', color: 'var(--safe)', fontSize: '0.6rem', opacity: 0.6 }}>EAST // 090°</div>
        <div className="mono" style={{ position: 'absolute', left: '10px', color: 'var(--safe)', fontSize: '0.6rem', opacity: 0.6 }}>WEST // 270°</div>

        {/* Central Crosshair */}
        <div style={{ position: 'absolute', width: '40px', height: '1px', background: 'var(--safe)' }}></div>
        <div style={{ position: 'absolute', width: '1px', height: '40px', background: 'var(--safe)' }}></div>

        {/* Active Radar Sweep */}
        {isPatrolling && (
          <div style={{ position: 'absolute', width: '600px', height: '600px', borderRadius: '50%', background: 'conic-gradient(from 0deg, transparent 80%, rgba(16, 185, 129, 0.1) 100%)', animation: 'sweep 4s infinite linear' }}>
             <div className="radar-line"></div>
          </div>
        )}

        {/* Tracking Points for current alerts */}
        {isPatrolling && alerts.length > 0 && alerts.slice(-3).map((a, i) => {
           // Deterministic but "random-looking" positions based on the alert ID
           const rad = (i * 137.5) * (Math.PI / 180);
           const dist = 140 + (i * 40);
           const tx = Math.cos(rad) * dist;
           const ty = Math.sin(rad) * dist;

           return (
             <div key={a.id} style={{ 
               position: 'absolute', 
               transform: `translate(${tx}px, ${ty}px)`,
               width: '30px', height: '30px', 
               border: '2px solid var(--danger)', 
               animation: 'pulse 1.5s infinite' 
             }}>
                <div style={{ position: 'absolute', top: '-18px', left: '35px', whiteSpace: 'nowrap' }} className="mono danger">
                   <div style={{ fontSize: '0.6rem', fontWeight: 900 }}>TRK_ID: {a.id.toString(16).slice(-4)}</div>
                   <div style={{ fontSize: '0.5rem' }}>{a.text.slice(0, 15)}...</div>
                </div>
             </div>
           );
        })}
      </div>

      {/* BACKGROUND DECORATIVE ELEMENTS */}
      <div className="mono" style={{ position: 'absolute', left: '50px', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', opacity: 0.1, fontSize: '0.6rem', letterSpacing: '4px' }}>
         INTELLIGENCE_STREAM_0X44A1
      </div>
      <div className="mono" style={{ position: 'absolute', right: '50px', top: '50%', transform: 'translateY(-50%)', writingMode: 'vertical-rl', opacity: 0.1, fontSize: '0.6rem', letterSpacing: '4px' }}>
         DATA_LINK_SYSCALL_READY
      </div>

      {/* SYSTEM STATUS (Big center) */}
      {!isPatrolling && (
         <div style={{ position: 'absolute', textAlign: 'center' }}>
            <div className="mono" style={{ fontSize: '3rem', fontWeight: 900, color: 'rgba(255,255,255,0.05)', letterSpacing: '15px' }}>OFFLINE</div>
            <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: '10px' }}>LINK_FAILURE: CARRIER_SIGNAL_DROPPED</div>
         </div>
      )}
      
    </div>
  );
};

export default VideoHUD;
