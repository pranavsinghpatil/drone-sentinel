import { useState, useEffect, useCallback, useRef } from 'react';
import { generateEvent, type SentryEvent } from '@/lib/mockData';

interface Stats {
  vehicles: number;
  people: number;
  suspicious: number;
  drones: number;
}

export function useMockEvents() {
  const [events, setEvents] = useState<SentryEvent[]>([]);
  const [latestAlert, setLatestAlert] = useState<SentryEvent | null>(null);
  const [stats, setStats] = useState<Stats>({ vehicles: 12, people: 8, suspicious: 1, drones: 3 });
  const intervalRef = useRef<ReturnType<typeof setTimeout>>();

  const addEvent = useCallback(() => {
    const event = generateEvent();
    setEvents(prev => [...prev.slice(-80), event]);

    if (event.type === 'ALERT') {
      setLatestAlert(event);
      setStats(s => ({ ...s, suspicious: s.suspicious + 1 }));
    }
    if (event.message.toLowerCase().includes('vehicle')) {
      setStats(s => ({ ...s, vehicles: s.vehicles + 1 }));
    }
    if (event.message.toLowerCase().includes('person') || event.message.toLowerCase().includes('group')) {
      setStats(s => ({ ...s, people: s.people + 1 }));
    }
  }, []);

  const dismissAlert = useCallback(() => setLatestAlert(null), []);

  useEffect(() => {
    // seed initial events
    const seed: SentryEvent[] = [];
    for (let i = 0; i < 8; i++) seed.push(generateEvent());
    setEvents(seed);

    const tick = () => {
      addEvent();
      const delay = 3000 + Math.random() * 5000;
      intervalRef.current = setTimeout(tick, delay);
    };
    intervalRef.current = setTimeout(tick, 2000);

    return () => { if (intervalRef.current) clearTimeout(intervalRef.current); };
  }, [addEvent]);

  return { events, latestAlert, dismissAlert, stats };
}
