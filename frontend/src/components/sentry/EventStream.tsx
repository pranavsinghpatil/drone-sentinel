import { useEffect, useRef } from 'react';
import { Activity, AlertTriangle, Circle, ShieldAlert, Radio, Cpu } from 'lucide-react';

export interface SentryEvent {
  id: string;
  type: 'INFO' | 'EVENT' | 'ALERT';
  camera: string;
  timestamp: string;
  message: string;
  metadata?: any;
}

interface Props {
  events: SentryEvent[];
  selectedCameraId: string;
  selectedEventId?: string | null;
  onSelectEvent?: (eventId: string) => void;
  status?: string;
}

const droneColors: Record<string, string> = {
  'DRONE-01': 'text-blue-400 border-blue-400/30 bg-blue-400/10',
  'DRONE-02': 'text-green-400 border-green-400/30 bg-green-400/10',
  'DRONE-03': 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10',
  'DRONE-04': 'text-purple-400 border-purple-400/30 bg-purple-400/10',
};

const getDroneColor = (cameraId: string) => {
  return droneColors[cameraId] || 'text-primary border-primary/30 bg-primary/10';
};

export function EventStream({ events, selectedCameraId, selectedEventId, onSelectEvent, status }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  const alertCount = events.filter(e => e.type === 'ALERT').length;
  const eventCount = events.filter(e => e.type === 'EVENT').length;

  return (
    <div className="glass-panel flex h-full flex-col rounded-md border-white/5 bg-black/40">
      <div className="flex items-center gap-3 border-b border-white/10 bg-black/60 px-3 py-2">
        <Activity className="h-4 w-4 text-primary" />
        <div className="flex flex-col">
          <span className="text-[10px] font-black tracking-[0.2em] text-primary">INTEL_STREAM</span>
          <span className="text-[9px] text-white/30 tracking-wider">AGENTIC_PIPELINE_FEED</span>
        </div>
        <div className="ml-auto flex items-center gap-3 text-[9px]">
          <span className="flex items-center gap-1 text-destructive">
            <AlertTriangle className="h-3 w-3" />
            {alertCount}
          </span>
          <span className="flex items-center gap-1 text-secondary">
            <Circle className="h-3 w-3" />
            {eventCount}
          </span>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-none p-1" style={{ scrollBehavior: 'smooth' }}>
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="relative mb-3">
              <Radio className="h-8 w-8 text-white/10" />
            </div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-white/30 lowercase">Awaiting Intelligence…</p>
            <p className="text-[9px] text-white/20 mt-1 uppercase leading-relaxed">
              {status === 'running' ? 'Patrol active — processing frames' : 'All drone streams standby'}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {events.map((event) => {
              const isSelectedEvent = event.id === selectedEventId;
              const isAlert = event.type === 'ALERT';
              const isEvent = event.type === 'EVENT';
              const droneColor = getDroneColor(event.camera);
              const m = event.metadata || {};

              return (
                <div
                  key={event.id}
                  className={`group w-full rounded-sm overflow-hidden border border-white/5 bg-black/20 ${
                    isSelectedEvent ? 'ring-1 ring-primary/40 bg-white/5' : ''
                  }`}
                >
                  {/* Header */}
                  <div 
                    onClick={() => onSelectEvent?.(event.id)}
                    className={`flex items-center justify-between px-2 py-1 cursor-pointer border-b border-white/5 ${
                     isSelectedEvent ? 'bg-primary/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${droneColor}`}>
                        {event.camera}
                      </span>
                      <span className="text-[9px] font-mono-data text-white/40">
                        {event.timestamp}
                      </span>
                    </div>
                    {m.threat_score !== undefined && (
                      <span className={`text-[9px] font-black ${
                        m.threat_score > 7 ? 'text-destructive' : m.threat_score > 4 ? 'text-secondary' : 'text-primary/60'
                      }`}>
                        S:{m.threat_score.toFixed(1)}
                      </span>
                    )}
                  </div>
                  
                  {/* Intel Content */}
                  <div className="px-2 py-1.5 space-y-1.5">
                    <p className={`text-[10px] leading-relaxed font-mono-data ${
                      isAlert ? 'text-destructive/90 font-bold' : isEvent ? 'text-secondary font-medium' : 'text-white/80'
                    }`}>
                      {event.message}
                    </p>

                    {/* Agent Logic Section */}
                    <div className="mt-1 flex items-start gap-1.5 bg-black/40 p-1.5 rounded border border-white/5">
                      <Cpu className="h-3 w-3 text-primary/40 mt-0.5 shrink-0" />
                      <div className="flex flex-col gap-1">
                        <span className="text-[8px] font-black tracking-widest text-primary/30 uppercase">Agent_Reasoning</span>
                        <p className="text-[9px] text-primary/60 leading-tight italic">
                           "{m.reasoning || 'Standard autonomous evaluation completed.'}"
                        </p>
                        {m.threat_category && m.threat_category !== 'none' && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-[8px] px-1 py-0.5 bg-destructive/10 text-destructive border border-destructive/20 rounded uppercase">
                              {m.threat_category}
                            </span>
                            <span className="text-[8px] text-white/20 italic">
                               ({(m.confidence * 100).toFixed(0)}% confidence)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
