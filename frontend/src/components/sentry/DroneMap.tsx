import React, { useMemo } from 'react';
import { Map, Navigation } from 'lucide-react';
import { CAMERAS } from '@/lib/mockData';

interface Props {
  telemetry?: any;
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  status?: string;
}

export function DroneMap({ telemetry, selectedCameraId, onSelectCamera, status }: Props) {
  const drones = useMemo(() => {
    return CAMERAS.map((camera, i) => {
      const isSelected = camera.id === selectedCameraId;
      const x = camera.id === 'DRONE-01' && telemetry?.longitude 
        ? 18 + ((Math.abs(telemetry.longitude) * 1000) % 54) 
        : camera.position.x;
      const y = camera.id === 'DRONE-01' && telemetry?.latitude 
        ? 14 + ((Math.abs(telemetry.latitude) * 1000) % 54) 
        : camera.position.y;
      
      return { ...camera, x, y, angle: isSelected ? 45 : 120 + i*40 };
    });
  }, [selectedCameraId, telemetry]);

  return (
    <div className="glass-panel flex h-full flex-col rounded-md border-white/5 bg-black/60 overflow-hidden relative">
      <div className="flex items-center gap-3 border-b border-white/10 bg-black/60 px-4 py-2.5 z-20">
        <Map className="h-4 w-4 text-primary" />
        <div className="flex flex-col">
          <span className="text-[10px] font-black tracking-[0.3em] text-primary uppercase">Tactical_Map</span>
          <span className="text-[9px] text-white/30 tracking-widest uppercase">Geofence_Active</span>
        </div>
      </div>

      <div className="relative flex-1 bg-[rgba(4,8,12,1)] overflow-hidden">
        {/* Grid and Sectors */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute inset-0 grid grid-cols-4 divide-x divide-white/20" />
          <div className="absolute inset-0 grid grid-rows-4 divide-y divide-white/20" />
        </div>
        
        <div className="absolute top-2 left-4 text-[7px] text-white/20 uppercase tracking-[.4em]">Sector_A1</div>
        <div className="absolute top-2 right-4 text-[7px] text-white/20 uppercase tracking-[.4em]">Sector_B1</div>
        <div className="absolute bottom-2 left-4 text-[7px] text-white/20 uppercase tracking-[.4em]">Sector_C2</div>
        <div className="absolute bottom-2 right-4 text-[7px] text-white/20 uppercase tracking-[.4em]">Sector_D4</div>

        {/* Assets */}
        {drones.map((drone) => {
          return (
            <button
              key={drone.id}
              onClick={() => onSelectCamera(drone.id)}
              className={`absolute -translate-x-1/2 -translate-y-1/2 p-2 transition-all ${
                drone.id === selectedCameraId ? 'scale-110' : 'opacity-60 scale-90'
              }`}
              style={{ left: `${drone.x}%`, top: `${drone.y}%`, transition: 'all 0.5s ease' }}
            >
              {drone.id === selectedCameraId && (
                <div className="absolute inset-0 rounded-full border border-primary/40 bg-primary/5 scale-150" />
              )}
              <div className="relative">
                 <Navigation className={`h-4 w-4 ${drone.id === selectedCameraId ? 'text-primary' : 'text-white/40'}`} 
                            style={{ transform: `rotate(${drone.angle}deg)` }} />
                 <div className={`absolute -bottom-4 left-1/2 -translate-x-1/2 text-[8px] font-mono-data uppercase whitespace-nowrap ${
                   drone.id === selectedCameraId ? 'text-primary font-bold' : 'text-white/20'
                 }`}>
                    {drone.id}
                 </div>
              </div>
            </button>
          );
        })}

        {/* Selected Asset Telemetry Corner */}
        {telemetry?.latitude && (
          <div className="absolute bottom-3 left-3 bg-black/80 border border-white/10 p-2 font-mono-data text-[9px] text-primary/60 min-w-[120px]">
             <div className="flex justify-between"><span>LAT:</span> <span>{telemetry.latitude?.toFixed(5) || '---'}</span></div>
             <div className="flex justify-between"><span>LNG:</span> <span>{telemetry.longitude?.toFixed(5) || '---'}</span></div>
             <div className="flex justify-between"><span>ALT:</span> <span>{telemetry.altitude ? `${telemetry.altitude.toFixed(0)}m` : '---'}</span></div>
          </div>
        )}
      </div>

      <div className="h-8 bg-black/60 border-t border-white/5 flex items-center px-4 justify-between">
         <div className="flex items-center gap-2">
            <div className="h-1 w-8 bg-white/10 overflow-hidden"><div className="h-full bg-primary/40 w-2/3" /></div>
            <span className="text-[8px] text-white/40 uppercase tracking-widest">Signal_Uplink</span>
         </div>
         <span className="text-[8px] text-primary uppercase font-bold tracking-widest">Tracking Active</span>
      </div>
    </div>
  );
}
