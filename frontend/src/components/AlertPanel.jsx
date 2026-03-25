import React from 'react';

const AlertPanel = ({ alerts }) => {
  return (
    <div className="glass-panel" style={{ minHeight: '150px' }}>
      <div className="glass-header" style={{ color: 'var(--neon-crimson)' }}>
        <span>Active Threats ({alerts.length})</span>
        {alerts.length > 0 && <span className="pulse-dot"></span>}
      </div>
      
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {alerts.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', margin: 'auto', fontStyle: 'italic' }}>
            No active threats detected.
          </div>
        ) : (
          alerts.slice(-3).reverse().map((alert, i) => (
            <div key={alert.id} style={{
              background: 'rgba(255, 42, 85, 0.1)',
              border: '1px solid var(--neon-crimson)',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              animation: 'slideIn 0.4s ease-out'
            }}>
               <div style={{ color: 'var(--neon-crimson)', fontWeight: 'bold' }}>⚠️</div>
               <div>
                  <div style={{ color: 'var(--neon-crimson)', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.5px' }} className="mono">
                    PRIORITY_ALERT // T-{alert.time.toFixed(1)}s
                  </div>
                  <div style={{ color: '#fff', fontSize: '0.9rem', marginTop: '4px' }}>
                    {alert.text}
                  </div>
               </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AlertPanel;
