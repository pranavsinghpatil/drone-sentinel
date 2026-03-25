import React, { useState } from 'react';

const ChatInterface = ({ isPatrolling }) => {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);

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
      setMessages(prev => [...prev, { role: 'ai', text: 'Connection to AI Core failed.' }]);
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
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="glass-header" style={{ color: '#fff' }}>
        <span>Semantic Database Query</span>
        <button 
           onClick={getSummary}
           disabled={isPatrolling || loading} 
           style={{ background: 'var(--neon-cyan)', color: '#000', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>
           Generate Final Summary
        </button>
      </div>

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        {summary && (
           <div style={{ padding: '12px', background: 'rgba(0, 240, 255, 0.1)', border: '1px solid var(--neon-cyan)', borderRadius: '8px', marginBottom: '20px' }}>
              <div style={{ color: 'var(--neon-cyan)', fontWeight: 600, fontSize: '0.8rem', marginBottom: '8px' }}>P-SUMMARY REPORT:</div>
              <div style={{ color: '#fff', fontSize: '0.9rem', lineHeight: '1.5' }}>{summary}</div>
           </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
           {messages.length === 0 ? (
              <div style={{ margin: 'auto', color: 'var(--text-muted)', textAlign: 'center', fontStyle: 'italic', maxWidth: '80%' }}>
                Query the indexed VLM frames. Example: "Did you see any trucks?"
              </div>
           ) : (
              messages.map((msg, i) => (
                <div key={i} style={{ alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start', background: msg.role === 'user' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.5)', padding: '12px 16px', borderRadius: '8px', maxWidth: '85%', border: msg.role === 'ai' ? '1px solid rgba(0, 240, 255, 0.3)' : '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ color: msg.role === 'user' ? '#fff' : 'var(--neon-cyan)', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '4px' }}>
                    {msg.role === 'user' ? 'YOU' : 'NEXUS-AI'}
                  </div>
                  <div style={{ color: '#e2e8f0', fontSize: '0.9rem', lineHeight: '1.4' }}>{msg.text}</div>
                </div>
              ))
           )}
           {loading && <div style={{ color: 'var(--text-muted)' }}>Querying ChromaDB vector index...</div>}
        </div>

        <form onSubmit={handleQuery} style={{ display: 'flex', gap: '8px' }}>
           <input 
             type="text" 
             value={query} 
             onChange={(e) => setQuery(e.target.value)} 
             disabled={isPatrolling || loading}
             placeholder={isPatrolling ? "Wait for patrol completion..." : "Ask a question..."}
             style={{ flex: 1, padding: '12px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glass)', borderRadius: '8px', color: '#fff', outline: 'none' }}
           />
           <button type="submit" disabled={isPatrolling || loading || !query.trim()} className="btn-primary" style={{ padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
             SEND
           </button>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;
