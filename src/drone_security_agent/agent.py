from __future__ import annotations

from dataclasses import dataclass

from drone_security_agent.config import AgentConfig
from drone_security_agent.detector import DetectionSummary, summarize_alerts
from drone_security_agent.policy import SecurityPolicy
from drone_security_agent.schemas import TelemetrySnapshot


@dataclass(slots=True)
class DroneSecurityAgent:
    config: AgentConfig

    def inspect(self, snapshot: TelemetrySnapshot) -> DetectionSummary:
        policy = SecurityPolicy(self.config.thresholds)
        alerts = policy.evaluate(snapshot)
        return summarize_alerts(alerts)
