import { Car, Users, AlertTriangle, Navigation, Activity } from 'lucide-react';

interface Stats {
  vehicles: number;
  people: number;
  suspicious: number;
  drones: number;
}

interface DroneStatsProps {
  stats: Stats;
  events: Array<{ id: string; type: string; camera: string; message: string }>;
}

export function DroneStats({ stats, events }: DroneStatsProps) {
  const activeDrones = new Set(events.map(e => e.camera)).size || stats.drones;
  const totalDrones = 4;

  const statItems = [
    { icon: Car, label: 'VEHICLES', value: stats.vehicles, color: 'text-secondary' },
    { icon: Users, label: 'PERSONS', value: stats.people, color: 'text-primary' },
    { icon: AlertTriangle, label: 'THREATS', value: stats.suspicious, color: stats.suspicious > 0 ? 'text-destructive' : 'text-white/60', pulse: stats.suspicious > 0 },
    { icon: Navigation, label: 'DRONES', value: null, display: `${activeDrones}/${totalDrones}`, color: 'text-primary' },
  ];

  return (
    <div className="glass-panel flex-1 rounded p-3 flex flex-col gap-3 overflow-hidden min-h-0">
      <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.2em] text-primary flex-shrink-0">
        <Activity className="h-3 w-3" />
        FLEET_OVERVIEW
      </div>

      <div className="grid grid-cols-2 gap-2 flex-shrink-0">
        {statItems.map(({ icon: Icon, label, value, display, color, pulse }) => (
          <div key={label} className="bg-white/5 border border-white/10 p-2 flex flex-col">
            <div className="flex items-center gap-1.5">
              <Icon className={`h-3 w-3 ${color}`} />
              <span className="text-[8px] text-white/40 tracking-wider">{label}</span>
            </div>
            <span className={`text-lg font-black font-mono-data ${color} ${pulse ? 'animate-pulse' : ''}`}>
              {display ?? (value ?? 0).toString().padStart(2, '0')}
            </span>
          </div>
        ))}
      </div>

      {/* Recent alerts mini-log */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="text-[8px] text-white/30 tracking-wider mb-1 uppercase">Recent_Detections</div>
        <div className="space-y-1 overflow-y-auto h-full scrollbar-none">
          {events.slice(-5).reverse().map((event) => (
            <div
              key={event.id}
              className={`text-[9px] font-mono-data flex items-start gap-1 ${
                event.type === 'ALERT' ? 'text-destructive' :
                event.type === 'EVENT' ? 'text-secondary' : 'text-white/40'
              }`}
            >
              <span className="text-white/20 shrink-0">[{event.camera.replace('DRONE-', 'D')}]</span>
              <span className="truncate leading-tight">{event.message}</span>
            </div>
          ))}
          {events.length === 0 && (
            <div className="text-[9px] text-white/20 italic">Awaiting detections…</div>
          )}
        </div>
      </div>
    </div>
  );
}
