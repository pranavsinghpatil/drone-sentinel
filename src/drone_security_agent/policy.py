from __future__ import annotations

from drone_security_agent.config import ThreatThresholds
from drone_security_agent.schemas import SecurityAlert, Severity, TelemetrySnapshot


class SecurityPolicy:
    """Rule set for inspecting a telemetry snapshot."""

    def __init__(self, thresholds: ThreatThresholds) -> None:
        self.thresholds = thresholds

    def evaluate(self, snapshot: TelemetrySnapshot) -> list[SecurityAlert]:
        alerts: list[SecurityAlert] = []

        if snapshot.zone_label in self.thresholds.no_fly_zones:
            alerts.append(
                SecurityAlert(
                    code="NO_FLY_ZONE",
                    severity=Severity.critical,
                    message=f"Drone entered restricted zone: {snapshot.zone_label}.",
                    recommended_action="Trigger immediate return-to-home and notify the operator.",
                )
            )

        if snapshot.gps_drift_m > self.thresholds.max_gps_drift_m:
            alerts.append(
                SecurityAlert(
                    code="GPS_SPOOFING_SUSPECTED",
                    severity=Severity.high,
                    message="GPS drift exceeded the safe threshold.",
                    recommended_action="Cross-check position with inertial and visual navigation before continuing the mission.",
                )
            )

        if snapshot.signal_loss_seconds > self.thresholds.max_signal_loss_seconds:
            alerts.append(
                SecurityAlert(
                    code="LINK_JAMMING_SUSPECTED",
                    severity=Severity.high,
                    message="Signal loss duration indicates possible communication interference.",
                    recommended_action="Switch to fail-safe communications mode and reduce mission complexity.",
                )
            )

        if snapshot.battery_percent < self.thresholds.min_battery_percent:
            alerts.append(
                SecurityAlert(
                    code="LOW_BATTERY_RISK",
                    severity=Severity.medium,
                    message="Battery level is below the configured threshold.",
                    recommended_action="Return to a safe landing zone and pause non-essential tasks.",
                )
            )

        if snapshot.wind_speed_mps > self.thresholds.max_wind_speed_mps:
            alerts.append(
                SecurityAlert(
                    code="HIGH_WIND_EXPOSURE",
                    severity=Severity.medium,
                    message="Wind speed is above the safe operational threshold.",
                    recommended_action="Lower altitude or abort the mission if stability degrades.",
                )
            )

        if snapshot.altitude_m > self.thresholds.max_altitude_m:
            alerts.append(
                SecurityAlert(
                    code="ALTITUDE_LIMIT_EXCEEDED",
                    severity=Severity.low,
                    message="Altitude exceeds the configured operational ceiling.",
                    recommended_action="Descend to compliant altitude and re-evaluate the flight path.",
                )
            )

        if snapshot.fail_safe_engaged and not alerts:
            alerts.append(
                SecurityAlert(
                    code="FAIL_SAFE_ACTIVE",
                    severity=Severity.low,
                    message="Fail-safe mode is active without a detected threshold breach.",
                    recommended_action="Inspect controller logs to confirm whether the fail-safe trigger was manual or automatic.",
                )
            )

        return alerts
