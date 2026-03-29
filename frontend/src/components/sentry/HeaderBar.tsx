import { Shield, Car, Users, AlertTriangle, Navigation, Pause, Play, Square, FileText } from 'lucide-react';
import { CAMERAS } from '@/lib/mockData';

interface Props {
  vehicles: number;
  people: number;
  suspicious: number;
  drones: number;
  status?: string;
  elapsed?: number;
  selectedCameraId?: string;
  alertCount?: number;
  retryCount?: number;
  isPaused?: boolean;
  onStart?: () => void;
  onPauseResume?: () => void;
  onStop?: () => void;
  onShowSummary?: () => void;
}

const metrics = [
  { key: 'vehicles' as const, label: 'VEHICLES', icon: Car, color: 'text-secondary' },
  { key: 'people' as const, label: 'PERSONS', icon: Users, color: 'text-foreground' },
  { key: 'suspicious' as const, label: 'THREATS', icon: AlertTriangle, color: 'text-destructive' },
  { key: 'drones' as const, label: 'ASSETS', icon: Navigation, color: 'text-primary' },
];

export function HeaderBar({
  status, elapsed, selectedCameraId, alertCount = 0, retryCount = 0,
  isPaused = false, onStart, onPauseResume, onStop, onShowSummary,
  ...props
}: Props) {
  const missionClock = typeof elapsed === 'number' ? `T+${elapsed.toFixed(1)}s` : '00:00:00';
  const isRunning = status === 'running';
  const isError = status === 'error' || status === 'disconnected';
  const systemState = isRunning ? (isPaused ? 'PAUSED' : 'OPERATIONAL') : isError ? 'LINK_LOST' : status === 'connecting' ? 'CONNECTING' : 'READY_STANDBY';
  const statusColor = isRunning ? (isPaused ? 'text-yellow-500' : 'text-primary') : isError ? 'text-destructive' : 'text-white/50';

  return (
    <header className="z-30 flex-shrink-0 border-b border-white/5 bg-black/80 px-6 py-2 backdrop-blur-md">
      <div className="flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-black tracking-[0.4em] text-primary leading-none">AEGIS_OS</span>
              <span className="text-[8px] font-bold text-white/30 tracking-widest uppercase">Autonomous Security Command</span>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-4 font-mono-data">
          {/* Mission Controls */}
          <div className="flex items-center gap-2">
            {status === 'idle' ? (
              <button
                onClick={onStart}
                className="flex items-center gap-2 px-6 py-1.5 rounded bg-primary text-black font-black text-[10px] tracking-[0.2em] shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:bg-primary/90 transition-all uppercase animate-pulse"
              >
                <Play className="h-3.5 w-3.5 fill-black" />
                START_LIVE_PATROL
              </button>
            ) : (
              <>
                {(status === 'running' || status === 'connecting') && (
                  <button
                    onClick={onPauseResume}
                    className={`p-1.5 rounded border border-white/10 transition-colors ${isPaused ? 'bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                    title={isPaused ? 'Resume Patrol' : 'Pause Patrol'}
                  >
                    {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                )}
                <button
                  onClick={onStop}
                  className="p-1.5 rounded bg-destructive/20 text-destructive border border-destructive/20 hover:bg-destructive/30 transition-colors"
                  title="Stop Patrol"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              onClick={onShowSummary}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/5 text-white/60 hover:text-white hover:bg-white/10 transition-colors border border-white/10"
              title="Mission Summary"
            >
              <FileText className="h-3.5 w-3.5" />
              <span className="text-[9px] font-bold tracking-widest">MISSION_REPORT</span>
            </button>
          </div>

          <div className="h-8 w-[1px] bg-white/10 mx-2" />

          {/* Mission Clock */}
          <div className="flex flex-col items-end min-w-[70px]">
            <span className="text-[8px] font-bold text-white/30 tracking-[0.2em]">MISSION_CLOCK</span>
            <span className="text-sm font-black text-primary glow-text-green">{missionClock}</span>
          </div>

          <div className="h-8 w-[1px] bg-white/10 mx-2" />

          {/* System Status */}
          <div className="flex flex-col items-start min-w-[140px]">
            <div className="flex items-center gap-2">
              <div className={`h-1.5 w-1.5 rounded-full ${isRunning && !isPaused ? 'bg-primary animate-pulse shadow-[0_0_8px_#22c55e]' : isError ? 'bg-destructive shadow-[0_0_8px_#ef4444]' : 'bg-white/20'}`} />
              <span className={`text-[10px] font-black tracking-[0.1em] ${statusColor}`}>{systemState}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-white/20 tracking-tighter uppercase font-mono-data">
                {isError ? 'Link_Degraded' : isRunning ? 'Link_Stable_94.2%' : 'Link_Standby'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
