import React, { useState, useEffect, useRef } from 'react';

const ChatInterface = ({ isPatrolling, onClose }) => {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, summary]);

  const handleQuery = async (e) => {
    e.preventDefault();
    if (!query.trim() || isPatrolling) return;
    
    setMessages(prev => [...prev, { role: 'user', text: query }]);
    setLoading(true);
    
    try {
      const response = await fetch('http://localhost:8000/api/qa/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });
      const data = await response.json();
      setMessages(prev => [...prev, { role: 'ai', text: data.answer }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'ai', text: 'COMM_FAILURE: Satellite link lost.' }]);
    }
    
    setLoading(false);
    setQuery('');
  };

  const getSummary = async () => {
    if (isPatrolling) return;
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/api/qa/summary');
      const data = await res.json();
      setSummary(data.summary);
    } catch (err) {
      setSummary('Failed to fetch summary.');
    }
    setLoading(false);
  };

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', border: '1px solid rgba(245, 158, 11, 0.3)', boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }}>
      {/* Header */}
      <div className="glass-header" style={{ color: '#fff', background: 'rgba(245, 158, 11, 0.2)', borderBottom: '1px solid rgba(245, 158, 11, 0.4)' }}>
        <div style={{display:'flex', alignItems:'center', gap:'8px'}}>
           <span style={{fontSize:'1.2rem'}}>🛰️</span>
           <span style={{fontWeight:'600'}}>NEXUS ANALYST TERMINAL</span>
        </div>
        <button 
            onClick={onClose} 
            style={{background:'transparent', color:'#f59e0b', border:'none', fontSize:'20px', cursor:'pointer', padding:'4px 8px'}}
        >
            &times;
        </button>
      </div>

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1, backgroundColor: 'rgba(10,12,16,0.95)' }}>
        {/* Summary Button */}
        <div style={{marginBottom: '16px', textAlign:'center'}}>
           <button 
             className="btn-primary" 
             onClick={getSummary}
             disabled={isPatrolling || loading} 
             style={{ width: '100%' }}>
             Generate Final Mission Report
          </button>
        </div>

        {/* Summary Output */}
        {summary && (
           <div style={{ padding: '16px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--accent-primary)', borderRadius: '6px', marginBottom: '20px' }}>
              <div className="mono" style={{ color: 'var(--accent-primary)', fontWeight: 600, fontSize: '0.75rem', marginBottom: '8px', letterSpacing:'1px' }}>--- AFTER ACTION REPORT ---</div>
              <div style={{ color: '#fff', fontSize: '0.9rem', lineHeight: '1.6' }}>{summary}</div>
           </div>
        )}

        {/* Chat Feed */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '16px', paddingRight:'8px' }}>
           {messages.length === 0 ? (
              <div style={{ margin: 'auto', color: 'var(--text-muted)', textAlign: 'center', fontSize:'0.85rem' }}>
                 Establish query with semantic index...<br/><br/>
                 <span className="mono" style={{opacity:0.6}}>e.g., "Where was the intruder?"</span>
              </div>
           ) : (
              messages.map((msg, i) => (
                <div key={i} style={{ alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start', background: msg.role === 'user' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255,255,255,0.05)', padding: '12px 16px', borderRadius: msg.role === 'user' ? '12px 12px 0 12px' : '12px 12px 12px 0', maxWidth: '85%', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="mono" style={{ color: msg.role === 'user' ? '#fff' : 'var(--accent-primary)', fontSize: '0.7rem', fontWeight: 'bold', marginBottom: '6px', letterSpacing:'1px' }}>
                    {msg.role === 'user' ? 'OP-CMD' : 'NEXUS-AI'}
                  </div>
                  <div style={{ color: '#e2e8f0', fontSize: '0.9rem', lineHeight: '1.5' }}>{msg.text}</div>
                </div>
              ))
           )}
           {loading && <div className="mono" style={{ color: 'var(--text-muted)', fontSize:'0.8rem', animation:'pulse 1.5s infinite' }}>Querying Vector DB...</div>}
           <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleQuery} style={{ display: 'flex', gap: '12px' }}>
           <input 
             type="text" 
             value={query} 
             onChange={(e) => setQuery(e.target.value)} 
             disabled={isPatrolling || loading}
             placeholder={isPatrolling ? "Awaiting patrol conclusion..." : "Query the index..."}
             style={{ flex: 1, padding: '14px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-glass)', borderRadius: '6px', color: '#fff', outline: 'none', transition: 'border-color 0.2s' }}
             onFocus={(e) => e.target.style.borderColor = 'var(--accent-primary)'}
             onBlur={(e) => e.target.style.borderColor = 'var(--border-glass)'}
           />
           <button type="submit" disabled={isPatrolling || loading || !query.trim()} className="btn-primary">
             SEND
           </button>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;
