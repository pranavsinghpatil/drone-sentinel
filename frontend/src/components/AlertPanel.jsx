import React from 'react';

const AlertPanel = ({ alerts }) => {
  return (
    <div className="glass-panel" style={{ minHeight: '160px', border: alerts.length > 0 ? '1px solid var(--alert-critical)' : '1px solid var(--border-glass)' }}>
      <div className="glass-header" style={{ color: alerts.length > 0 ? '#fff' : 'var(--text-muted)', background: alerts.length > 0 ? 'var(--alert-critical)' : 'rgba(0,0,0,0.3)' }}>
        <span style={{fontWeight:'bold'}}>Critical Threats ({alerts.length})</span>
        {alerts.length > 0 && <span className="pulse-dot" style={{background:'#fff', boxShadow:'none'}}></span>}
      </div>
      
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {alerts.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', margin: 'auto', fontStyle: 'italic', fontSize:'0.85rem' }}>
            No active threats detected.
          </div>
        ) : (
          alerts.slice(-3).reverse().map((alert, i) => (
            <div key={alert.id} style={{
              background: 'rgba(239, 68, 68, 0.05)',
              borderLeft: '4px solid var(--alert-critical)',
              borderRadius: '0 4px 4px 0',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              animation: 'slideIn 0.3s ease-out'
            }}>
               <div style={{ color: 'var(--alert-critical)', fontSize:'1.2rem', marginTop:'-2px' }}>🚨</div>
               <div style={{width:'100%'}}>
                  <div style={{ display:'flex', justifyContent:'space-between', color: 'var(--alert-critical)', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.5px' }} className="mono">
                    <span>BREACH EVENT ({alert.dir})</span>
                    <span>T-{alert.time.toFixed(1)}s</span>
                  </div>
                  <div style={{ color: '#fff', fontSize: '0.85rem', marginTop: '6px', lineHeight:'1.4' }}>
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
