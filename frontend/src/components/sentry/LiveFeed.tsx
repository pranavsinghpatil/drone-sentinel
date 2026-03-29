import { useMemo, useRef, useEffect } from 'react';
import { Camera } from 'lucide-react';
import { CAMERAS } from '@/lib/mockData';
import { API_ENDPOINTS } from '@/lib/constants';

interface Props {
  cameraId: string;
  frame?: string | null;
  status?: string;
  telemetry?: {
    latitude?: number;
    longitude?: number;
    altitude?: number;
    zone?: string;
  };
  elapsed?: number;
  isPaused?: boolean;
}

export function LiveFeed({ cameraId, frame, status, telemetry, elapsed, isPaused }: Props) {
  const cam = CAMERAS.find((camera) => camera.id === cameraId);
  const camLabel = cam ? `${cam.id} — ${cam.label}` : cameraId;
  const zoneLabel = telemetry?.zone || cam?.zone || 'Unassigned zone';
  const missionTime = typeof elapsed === 'number' ? `T+${elapsed.toFixed(1)}s` : 'Standby';
  const hasCoordinates = typeof telemetry?.latitude === 'number' && typeof telemetry?.longitude === 'number';
  const hasVideoFile = !!cam?.video;
  const hasLiveFrame = !!frame;
  const hasFootage = hasVideoFile || hasLiveFrame;

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (isPaused) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [isPaused]);

  // Stable signal quality
  const signalStrength = useMemo(() => {
    if (hasCoordinates) return 94;
    if (hasFootage) return 78;
    return 42;
  }, [hasCoordinates, hasFootage]);

  const bitRate = useMemo(() => {
    if (!hasFootage) return '0.0';
    return hasVideoFile ? '4.2' : '3.8';
  }, [hasFootage, hasVideoFile]);

  const isVideoPlaying = hasVideoFile || hasLiveFrame;
  const connectionStatus = isVideoPlaying ? 'ENCRYPTED' : status === 'running' ? 'CONNECTING' : status === 'error' ? 'DEGRADED' : 'OFFLINE';
  const connectionColor = isVideoPlaying ? 'text-primary' : status === 'running' ? 'text-secondary' : status === 'error' ? 'text-destructive' : 'text-white/30';
  const signalColor = signalStrength > 85 ? 'text-primary' : signalStrength > 50 ? 'text-secondary' : 'text-destructive';

  return (
    <div className="glass-panel relative flex h-full flex-col overflow-hidden rounded-md border-primary/20 bg-black/40">
      {/* HUD Header */}
      <div className="relative z-20 flex items-center justify-between border-b border-white/10 bg-black/60 px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary/10 text-primary">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-[0.3em] text-primary/80">TACTICAL FEED</div>
            <div className="text-sm font-semibold text-white/90">{camLabel}</div>
          </div>
        </div>

        <div className="flex gap-4">
           {isVideoPlaying && !isPaused && (
             <div className="flex items-center gap-2 px-3 py-1 bg-primary/20 rounded-sm border border-primary/40">
                <div className="h-2 w-2 rounded-full bg-primary" />
                <span className="text-[10px] font-bold tracking-widest text-primary">LIVE_LINK</span>
             </div>
           )}
           {isPaused && (
             <div className="flex items-center gap-2 px-3 py-1 bg-yellow-500/20 rounded-sm border border-yellow-500/40">
                <div className="h-2 w-2 rounded-full bg-yellow-500" />
                <span className="text-[10px] font-bold tracking-widest text-yellow-500">PAUSED</span>
             </div>
           )}
           <div className="flex flex-col items-end">
              <div className="text-[9px] text-white/40 tracking-[0.1em]">MISSION_CLOCK</div>
              <div className="text-xs font-mono-data text-white/80">{missionTime}</div>
           </div>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Corner Decals */}
        <div className="absolute left-6 top-6 h-8 w-8 border-l-2 border-t-2 border-primary/40 z-10" />
        <div className="absolute right-6 top-6 h-8 w-8 border-r-2 border-t-2 border-primary/40 z-10" />
        <div className="absolute left-6 bottom-6 h-8 w-8 border-l-2 border-b-2 border-primary/40 z-10" />
        <div className="absolute right-6 bottom-6 h-8 w-8 border-r-2 border-b-2 border-primary/40 z-10" />

        {/* Telemetry Overlay */}
        <div className="absolute left-10 top-10 flex flex-col gap-1 z-20 font-mono-data text-[10px] text-primary/70">
           <div>LAT: {telemetry?.latitude?.toFixed(6) || '---'}</div>
           <div>LNG: {telemetry?.longitude?.toFixed(6) || '---'}</div>
           <div>ALT: {telemetry?.altitude?.toFixed(1) || '0.0'}m</div>
        </div>

        {/* Signal Overlay */}
        <div className="absolute right-10 top-10 flex flex-col items-end gap-1 z-20 font-mono-data text-[10px] text-primary/70">
           <div className={signalColor}>SIGNAL: {signalStrength}%</div>
           <div>BITRATE: {bitRate} MBPS</div>
           <div className={connectionColor}>AEGIS_LINK: {connectionStatus}</div>
        </div>

        {/* Video / Frame / Standby */}
        {hasVideoFile ? (
          <video
            ref={videoRef}
            src={`${API_ENDPOINTS.VIDEO_FEED}/${cam!.video}`}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 h-full w-full object-cover scale-[1.02]"
            style={{ filter: 'brightness(0.75) contrast(1.1) saturate(0.65)' }}
          />
        ) : hasLiveFrame ? (
          <img
            src={`data:image/jpeg;base64,${frame}`}
            alt="Live feed"
            className="absolute inset-0 h-full w-full object-cover scale-[1.02]"
            style={{ filter: 'brightness(0.75) contrast(1.1) saturate(0.65)' }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#05080b]">
            <div className="flex flex-col items-center gap-4">
               <div className="h-12 w-12 border-2 border-t-primary border-r-transparent border-b-primary border-l-transparent rounded-full animate-spin" />
               <p className="text-xs font-bold uppercase tracking-[0.4em] text-white/20">
                 {status === 'connecting' ? 'CONNECTING_TO_BACKEND…' : 'SEARCHING_SOURCE_SIGNAL'}
               </p>
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_20%,rgba(0,0,0,0.5)_100%)] pointer-events-none" />
      </div>

      {/* Footer telemetry bar */}
      <div className="z-20 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/40 px-4 py-3">
        <div className="flex flex-col gap-0.5">
           <span className="text-[9px] text-white/30 font-bold uppercase tracking-widest">Zone_ID</span>
           <span className="text-xs text-white/80 font-mono-data">{zoneLabel}</span>
        </div>
        <div className="flex flex-col gap-0.5 px-4">
           <span className="text-[9px] text-white/30 font-bold uppercase tracking-widest">Intel_Stream</span>
           <span className="text-xs text-white/80 font-mono-data">{hasFootage ? 'OPTICAL_HD' : 'IDLE'}</span>
        </div>
        <div className="flex flex-col gap-0.5 px-4">
           <span className="text-[9px] text-white/30 font-bold uppercase tracking-widest">Positional_Lock</span>
           <span className="text-xs text-white/80 font-mono-data">{hasCoordinates ? 'STABLE' : 'SEARCHING'}</span>
        </div>
      </div>
    </div>
  );
}
