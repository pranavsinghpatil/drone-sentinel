import React from 'react';

const TelemetryBox = ({ telemetry, timestamp }) => {
  return (
    <div className="hud-card" style={{ width: '280px' }}>
      <div className="hud-title">GEOSPATIAL REFERENCE</div>
      <div className="metric">
        <span className="metric-label">Latitude</span>
        <span className="metric-value accent">{telemetry.latitude.toFixed(4)}°N</span>
      </div>
      <div className="metric">
        <span className="metric-label">Longitude</span>
        <span className="metric-value accent">{Math.abs(telemetry.longitude).toFixed(4)}°W</span>
      </div>
      <div className="metric">
        <span className="metric-label">Zone Sect.</span>
        <span className="metric-value accent">{telemetry.zone}</span>
      </div>
      <div className="metric" style={{ borderTop: '1px solid var(--border)', paddingTop: '6px', marginTop: '4px' }}>
        <span className="metric-label">Alt (Baro)</span>
        <span className="metric-value safe">{telemetry.altitude.toFixed(1)} m</span>
      </div>
    </div>
  );
};

export default TelemetryBox;
