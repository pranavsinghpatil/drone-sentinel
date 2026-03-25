from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(slots=True)
class ThreatThresholds:
    min_battery_percent: int = 20
    max_wind_speed_mps: float = 15.0
    max_altitude_m: float = 120.0
    max_signal_loss_seconds: float = 5.0
    max_gps_drift_m: float = 25.0
    no_fly_zones: set[str] = field(default_factory=lambda: {"airport", "military_zone"})


@dataclass(slots=True)
class AgentConfig:
    mission_id: str = "demo-mission"
    operator_id: str = "operator-001"
    thresholds: ThreatThresholds = field(default_factory=ThreatThresholds)
