import { useState, useEffect } from 'react';
import { FileText, X, Download, Clock, AlertTriangle, Shield, Activity } from 'lucide-react';
import { API_ENDPOINTS } from '@/lib/constants';

interface MissionStats {
  total_frames: number;
  total_alerts: number;
  threat_score_avg: number;
  duration: number;
}

interface MissionSummaryProps {
  isOpen: boolean;
  onClose: () => void;
  missionId?: string;
  events: any[];
  elapsed: number;
}

export function MissionSummary({ isOpen, onClose, missionId, events, elapsed }: MissionSummaryProps) {
  const [summary, setSummary] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && events.length > 0) {
      fetchSummary();
    }
  }, [isOpen, events]);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const response = await fetch(API_ENDPOINTS.QA_SUMMARY);
      const data = await response.json();
      setSummary(data.summary || 'No summary available.');
    } catch (error) {
      setSummary('Failed to load mission summary.');
    } finally {
      setLoading(false);
    }
  };

  const exportReport = (format: 'json' | 'txt') => {
    const report = {
      mission_id: missionId || 'UNKNOWN',
      timestamp: new Date().toISOString(),
      duration_seconds: elapsed,
      total_events: events.length,
      alerts: events.filter(e => e.type === 'ALERT'),
      summary: summary,
    };

    const blob = new Blob(
      [format === 'json' ? JSON.stringify(report, null, 2) : generateTextReport(report)],
      { type: format === 'json' ? 'application/json' : 'text/plain' }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mission-report-${missionId || 'unknown'}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const generateTextReport = (report: any) => {
    return `MISSION REPORT
==============
Mission ID: ${report.mission_id}
Timestamp: ${report.timestamp}
Duration: ${report.duration_seconds.toFixed(1)}s
Total Events: ${report.total_events}
Alerts: ${report.alerts.length}

SUMMARY
-------
${report.summary}

ALERT DETAILS
-------------
${report.alerts.map((a: any, i: number) => `${i + 1}. [${a.timestamp}] ${a.message}`).join('\n') || 'No alerts recorded.'}
`;
  };

  const stats = {
    total: events.length,
    alerts: events.filter(e => e.type === 'ALERT').length,
    warnings: events.filter(e => e.type === 'EVENT').length,
    info: events.filter(e => e.type === 'INFO').length,
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-2xl rounded-lg border border-white/10 bg-black/90 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-sm font-black tracking-wider text-white">MISSION_SUMMARY</h2>
              <p className="text-[10px] text-white/40">{missionId || 'No active mission'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white transition-colors p-1 hover:bg-white/10 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Stats Grid */}
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-white/5 border border-white/10 p-2 rounded">
              <div className="flex items-center gap-1.5 mb-1">
                <Activity className="h-3 w-3 text-primary" />
                <span className="text-[9px] text-white/40">TOTAL</span>
              </div>
              <span className="text-lg font-black text-white">{stats.total}</span>
            </div>
            <div className="bg-white/5 border border-white/10 p-2 rounded">
              <div className="flex items-center gap-1.5 mb-1">
                <AlertTriangle className="h-3 w-3 text-destructive" />
                <span className="text-[9px] text-white/40">ALERTS</span>
              </div>
              <span className="text-lg font-black text-destructive">{stats.alerts}</span>
            </div>
            <div className="bg-white/5 border border-white/10 p-2 rounded">
              <div className="flex items-center gap-1.5 mb-1">
                <Shield className="h-3 w-3 text-secondary" />
                <span className="text-[9px] text-white/40">WARNINGS</span>
              </div>
              <span className="text-lg font-black text-secondary">{stats.warnings}</span>
            </div>
            <div className="bg-white/5 border border-white/10 p-2 rounded">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="h-3 w-3 text-white/60" />
                <span className="text-[9px] text-white/40">DURATION</span>
              </div>
              <span className="text-lg font-black text-white/80">{elapsed.toFixed(0)}s</span>
            </div>
          </div>

          {/* Summary Text */}
          <div className="bg-white/5 border border-white/10 rounded p-3">
            <h3 className="text-[10px] font-black tracking-wider text-primary mb-2">AI_GENERATED_SUMMARY</h3>
            {loading ? (
              <div className="flex items-center gap-2 text-white/40">
                <div className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span className="text-[11px]">Generating summary...</span>
              </div>
            ) : (
              <p className="text-[11px] text-white/70 leading-relaxed whitespace-pre-wrap">
                {summary || 'No summary available. Start a patrol mission to generate insights.'}
              </p>
            )}
          </div>

          {/* Recent Alerts */}
          {stats.alerts > 0 && (
            <div className="bg-white/5 border border-white/10 rounded p-3">
              <h3 className="text-[10px] font-black tracking-wider text-destructive mb-2">RECENT_ALERTS</h3>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {events
                  .filter(e => e.type === 'ALERT')
                  .slice(-5)
                  .reverse()
                  .map((alert, i) => (
                    <div key={i} className="flex items-start gap-2 text-[10px] text-white/60">
                      <span className="text-destructive">[{alert.timestamp}]</span>
                      <span>{alert.message}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer - Export Options */}
        <div className="border-t border-white/10 px-4 py-3 flex items-center justify-between">
          <span className="text-[9px] text-white/40">
            Generated {new Date().toLocaleTimeString()}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportReport('txt')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white/80 text-[10px] font-bold tracking-wider rounded transition-colors"
            >
              <Download className="h-3 w-3" />
              TXT
            </button>
            <button
              onClick={() => exportReport('json')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/80 text-primary-foreground text-[10px] font-bold tracking-wider rounded transition-colors"
            >
              <Download className="h-3 w-3" />
              JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
