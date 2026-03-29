export type EventType = 'INFO' | 'EVENT' | 'ALERT';

export interface SentryEvent {
  id: string;
  timestamp: string;
  type: EventType;
  message: string;
  camera: string;
}

export interface CameraAsset {
  id: string;
  label: string;
  zone: string;
  status: 'online' | 'offline';
  video: string | null;
  position: { x: number; y: number };
}

export const CAMERAS: CameraAsset[] = [
  { id: 'DRONE-01', label: 'Primary Patrol', zone: 'Sector A', status: 'online', video: null, position: { x: 19, y: 24 } },
  { id: 'DRONE-02', label: 'Parking Lot', zone: 'Sector B', status: 'online', video: 'parkingsur.mp4', position: { x: 73, y: 28 } },
  { id: 'DRONE-03', label: 'Basecamp', zone: 'Sector D', status: 'online', video: 'basecamp.mp4', position: { x: 68, y: 70 } },
  { id: 'DRONE-04', label: 'Urban Approach', zone: 'Sector C', status: 'online', video: 'istockphoto-2162810847-640_adpp_is.mp4', position: { x: 24, y: 72 } },
];

const infoMessages = [
  'System health check: nominal',
  'Drone #1 telemetry received',
  'Camera feed stabilized',
  'Perimeter scan completed - no anomalies',
  'Network latency: 12ms',
  'Drone #2 battery at 78%',
  'Thermal imaging calibrated',
  'GPS lock confirmed - all units',
  'Storage buffer flushed - 2.4GB freed',
  'Firmware v3.2.1 verified on Drone #3',
];

const eventMessages = [
  'Vehicle detected entering parking area',
  'Person detected near main entrance',
  'Motion detected - Zone C perimeter',
  'Vehicle detected at gate - plate scanned',
  'Person detected crossing restricted area',
  'New object classified: delivery truck',
  'Group of 3 persons detected - courtyard',
  'Vehicle speed anomaly - 45km/h in 20 zone',
  'Door access event - Building B',
  'Unregistered vehicle detected - lot #4',
];

const alertMessages = [
  'ALERT: Person loitering near gate for 5+ min',
  'ALERT: Unauthorized vehicle in restricted zone',
  'ALERT: Perimeter breach detected - Sector D',
  'ALERT: Suspicious package left unattended',
  'ALERT: Drone #2 lost signal - reconnecting',
  'ALERT: Multiple persons in restricted area after hours',
  'ALERT: Tailgating detected at main entrance',
  'ALERT: Unidentified drone in airspace',
];

const detectionCaptions = [
  'Vehicle detected at gate',
  'Person near main entrance',
  'Motion - Zone C',
  'Suspicious activity - Sector D',
  'Vehicle in restricted area',
  'Person crossing perimeter',
];

let eventCounter = 0;

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour12: false });
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateEvent(): SentryEvent {
  const rand = Math.random();
  let type: EventType;
  let message: string;

  if (rand < 0.15) {
    type = 'ALERT';
    message = pickRandom(alertMessages);
  } else if (rand < 0.5) {
    type = 'EVENT';
    message = pickRandom(eventMessages);
  } else {
    type = 'INFO';
    message = pickRandom(infoMessages);
  }

  const onlineCams = CAMERAS.filter((camera) => camera.status === 'online');
  const camera = pickRandom(onlineCams).id;

  eventCounter += 1;
  return {
    id: `evt-${eventCounter}-${Date.now()}`,
    timestamp: formatTime(new Date()),
    type,
    message,
    camera,
  };
}

export function getRandomCaption(): string {
  return pickRandom(detectionCaptions);
}

export const queryResponses: Record<string, string> = {
  default: 'Analysis complete. No matching patterns found in the current session.',
  vehicle: '3 vehicles detected in the last 30 minutes.\n- 2 authorized (plates matched)\n- 1 unregistered - flagged for review.',
  person: '5 persons detected across all zones.\n- 3 in authorized areas\n- 1 near restricted perimeter\n- 1 flagged: loitering > 5 min.',
  suspicious: '2 suspicious activities logged:\n- Loitering near gate - 00:20:14\n- Unauthorized vehicle - 00:18:42\nRecommendation: dispatch patrol to Sector D.',
  alert: '3 alerts triggered this session:\n- Perimeter breach - Sector D\n- Loitering - Main Gate\n- Unregistered vehicle - Lot #4',
  drone: 'Drone fleet status:\n- Drone #1: Online - Battery 92%\n- Drone #2: Online - Battery 78%\n- Drone #3: Maintenance - Offline\n- Drone #4: Online - Battery 85%',
  status: 'System Status: OPERATIONAL\n- Uptime: 14h 32m\n- Events processed: 1,247\n- Active cameras: 12/12\n- Active drones: 3/4',
};

export function getQueryResponse(query: string): string {
  const q = query.toLowerCase();
  if (q.includes('vehicle') || q.includes('car')) return queryResponses.vehicle;
  if (q.includes('person') || q.includes('people')) return queryResponses.person;
  if (q.includes('suspicious') || q.includes('loiter')) return queryResponses.suspicious;
  if (q.includes('alert')) return queryResponses.alert;
  if (q.includes('drone')) return queryResponses.drone;
  if (q.includes('status') || q.includes('system')) return queryResponses.status;
  return queryResponses.default;
}
