import { useState, useEffect, useCallback, useRef } from 'react';
import { API_ENDPOINTS } from '@/lib/constants';

export type PatrolStatus = 'idle' | 'connecting' | 'running' | 'error' | 'disconnected';

export interface AegisTelemetry {
  latitude: number;
  longitude: number;
  altitude: number;
  speed: number;
  heading: number;
  battery: number;
  zone?: string;
}

export interface SentryEvent {
  id: string;
  type: 'INFO' | 'EVENT' | 'ALERT';
  camera: string;
  timestamp: string;
  message: string;
  metadata?: any;
}

export function useAegisBackend() {
  const [status, setStatus] = useState<PatrolStatus>('idle');
  const [frame, setFrame] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<Partial<AegisTelemetry>>({});
  const [events, setEvents] = useState<SentryEvent[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  
  const isPausedRef = useRef(isPaused);
  const retryCountRef = useRef(retryCount);
  const maxRetries = 3;

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    retryCountRef.current = retryCount;
  }, [retryCount]);

  const startPatrol = useCallback(async () => {
    try {
      // First reset the backend state
      await fetch(API_ENDPOINTS.PATROL_RESET, { method: 'POST' });
      setEvents([]);
      setFrame(null);
      setElapsed(0);
      setRetryCount(0);
      setIsPaused(false);
      setStatus('connecting');
    } catch (err) {
      console.error('Failed to reset/start patrol:', err);
      setStatus('error');
    }
  }, []);

  const stopPatrol = useCallback(async () => {
    try {
      await fetch(API_ENDPOINTS.PATROL_STOP, { method: 'POST' });
      setStatus('idle');
      setFrame(null);
    } catch (err) {
      console.error('Failed to stop patrol:', err);
    }
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused(prev => !prev);
  }, []);

  useEffect(() => {
    if (status !== 'connecting' && status !== 'running') return;

    let es: EventSource | null = null;
    let heartbeatTimeout: ReturnType<typeof setTimeout>;

    const resetHeartbeat = () => {
      clearTimeout(heartbeatTimeout);
      heartbeatTimeout = setTimeout(() => {
        console.warn('[AEGIS] Heartbeat timeout — connection may be stale');
        if (es) es.close();
        if (retryCountRef.current < maxRetries) {
          setRetryCount((prev) => prev + 1);
          setStatus('connecting');
        } else {
          setStatus('error');
        }
      }, 30000);
    };

    console.log(`[AEGIS] Connecting to patrol stream (attempt ${retryCountRef.current + 1}/${maxRetries})… URL: ${API_ENDPOINTS.PATROL_START}`);
    es = new EventSource(API_ENDPOINTS.PATROL_START);

    es.onopen = () => {
      console.log('[AEGIS] SSE connection established successfully.');
      resetHeartbeat();
    };

    es.onmessage = (e) => {
      resetHeartbeat();
      if (isPausedRef.current) return;
      
      try {
        const data = JSON.parse(e.data);
        
        if (data.status === 'error') {
          console.error('[AEGIS] Backend reported error:', data.reason, data.msg);
          setStatus('error');
          return;
        }

        // Update status to running once we get the first data
        if (status !== 'running') {
          console.log('[AEGIS] First data received — transitioning to RUNNING.');
          setStatus('running');
        }

        if (data.frame_base64) setFrame(data.frame_base64);
        if (data.telemetry) setTelemetry(data.telemetry);
        if (typeof data.timestamp === 'number') setElapsed(data.timestamp);

        if (data.is_analysis || data.type === 'EVENT' || data.type === 'ALERT') {
          console.log(`[AEGIS] New Intel Event: ${data.description || 'unnamed'}`);
          const mappedType = data.type || (data.threat_score > 7 ? 'ALERT' : 'EVENT');
          const cameraId = data.camera_id || 'DRONE-01';

          const newEvent: SentryEvent = {
            id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            type: mappedType,
            camera: cameraId,
            timestamp: `T+${data.timestamp ? data.timestamp.toFixed(1) : '0.0'}s`,
            message: data.description || (data.is_analysis ? 'AI Analysis Complete' : 'System Event Logged'),
            metadata: {
              ...data.event,
              reasoning: data.evaluator_reasoning,
              threat_score: data.threat_score,
              threat_level: data.threat_level,
              threat_category: data.threat_category,
              confidence: data.confidence,
              object: data.object,
              object_count: data.object_count,
              action: data.action,
            },
          };

          setEvents((prev) => [...prev.slice(-99), newEvent]);
        }
      } catch (err) {
        console.error('[AEGIS] SSE parse error:', err);
      }
    };

    es.onerror = (err) => {
      console.error('[AEGIS] SSE connection error:', err);
      if (es) es.close();
      
      if (retryCountRef.current < maxRetries) {
        setRetryCount((prev) => prev + 1);
        setStatus('connecting');
      } else {
        setStatus('error');
      }
    };

    return () => {
      clearTimeout(heartbeatTimeout);
      if (es) es.close();
    };
  }, [status, retryCount]); // Re-run when status transitions to connecting or retryCount increments

  return {
    status,
    frame,
    telemetry,
    events,
    elapsed,
    isPaused,
    retryCount,
    startPatrol,
    stopPatrol,
    togglePause,
  };
}
