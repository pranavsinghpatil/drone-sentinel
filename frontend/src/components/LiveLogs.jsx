import React, { useEffect, useRef } from 'react';

const LiveLogs = ({ logs }) => {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: '420px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
      <div className="glass-header" style={{ color: 'var(--accent-secondary)' }}>
        <span>vlm_optic_stream.log</span>
        <span className="pulse-dot" style={{ backgroundColor: 'var(--accent-secondary)', boxShadow: '0 0 8px var(--accent-secondary)' }}></span>
      </div>
      
      <div style={{ padding: '16px', overflowY: 'auto', flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} className="mono">
        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>Awaiting VLM initialization...</div>
        ) : (
          logs.map((log, i) => (
            <div key={i} style={{ marginBottom: '14px', paddingBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.03)', animation: 'slideIn 0.3s ease-out' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.7rem', marginBottom: '6px', letterSpacing:'0.5px' }}>
                  <span>T-{log.time.toFixed(1)}s</span>
                  <span style={{ color: 'var(--accent-secondary)' }}>[{log.zone}]</span>
               </div>
               <div style={{ color: 'var(--text-main)', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  <span style={{color:'var(--accent-primary)', marginRight:'8px'}}>&gt;</span> 
                  {log.text}
               </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};

export default LiveLogs;
