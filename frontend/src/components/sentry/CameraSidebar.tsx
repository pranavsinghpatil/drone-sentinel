import React from 'react';
import { Navigation } from 'lucide-react';
import { CAMERAS } from '@/lib/mockData';

interface Props {
  selectedCam: string;
  onSelectCam: (id: string) => void;
}

export function CameraSidebar({ selectedCam, onSelectCam }: Props) {
  return (
    <div className="glass-panel flex flex-col rounded-md border-white/5 bg-black/40 p-4">
      <div className="mb-4 flex items-center gap-3">
         <Navigation className="h-4 w-4 text-primary animate-pulse" />
         <div className="flex flex-col">
            <span className="text-[10px] font-black tracking-[0.3em] text-primary">ASSET_INVENTORY</span>
            <span className="text-[8px] text-white/30 tracking-widest uppercase">Drone_Swarm_Uplink</span>
         </div>
      </div>

      <div className="flex flex-col gap-2">
        {CAMERAS.map((camera, i) => {
          const isSelected = camera.id === selectedCam;
          const isOffline = camera.status === 'offline';
          const battery = [92, 78, 44, 85][i] ?? 80;
          const hasVideo = !!camera.video;

          return (
            <button
              key={camera.id}
              onClick={() => onSelectCam(camera.id)}
              className={`group flex flex-col gap-2 border border-white/5 p-3 text-left transition-all ${
                isSelected ? 'bg-primary/10 border-primary/30 z-10 scale-[1.02]' : 'hover:bg-white/5'
              } ${isOffline ? 'opacity-40 grayscale' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                   <div className={`p-1.5 rounded-sm ${isSelected ? 'bg-primary/20 text-primary' : 'bg-white/5 text-white/40'}`}>
                      <Navigation className="h-3.5 w-3.5" />
                   </div>
                   <div className="flex flex-col">
                     <span className={`text-[11px] font-bold leading-none ${isSelected ? 'text-primary' : 'text-white/80'}`}>
                       {camera.id}
                     </span>
                     <span className="text-[8px] text-white/30">{hasVideo ? 'VIDEO_LINKED' : 'SSE_STREAM'}</span>
                   </div>
                </div>
                <div className={`text-[8px] font-mono-data uppercase ${isSelected ? 'text-primary/70' : 'text-white/20'}`}>
                   {camera.zone}
                </div>
              </div>

              {!isOffline && (
                <div className="grid grid-cols-2 gap-3 mt-1">
                   <div className="space-y-1">
                      <div className="flex justify-between text-[7px] font-mono-data text-white/40 uppercase tracking-tighter">
                         <span>PWR</span>
                         <span>{battery}%</span>
                      </div>
                      <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                         <div className={`h-full ${battery < 50 ? 'bg-yellow-500' : 'bg-primary'}`} style={{ width: `${battery}%` }} />
                      </div>
                   </div>
                   <div className="space-y-1">
                      <div className="flex justify-between text-[7px] font-mono-data text-white/40 uppercase tracking-tighter">
                         <span>LINK</span>
                         <span>98%</span>
                      </div>
                      <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                         <div className="h-full bg-secondary" style={{ width: '92%' }} />
                      </div>
                   </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
