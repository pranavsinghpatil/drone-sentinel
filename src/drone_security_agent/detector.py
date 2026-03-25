from __future__ import annotations

from dataclasses import dataclass

from drone_security_agent.schemas import SecurityAlert, Severity


@dataclass(slots=True)
class DetectionSummary:
    highest_severity: Severity | None
    total_alerts: int
    alerts: list[SecurityAlert]


def summarize_alerts(alerts: list[SecurityAlert]) -> DetectionSummary:
    if not alerts:
        return DetectionSummary(highest_severity=None, total_alerts=0, alerts=[])

    ordering = {
        Severity.low: 1,
        Severity.medium: 2,
        Severity.high: 3,
        Severity.critical: 4,
    }
    highest = max(alerts, key=lambda alert: ordering[alert.severity]).severity
    return DetectionSummary(highest_severity=highest, total_alerts=len(alerts), alerts=alerts)
