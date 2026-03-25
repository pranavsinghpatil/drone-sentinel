import React, { useState } from 'react';

const ChatInterface = ({ isPatrolling, onClose }) => {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (!query.trim() || isPatrolling) return;
    setMessages(p => [...p, { role: 'user', text: query }]);
    setLoading(true);
    try {
      const r = await fetch('http://localhost:8000/api/qa/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });
      const data = await r.json();
      setMessages(p => [...p, { role: 'ai', text: data.answer }]);
    } catch {
      setMessages(p => [...p, { role: 'ai', text: 'Error: Analysis node offline.' }]);
    }
    setLoading(false); setQuery('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
        <span className="mono" style={{ fontWeight: 700, fontSize: '0.8rem' }}>AI ANALYST</span>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '1.2rem' }}>&times;</button>
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto', marginBottom: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {messages.map((m, i) => (
          <div key={i} style={{ 
            background: m.role === 'user' ? 'rgba(255,255,255,0.05)' : 'rgba(245, 158, 11, 0.05)', 
            padding: '10px', borderRadius: '4px', fontSize: '0.85rem',
            border: m.role === 'ai' ? '1px solid rgba(245,158,11,0.1)' : '1px solid transparent'
          }}>
            <span style={{ color: m.role === 'user' ? 'var(--text-dim)' : 'var(--accent-main)', fontWeight: 700, fontSize: '0.65rem' }}>{m.role.toUpperCase()}</span>
            <p style={{ marginTop: '4px' }}>{m.text}</p>
          </div>
        ))}
        {loading && <div className="mono small">Processing...</div>}
      </div>

      <form onSubmit={send} style={{ display: 'flex', gap: '8px' }}>
        <input 
          autoFocus className="mono" style={{ flex: 1, background: '#000', border: '1px solid var(--border)', padding: '10px', color: '#fff', borderRadius: '4px' }}
          placeholder="Ask a question..." value={query} onChange={e => setQuery(e.target.value)} disabled={isPatrolling}
        />
        <button type="submit" disabled={isPatrolling || loading} style={{ background: 'var(--accent-main)', color: '#000', border: 'none', padding: '0 15px', borderRadius: '4px', fontWeight: 700 }}>&gt;</button>
      </form>
    </div>
  );
};

export default ChatInterface;
