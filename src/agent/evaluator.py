from typing import List
import re

class Evaluator:
    """
    Evaluates the VLM frame description against predefined security rules.
    In a full production scenario, this could be an LLM itself checking rules,
    but for speed and determinism, rule-based Regex/Keyword matching is effective.
    """
    def __init__(self):
        # Define high-level alert keywords or rules
        self.rules = {
            "loitering": ["loitering", "unauthorized person", "intruder", "person near property"],
            "suspicious_vehicle": ["blue truck", "unknown vehicle", "speeding car"]
        }

    def evaluate(self, description: str, telemetry: dict) -> List[str]:
        """Returns a list of alert strings if the description flags any rules."""
        lower_desc = description.lower()
        active_alerts = []
        
        # Rule 1: Loitering Checks at Night
        for keyword in self.rules["loitering"]:
            if keyword in lower_desc:
                alert = f"WARNING: {keyword.capitalize()} detected at {telemetry.get('zone', 'Unknown Location')}."
                active_alerts.append(alert)
                break # trigger only once for this rule

        # Rule 2: Suspicious Vehicles
        for keyword in self.rules["suspicious_vehicle"]:
            if keyword in lower_desc:
                alert = f"ALERT: Suspicious {keyword} spotted near {telemetry.get('zone', 'Main Gate')}."
                active_alerts.append(alert)
                break

        return active_alerts
