import { Car, Users, AlertTriangle, Navigation } from 'lucide-react';

interface Props {
  vehicles: number;
  people: number;
  suspicious: number;
  drones: number;
}

const metrics = [
  { key: 'vehicles' as const, label: 'VEHICLES', icon: Car, color: 'text-secondary' },
  { key: 'people' as const, label: 'PERSONS', icon: Users, color: 'text-primary' },
  { key: 'suspicious' as const, label: 'SUSPICIOUS', icon: AlertTriangle, color: 'text-destructive' },
  { key: 'drones' as const, label: 'ACTIVE DRONES', icon: Navigation, color: 'text-primary' },
];

export function StatsBar(props: Props) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {metrics.map(({ key, label, icon: Icon, color }) => (
        <div key={key} className="glass-panel rounded-md px-4 py-3 flex items-center gap-3">
          <Icon className={`h-4 w-4 ${color}`} />
          <div>
            <div className={`text-lg font-semibold font-mono-data ${color}`} style={{ animation: 'count-up 0.3s ease-out' }}>
              {props[key]}
            </div>
            <div className="text-[9px] font-mono-data text-muted-foreground tracking-widest">{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
