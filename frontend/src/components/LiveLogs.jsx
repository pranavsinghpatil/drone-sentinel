import React, { useEffect, useRef } from 'react';

const LiveLogs = ({ logs }) => {
  const endRef = useRef(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [logs]);

  return (
    <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }} className="mono">
      {logs.length === 0 ? (
        <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textAlign: 'center', marginTop: '20px' }}>
          Establishing Handshake...
        </div>
      ) : (
        logs.map((l, i) => (
          <div key={i} style={{ marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
               <span style={{ fontSize: '0.6rem', color: 'var(--text-secondary)' }}>T-{l.time.toFixed(1)}s</span>
               <span style={{ fontSize: '0.65rem', color: 'var(--accent)' }}>[{l.zone}]</span>
            </div>
            <div style={{ fontSize: '0.75rem', lineHeight: '1.4', color: '#fff' }}>
              <span className="accent">&gt; </span>{l.text}
            </div>
          </div>
        ))
      )}
      <div ref={endRef} />
    </div>
  );
};

export default LiveLogs;
