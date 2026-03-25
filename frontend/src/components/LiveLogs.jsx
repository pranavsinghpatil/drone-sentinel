import React, { useEffect, useRef } from 'react';

const LiveLogs = ({ logs, alerts }) => {
  const endRef = useRef(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [logs, alerts]);

  return (
    <div className="mono" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* High priority alerts show up first */}
      {alerts.map((a, i) => (
        <div key={i} className="alert-item">
          <span style={{ color: 'var(--alert)', fontWeight: 700 }}>[ALERT]</span> {a}
        </div>
      ))}
      
      {/* Standard logs */}
      {logs.map((l, i) => (
        <div key={i} style={{ marginBottom: '12px', fontSize: '0.8rem', color: '#cbd5e1' }}>
          <span style={{ color: 'var(--text-dim)' }}>T{l.time.toFixed(1)}s:</span> {l.text}
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
};

export default LiveLogs;
