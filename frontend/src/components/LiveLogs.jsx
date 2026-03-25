import React, { useEffect, useRef } from 'react';

const LiveLogs = ({ logs }) => {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: '450px' }}>
      <div className="glass-header" style={{ color: 'var(--neon-cyan)' }}>
        <span>vlm_event_stream.log</span>
        <span className="pulse-dot" style={{ backgroundColor: 'var(--neon-cyan)', boxShadow: '0 0 8px var(--neon-cyan)' }}></span>
      </div>
      
      <div style={{ padding: '16px', overflowY: 'auto', flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' }} className="mono">
        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>Waiting for system initialization...</div>
        ) : (
          logs.map((log, i) => (
            <div key={i} style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', animation: 'slideIn 0.3s ease-out' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>
                  <span>T-{log.time.toFixed(1)}s</span>
                  <span style={{ color: 'var(--neon-cyan)' }}>[{log.zone}]</span>
               </div>
               <div style={{ color: '#fff', fontSize: '0.9rem', lineHeight: 1.4 }}>
                  &gt; {log.text}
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
