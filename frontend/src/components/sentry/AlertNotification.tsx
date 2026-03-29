import { useEffect } from 'react';
import { X, ShieldAlert, Siren, ImageIcon } from 'lucide-react';
import type { SentryEvent } from '@/lib/mockData';

interface Props {
  alert: SentryEvent & { evidence_frame?: string } | null;
  onDismiss: () => void;
}

export function AlertNotification({ alert, onDismiss }: Props) {
  useEffect(() => {
    if (!alert) return;
    const id = setTimeout(onDismiss, 10000);
    return () => clearTimeout(id);
  }, [alert, onDismiss]);

  if (!alert) return null;
  
  const isCritical = alert.type === 'ALERT';
  const Icon = isCritical ? Siren : ShieldAlert;
  const hasEvidence = !!alert.evidence_frame;
  
  return (
    <div className="fixed right-4 top-20 z-50 animate-in slide-in-from-right-full duration-300">
      <div className={`relative overflow-hidden rounded-lg border ${
        isCritical ? 'border-destructive/60 bg-gradient-to-br from-destructive/20 to-black/90' : 
        'border-secondary/60 bg-gradient-to-br from-secondary/20 to-black/90'
      } px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.5)] min-w-[340px] max-w-[400px]`}>
        
        {/* Animated border effect for critical */}
        {isCritical && (
          <div className="absolute inset-0 border-2 border-destructive/30 animate-pulse rounded-lg" />
        )}
        
        <div className="relative">
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg flex-shrink-0 ${isCritical ? 'bg-destructive/20' : 'bg-secondary/20'}`}>
              <Icon className={`h-5 w-5 ${isCritical ? 'text-destructive animate-pulse' : 'text-secondary'}`} />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-[10px] font-black tracking-wider ${isCritical ? 'text-destructive' : 'text-secondary'}`}>
                  {isCritical ? 'CRITICAL ALERT' : 'WARNING'}
                </span>
                <span className="text-[9px] text-white/40">{alert.camera}</span>
              </div>
              
              <p className="text-xs font-mono-data text-white/90 leading-relaxed">
                {alert.message}
              </p>
              
              {/* Evidence Thumbnail */}
              {hasEvidence && (
                <div className="mt-2 rounded border border-white/20 overflow-hidden bg-black/40">
                  <div className="flex items-center gap-2 px-2 py-1 bg-white/5 border-b border-white/10">
                    <ImageIcon className="h-3 w-3 text-white/50" />
                    <span className="text-[9px] text-white/50">EVIDENCE_CAPTURE</span>
                  </div>
                  <img 
                    src={`data:image/jpeg;base64,${alert.evidence_frame}`}
                    alt="Alert evidence"
                    className="w-full h-24 object-cover"
                  />
                </div>
              )}
              
              <div className="mt-2 flex items-center justify-between">
                <p className="text-[10px] font-mono-data text-white/40">{alert.timestamp}</p>
                <div className="h-1.5 w-16 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full animate-[shrink_10s_linear_forwards]"
                    style={{ 
                      backgroundColor: isCritical ? '#ef4444' : '#22c55e',
                    }} 
                  />
                </div>
              </div>
            </div>
            
            <button 
              onClick={onDismiss} 
              className="text-white/40 hover:text-white transition-colors p-1 hover:bg-white/10 rounded flex-shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
