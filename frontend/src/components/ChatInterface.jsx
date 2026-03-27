import { useState, useRef, useEffect } from 'react';

const API = 'http://localhost:8000';

export default function ChatInterface({ onClose }) {
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Assistant ready. Ask questions about the completed patrol.' }
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  const send = async () => {
    const q = input.trim();
    if (!q || thinking) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: q }]);
    setThinking(true);
    try {
      const res = await fetch(`${API}/api/qa/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'bot', text: data.answer || 'No response.' }]);
    } catch {
      setMessages(prev => [...prev, { role: 'bot', text: 'Connection error — backend offline.' }]);
    } finally {
      setThinking(false);
    }
  };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  return (
    <>
      <div className="chat-header">
        <span className="chat-header-title">Patrol Assistant</span>
        <button className="chat-close-btn" onClick={onClose}>✕</button>
      </div>
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>
        ))}
        {thinking && <div className="chat-msg thinking">Processing...</div>}
        <div ref={endRef} />
      </div>
      <div className="chat-input-row">
        <input
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKey}
          placeholder="Ask about events, objects, or anomalies"
          disabled={thinking}
        />
        <button className="chat-send-btn" onClick={send} disabled={thinking || !input.trim()}>▶</button>
      </div>
    </>
  );
}
