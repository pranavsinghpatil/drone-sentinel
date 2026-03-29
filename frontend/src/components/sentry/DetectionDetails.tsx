import { AlertTriangle, MapPinned, ShieldAlert, Video, Clock3, Activity, Cpu } from 'lucide-react';
import { CAMERAS, type SentryEvent } from '@/lib/mockData';

interface Props {
  event: SentryEvent | null;
}

function getSeverityLabel(type: SentryEvent['type']) {
  if (type === 'ALERT') return 'Critical';
  if (type === 'EVENT') return 'Review';
  return 'Informational';
}

function getRecommendations(event: SentryEvent) {
  const message = event.message.toLowerCase();

  if (event.type === 'ALERT') {
    if (message.includes('vehicle')) return ['Verify vehicle identity against access records.', 'Dispatch nearest patrol unit to the marked zone.', 'Preserve video evidence for supervisor review.'];
    if (message.includes('person') || message.includes('loiter')) return ['Maintain observation on the subject for the next patrol cycle.', 'Cross-check access authorization for the associated entry point.', 'Escalate to on-site security if dwell time continues.'];
    return ['Acknowledge the alert in the incident log.', 'Assign an operator to verify source footage.', 'Escalate to field response if behavior persists.'];
  }

  if (event.type === 'EVENT') {
    return ['Review the source feed for context.', 'Confirm whether follow-up action is required.', 'Add notes if the event affects patrol routing.'];
  }

  return ['No immediate action required.', 'Retain in activity log for audit trail.', 'Monitor for repeated occurrences from the same source.'];
}

export function DetectionDetails({ event }: { event: any }) {
  if (!event) {
    return (
      <div className="glass-panel flex h-full flex-col rounded-md border-white/5 bg-black/60 p-6">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="relative mb-4">
            <Cpu className="h-10 w-10 text-white/10" />
            <div className="absolute inset-0 bg-primary/5 blur-xl rounded-full" />
          </div>
          <p className="text-[10px] font-black tracking-[0.4em] text-white/30 lowercase">Awaiting Intelligence…</p>
          <p className="text-[9px] text-white/20 mt-1 uppercase tracking-widest">SELECT_LOG_ENTRY_FOR_FULL_INTEL</p>
        </div>
      </div>
    );
  }

  const asset = CAMERAS.find((camera) => camera.id === event.camera);
  const recommendations = getRecommendations(event);
  const isAlert = event.type === 'ALERT';
  const isWarning = event.type === 'EVENT';
  
  // Extract more metadata if available
  const metadata = event.metadata || {};
  const threatScore = metadata.threat_score || 0;
  const threatLevel = metadata.threat_level || 'INFO';
  const threatIndicators = metadata.threat_indicators || [];

  return (
    <div className="glass-panel flex flex-col rounded-md border-primary/20 bg-black/90 p-5 animate-in fade-in zoom-in-95 duration-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-sm ${isAlert ? 'bg-destructive/20 text-destructive' : isWarning ? 'bg-secondary/20 text-secondary' : 'bg-primary/20 text-primary'}`}>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[10px] font-black tracking-[0.3em] text-primary/70">INTEL_REPORT</div>
            <div className="text-xs font-bold text-white/90">EVENT_{event.id?.split('-')[1]?.toUpperCase() || 'UNKNOWN'}</div>
          </div>
        </div>
        <div className={`px-2 py-0.5 rounded-sm text-[9px] font-black tracking-[0.2em] border ${
          isAlert ? 'border-destructive/40 bg-destructive/10 text-destructive' : 
          isWarning ? 'border-secondary/40 bg-secondary/10 text-secondary' :
          'border-primary/40 bg-primary/10 text-primary'
        }`}>
          {event.type}
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white/5 border border-white/10 p-3 relative overflow-hidden">
           <div className="absolute top-0 right-0 p-1 opacity-20"><Activity className="h-12 w-12" /></div>
           <p className="text-[11px] font-mono-data text-white/90 relative z-10 leading-relaxed">
              {event.message}
           </p>
        </div>

        {metadata && Object.keys(metadata).length > 0 && (
          <div className="grid grid-cols-2 gap-2 bg-black/40 border border-white/5 p-3 font-mono-data">
             <div className="flex flex-col">
                <span className="text-[8px] text-white/30 uppercase tracking-widest">Target_Entity</span>
                <span className="text-[10px] text-primary">{metadata.object?.toUpperCase() || 'NONE'}</span>
             </div>
             <div className="flex flex-col">
                <span className="text-[8px] text-white/30 uppercase tracking-widest">Entity_Count</span>
                <span className="text-[10px] text-primary">{metadata.object_count || '0'}</span>
             </div>
             <div className="flex flex-col mt-2">
                <span className="text-[8px] text-white/30 uppercase tracking-widest">Observed_Action</span>
                <span className="text-[10px] text-secondary">{metadata.action?.toUpperCase() || 'ROUTINE'}</span>
             </div>
             <div className="flex flex-col mt-2">
                <span className="text-[8px] text-white/30 uppercase tracking-widest">VLM_Confidence</span>
                <span className="text-[10px] text-primary">{metadata.confidence ? `${(metadata.confidence * 100).toFixed(0)}%` : 'N/A'}</span>
             </div>
             {threatScore > 0 && (
               <>
                 <div className="flex flex-col mt-2">
                    <span className="text-[8px] text-white/30 uppercase tracking-widest">Threat_Score</span>
                    <span className={`text-[10px] ${threatScore >= 7 ? 'text-destructive' : threatScore >= 4 ? 'text-secondary' : 'text-primary'}`}>
                      {threatScore.toFixed(1)}/10
                    </span>
                 </div>
                 <div className="flex flex-col mt-2">
                    <span className="text-[8px] text-white/30 uppercase tracking-widest">Indicators</span>
                    <span className="text-[10px] text-destructive/80">
                      {threatIndicators.length > 0 ? threatIndicators.slice(0, 2).join(', ') : 'None'}
                    </span>
                 </div>
               </>
             )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 px-2 py-1.5 border border-white/5 bg-white/5">
             <Clock3 className="h-3 w-3 text-white/40" />
             <span className="text-[9px] font-mono-data text-white/70">{event.timestamp}</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1.5 border border-white/5 bg-white/5">
             <MapPinned className="h-3 w-3 text-white/40" />
             <span className="text-[9px] font-mono-data text-white/70 truncate">{asset?.zone || 'SEC_UNMAPPED'}</span>
          </div>
        </div>

        <div className="space-y-2">
           <div className="text-[9px] font-black text-white/30 tracking-[0.2em]">OPERATOR_DIRECTIVES</div>
           <div className="space-y-1.5">
              {recommendations.slice(0, 2).map((rec, i) => (
                <div key={i} className="flex items-start gap-2 text-[10px] text-white/60 bg-white/5 p-2 border-l-2 border-primary/40">
                   <div className="mt-1 h-1 w-1 rounded-full bg-primary/40" />
                   {rec}
                </div>
              ))}
           </div>
        </div>
      </div>
    </div>
  );
}

