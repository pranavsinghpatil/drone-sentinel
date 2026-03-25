from drone_security_agent.agent import DroneSecurityAgent
from drone_security_agent.config import AgentConfig
from drone_security_agent.schemas import Severity, TelemetrySnapshot


def test_agent_detects_multiple_security_issues() -> None:
    agent = DroneSecurityAgent(config=AgentConfig())
    snapshot = TelemetrySnapshot(
        drone_id="test-1",
        battery_percent=12,
        wind_speed_mps=16.4,
        altitude_m=140.0,
        signal_loss_seconds=6.0,
        gps_drift_m=31.0,
        zone_label="airport",
        fail_safe_engaged=False,
    )

    summary = agent.inspect(snapshot)

    codes = {alert.code for alert in summary.alerts}
    assert summary.total_alerts == 6
    assert summary.highest_severity == Severity.critical
    assert "NO_FLY_ZONE" in codes
    assert "GPS_SPOOFING_SUSPECTED" in codes
    assert "LINK_JAMMING_SUSPECTED" in codes


def test_fail_safe_alert_only_when_no_other_issue_is_detected() -> None:
    agent = DroneSecurityAgent(config=AgentConfig())
    snapshot = TelemetrySnapshot(
        drone_id="test-2",
        battery_percent=75,
        wind_speed_mps=4.0,
        altitude_m=40.0,
        signal_loss_seconds=0.0,
        gps_drift_m=2.0,
        zone_label="urban_corridor",
        fail_safe_engaged=True,
    )

    summary = agent.inspect(snapshot)

    assert summary.total_alerts == 1
    assert summary.highest_severity == Severity.low
    assert summary.alerts[0].code == "FAIL_SAFE_ACTIVE"
