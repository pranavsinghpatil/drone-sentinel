import React from 'react';

const MissionStats = () => {
  return (
    <div className="hud-card">
      <div className="hud-title">MISSION_PROTOCOL</div>
      <div className="metric"><span className="metric-label">ID</span><span className="metric-value accent">FB-2026-X</span></div>
      <div className="metric"><span className="metric-label">Operator</span><span className="metric-value accent">PRNAV_STH</span></div>
      <div className="metric"><span className="metric-label">Mode</span><span className="metric-value accent">AUTO_SENSE</span></div>
      <div className="metric"><span className="metric-label">Vector DB</span><span className="metric-value safe">ACTIVE</span></div>
    </div>
  );
};

export default MissionStats;
