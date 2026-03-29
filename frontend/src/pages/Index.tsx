import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CameraSidebar } from '@/components/sentry/CameraSidebar';
import { DroneMap } from '@/components/sentry/DroneMap';
import { LiveFeed } from '@/components/sentry/LiveFeed';
import { EventStream } from '@/components/sentry/EventStream';
import { DetectionDetails } from '@/components/sentry/DetectionDetails';
import { AlertNotification } from '@/components/sentry/AlertNotification';
import { PatrolAIChat } from '@/components/sentry/PatrolAIChat';
import { MissionSummary } from '@/components/sentry/MissionSummary';
import { HeaderBar } from '@/components/sentry/HeaderBar';
import { useAegisBackend } from '@/hooks/useAegisBackend';
import { MessageCircle, X as CloseIcon } from 'lucide-react';
import { VideoUploader } from '@/components/sentry/VideoUploader';

const Index = () => {
  const {
    events, frame, status, telemetry, elapsed,
    startPatrol, stopPatrol, togglePause, isPaused, retryCount
  } = useAegisBackend();
  const [selectedCam, setSelectedCam] = useState('DRONE-01');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [showConsole, setShowConsole] = useState(true);
  const [missionId, setMissionId] = useState<string>('');
  const [dismissedAlertId, setDismissedAlertId] = useState<string | null>(null);

  const stats = useMemo(() => ({
    vehicles: events.filter(e => e.metadata?.object === 'vehicle').length,
    people: events.filter(e => e.metadata?.object === 'person').length,
    suspicious: events.filter(e => e.type === 'ALERT').length,
    drones: 4,
  }), [events]);

  const latestAlert = useMemo(() => {
    const alerts = events.filter(e => e.type === 'ALERT');
    if (alerts.length === 0) return null;
    const last = alerts[alerts.length - 1];
    return last.id === dismissedAlertId ? null : last;
  }, [events, dismissedAlertId]);

  const dismissAlert = useCallback(() => {
    if (latestAlert) setDismissedAlertId(latestAlert.id);
  }, [latestAlert]);

  const selectedEvent = useMemo(() => {
    return events.find(e => e.id === selectedEventId) || null;
  }, [events, selectedEventId]);

  useEffect(() => {
    if (status === 'idle') {
      // Mission initialized implicitly on first load if we have a target
      // But we let the user start it via startPatrol manually or just wait
    }
  }, [status]);

  return (
    <div className="flex h-screen w-screen flex-col bg-[#05080b] text-foreground font-mono-data selection:bg-primary/30 overflow-hidden">
      <HeaderBar
        {...stats}
        status={status}
        elapsed={elapsed}
        selectedCameraId={selectedCam}
        alertCount={events.filter(e => e.type === 'ALERT').length}
        retryCount={retryCount}
        isPaused={isPaused}
        onStart={startPatrol}
        onPauseResume={togglePause}
        onStop={stopPatrol}
        onShowSummary={() => setShowSummary(true)}
      />

      <main className="flex-1 grid grid-cols-12 gap-2 p-2 min-h-0 bg-[#020406]/40 overflow-hidden">
        {/* LEFT: Inventory/Upload */}
        <div className="col-span-2 flex flex-col gap-2 min-h-0">
          <div className="flex-1 min-h-0">
            <CameraSidebar
              selectedCam={selectedCam}
              onSelectCam={setSelectedCam}
            />
          </div>
          <div className="h-44 flex-shrink-0">
            <VideoUploader onUploadSuccess={(id) => console.log('Upload ok:', id)} />
          </div>
        </div>

        {/* CENTER: Main Feed */}
        <div className="col-span-6 min-h-0">
          <LiveFeed
            cameraId={selectedCam}
            frame={frame}
            status={status}
            telemetry={telemetry}
            elapsed={elapsed}
            isPaused={isPaused}
          />
        </div>

        {/* RIGHT: Map + Events + Console */}
        <div className="col-span-4 flex flex-col gap-2 min-h-0">
          <div className="h-[28%] flex-shrink-0">
            <DroneMap
              telemetry={telemetry}
              selectedCameraId={selectedCam}
              onSelectCamera={setSelectedCam}
              status={status}
            />
          </div>
          <div className="flex-1 min-h-0">
            <EventStream
              events={events}
              selectedCameraId={selectedCam}
              selectedEventId={selectedEventId}
              onSelectEvent={setSelectedEventId}
              status={status}
            />
          </div>
          {showConsole && (
            <div className="h-[350px] flex-shrink-0 animate-in slide-in-from-bottom-4 duration-300">
              <PatrolAIChat events={events} />
            </div>
          )}
        </div>
      </main>

      {/* Floating Detection Overlay */}
      {selectedEvent && (
        <div className={`fixed right-4 z-40 w-[340px] transition-all duration-300 ${showConsole ? 'bottom-[370px]' : 'bottom-4'}`}>
          <DetectionDetails event={selectedEvent} />
        </div>
      )}

      {/* Floating Patrol AI Bubble */}
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setShowConsole(!showConsole)}
          className={`group flex items-center justify-center h-12 w-12 rounded-full shadow-2xl transition-all duration-300 ${
            showConsole ? 'bg-destructive/20 text-destructive border border-destructive/40 rotate-180' : 'bg-primary text-primary-foreground border-4 border-black ring-2 ring-primary/40'
          }`}
          title={showConsole ? 'Close Patrol AI Chat' : 'Open Patrol AI Command'}
        >
          {showConsole ? <CloseIcon className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          
          <div className="absolute right-14 scale-0 group-hover:scale-100 transition-transform origin-right bg-black border border-white/10 px-3 py-1.5 rounded-sm whitespace-nowrap">
             <span className="text-[10px] font-black tracking-widest text-primary uppercase">
               {showConsole ? 'MINIMIZE_AI_CORE' : 'ENGAGE_PATROL_AI'}
             </span>
          </div>
        </button>
      </div>

      <AlertNotification
        alert={latestAlert}
        onDismiss={dismissAlert}
      />

      <MissionSummary
        isOpen={showSummary}
        onClose={() => setShowSummary(false)}
        missionId={missionId}
        events={events}
        elapsed={elapsed}
      />
    </div>
  );
};

export default Index;
