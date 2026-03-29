import React, { useState, useEffect, useRef } from 'react';
import { ChevronRight, Cpu, History, Send, MessageSquare, Bot, Terminal, Shield, Activity, Info, AlertTriangle, Trash2, ShieldAlert } from 'lucide-react';
import { API_ENDPOINTS } from '@/lib/constants';
import type { SentryEvent } from '@/hooks/useAegisBackend';

interface LogEntry {
  type: 'query' | 'response' | 'error' | 'system';
  content: string;
  time: string;
  level?: 'INFO' | 'WARN' | 'ERROR';
}

interface Props {
  events?: SentryEvent[];
}

export function PatrolAIChat({ events = [] }: Props) {
  const [activeTab, setActiveTab] = useState<'chat' | 'console'>('chat');
  const [query, setQuery] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const lastEventCountRef = useRef(0);

  const fetchSummary = async () => {
    try {
      const res = await fetch(API_ENDPOINTS.QA_SUMMARY);
      const data = await res.json();
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch {
      setSummary('Awaiting mission intelligence link…');
    }
  };

  const addSystemLog = (content: string, level: 'INFO' | 'WARN' | 'ERROR' = 'INFO') => {
    const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs(prev => [...prev, { type: 'system', content, time, level }]);
  };

  // Sync high-level events into terminal
  useEffect(() => {
    if (events.length > lastEventCountRef.current) {
      const newEvents = events.slice(lastEventCountRef.current);
      newEvents.forEach(evt => {
        const msg = `[${evt.camera}] ${evt.message}`;
        addSystemLog(msg, evt.type === 'ALERT' ? 'ERROR' : 'INFO');
      });
      lastEventCountRef.current = events.length;
    }
  }, [events]);

  useEffect(() => {
    fetchSummary();
    addSystemLog('AEGIS_V4.2 Intelligence Interface initialised.', 'INFO');
    addSystemLog('Secure drone backbone link: ESTABLISHED.', 'INFO');
    
    const interval = setInterval(fetchSummary, 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const target = activeTab === 'chat' ? scrollRef.current : consoleRef.current;
    if (target) {
      target.scrollTop = target.scrollHeight;
    }
  }, [logs, activeTab]);

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    const currentTime = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });
    const userQuery = query;
    setLogs(prev => [...prev, { type: 'query', content: userQuery, time: currentTime }]);
    setQuery('');
    setLoading(true);
    addSystemLog(`User Command: "${userQuery.substring(0, 40)}..."`, 'INFO');

    try {
      const res = await fetch(API_ENDPOINTS.QA_ASK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userQuery }),
      });
      
      const data = await res.json();
      const isError = !res.ok;
      
      setLogs(prev => [...prev, { 
        type: isError ? 'error' : 'response', 
        content: data.answer || data.error || 'No tactical intel returned.', 
        time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' })
      }]);

      if (isError) addSystemLog(`Query Failure: ${data.error || 'Check backend logs'}`, 'ERROR');
      else addSystemLog('Analyst Agent dispatch complete.', 'INFO');

    } catch (err) {
      const errMsg = 'CONNECTION_FAILURE: Link lost to AEGIS core.';
      setLogs(prev => [...prev, { type: 'error', content: errMsg, time: currentTime }]);
      addSystemLog('Link failure: Remote server error.', 'ERROR');
    } finally {
      setLoading(false);
    }
  };

  const clearConsole = () => {
    setLogs(prev => prev.filter(l => l.type !== 'system'));
    addSystemLog('Console buffer cleared.', 'INFO');
  };

  const chatMessages = logs.filter(l => l.type !== 'system');
  const systemLogs = logs.filter(l => l.type === 'system');

  return (
    <div className="glass-panel flex h-full flex-col rounded-md border-white/5 bg-black/60 shadow-2xl overflow-hidden">
      {/* Tab Switcher */}
      <div className="flex items-center border-b border-white/10 bg-black/80 px-1 flex-shrink-0 h-10">
        <button 
          onClick={() => setActiveTab('chat')}
          className={`flex-1 flex items-center justify-center gap-2 h-full text-[9px] font-black tracking-[0.2em] transition-all border-b-2 ${
            activeTab === 'chat' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-white/30 hover:text-white/60'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" /> AGENT_COMMS
        </button>
        <div className="w-[1px] h-4 bg-white/10" />
        <button 
          onClick={() => setActiveTab('console')}
          className={`flex-1 flex items-center justify-center gap-2 h-full text-[9px] font-black tracking-[0.2em] transition-all border-b-2 ${
            activeTab === 'console' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-white/30 hover:text-white/60'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" /> SYSTEM_LOGS
        </button>
      </div>

      {/* Main View Area */}
      <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
        
        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div className="absolute inset-0 flex flex-col">
            <div 
              ref={scrollRef}
              className="flex-1 p-4 font-mono-data text-[10px] space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10"
            >
              {/* Persistent Mission Brief */}
              <div className="bg-primary/5 border border-primary/10 rounded-lg p-4 space-y-2 mb-2 group hover:bg-primary/10 transition-colors">
                <div className="flex items-center gap-2 text-[9px] font-black text-primary uppercase tracking-widest">
                  <ShieldAlert className="h-4 w-4" /> MISSION_INTELLIGENCE_BRIEF
                </div>
                <p className="text-[11px] leading-relaxed text-white/80 font-medium">
                  {summary || 'Analysing real-time environment for tactical insights…'}
                </p>
                <div className="flex gap-2 mt-2">
                  <span className="h-1 flex-1 bg-primary/20 rounded-full overflow-hidden">
                    <div className="h-full bg-primary/40 w-1/3 animate-pulse" />
                  </span>
                </div>
              </div>

              {chatMessages.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 opacity-10">
                   <Bot className="h-12 w-12 mb-4" />
                   <span className="text-[10px] font-black uppercase tracking-[0.5em]">Input required to initiate analysis</span>
                </div>
              )}

              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.type === 'query' ? 'items-end' : 'items-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                  <div className={`max-w-[90%] rounded-lg px-4 py-3 border ${
                    msg.type === 'query' 
                      ? 'bg-white/[0.03] border-white/10 text-white/90' 
                      : msg.type === 'error' 
                      ? 'bg-destructive/10 border-destructive/30 text-destructive' 
                      : 'bg-primary/10 border-primary/20 text-white shadow-[0_4px_20px_rgba(0,0,0,0.3)]'
                  }`}>
                    <div className="flex items-center justify-between gap-8 mb-2 opacity-40 text-[8px] font-black uppercase tracking-widest border-b border-current/10 pb-1.5">
                      <span className="flex items-center gap-1">
                        {msg.type === 'query' ? <Info className="h-2 w-2" /> : <Bot className="h-2 w-2" />}
                        {msg.type === 'query' ? 'OPERATOR' : 'INTELLIGENCE_CORE'}
                      </span>
                      <span>{msg.time}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed whitespace-pre-wrap font-medium">
                      {msg.content}
                    </p>
                  </div>
                </div>
              ))}
              
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-primary/10 border border-primary/20 rounded-full px-4 py-2 flex items-center gap-3">
                    <Activity className="h-3 w-3 text-primary animate-spin" />
                    <span className="text-[9px] font-black text-primary uppercase tracking-[0.2em]">Agent_Thinking…</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input Footer */}
            <form onSubmit={handleQuery} className="border-t border-white/10 bg-black/60 p-4 transition-all focus-within:bg-black/80">
              <div className="relative">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={loading}
                  placeholder={loading ? "ENCRYPTING_QUERY…" : "Execute mission query command…"}
                  className="w-full bg-black/40 border border-white/10 rounded-lg pl-5 pr-14 py-4 text-xs text-primary placeholder:text-white/10 focus:outline-none focus:border-primary/50 transition-all font-mono-data ring-primary/5 focus:ring-8"
                />
                <button
                  type="submit"
                  disabled={!query.trim() || loading}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-primary/10 p-2.5 rounded-md text-primary hover:bg-primary hover:text-black disabled:opacity-0 transition-all shadow-lg"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Console Tab */}
        {activeTab === 'console' && (
          <div className="absolute inset-0 flex flex-col bg-black/40">
            <div 
              ref={consoleRef}
              className="flex-1 font-mono-data p-4 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 text-[11px]"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-white/20 text-[8px] font-black tracking-widest mb-4 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2 uppercase">
                    <Terminal className="h-3 w-3 text-primary/40" /> AEGIS_CORE_SYS_LOGS_STREAM
                  </div>
                  <button 
                    onClick={clearConsole}
                    className="flex items-center gap-1 hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-3 w-3" /> CLEAR_BUFFER
                  </button>
                </div>
                {systemLogs.map((log, i) => (
                  <div key={i} className="flex gap-3 leading-relaxed hover:bg-white/[0.02] rounded px-2 py-0.5 group transition-colors">
                    <span className="text-white/20 shrink-0 font-bold">[{log.time}]</span>
                    <span className={`font-black shrink-0 w-14 text-[9px] mt-0.5 ${
                      log.level === 'ERROR' ? 'text-destructive' : log.level === 'WARN' ? 'text-yellow-500' : 'text-primary'
                    }`}>
                      {log.level}
                    </span>
                    <span className={`flex-1 font-medium ${
                      log.level === 'ERROR' ? 'text-destructive/80' : 'text-white/70'
                    }`}>
                      {log.content}
                    </span>
                  </div>
                ))}
                <div className="animate-pulse flex gap-2 text-[11px] text-primary/40 translate-x-1 mt-2">
                  <span>_</span>
                </div>
              </div>
            </div>
            {/* Console Footer Stats */}
            <div className="h-8 border-t border-white/10 bg-black/60 px-4 flex items-center justify-between text-[8px] font-black tracking-widest text-white/20 uppercase">
               <div className="flex gap-4">
                 <span>Buffer: {systemLogs.length} lines</span>
                 <span>Sourcing: Agentic_Pipeline</span>
               </div>
               <div className="text-primary/30">STREAM_ACTIVE_V4.2.0</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

