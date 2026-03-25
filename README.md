# Drone Security Agent

A lightweight starter repository for building a drone security agent that inspects telemetry and raises security alerts for risky flight conditions.

## What is included

- Python package scaffold under `src/drone_security_agent`
- Typed telemetry and alert models
- Rule-based detection engine for common security issues
- Small command-line demo entrypoint
- Basic pytest coverage for the alert pipeline

## Quick start

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .
pip install pytest
python -m drone_security_agent.main
pytest
```

## Current scope

This starter focuses on a deterministic security pipeline so the repo is stable and testable from day one. It can later grow into a larger agent with streaming telemetry, policy learning, computer vision, or incident response workflows.
