from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class Severity(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


@dataclass(slots=True)
class TelemetrySnapshot:
    drone_id: str
    battery_percent: int
    wind_speed_mps: float
    altitude_m: float
    signal_loss_seconds: float
    gps_drift_m: float
    zone_label: str
    fail_safe_engaged: bool = False


@dataclass(slots=True)
class SecurityAlert:
    code: str
    severity: Severity
    message: str
    recommended_action: str
