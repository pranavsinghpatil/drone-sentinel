from __future__ import annotations

from drone_security_agent.agent import DroneSecurityAgent
from drone_security_agent.config import AgentConfig
from drone_security_agent.schemas import TelemetrySnapshot


def demo_snapshot() -> TelemetrySnapshot:
    return TelemetrySnapshot(
        drone_id="drone-alpha",
        battery_percent=17,
        wind_speed_mps=18.3,
        altitude_m=131.0,
        signal_loss_seconds=7.2,
        gps_drift_m=42.5,
        zone_label="airport",
        fail_safe_engaged=True,
    )


def main() -> None:
    agent = DroneSecurityAgent(config=AgentConfig())
    summary = agent.inspect(demo_snapshot())

    print(f"Mission: {agent.config.mission_id}")
    print(f"Operator: {agent.config.operator_id}")
    print(f"Total alerts: {summary.total_alerts}")
    print(f"Highest severity: {summary.highest_severity}")
    print()

    for alert in summary.alerts:
        print(f"[{alert.severity.upper()}] {alert.code}")
        print(f"- {alert.message}")
        print(f"- Recommended action: {alert.recommended_action}")
        print()


if __name__ == "__main__":
    main()
