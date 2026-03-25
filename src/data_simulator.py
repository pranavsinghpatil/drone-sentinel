import cv2
import csv
import os
import numpy as np

def generate_mock_data(video_path="data/patrol_video.mp4", telemetry_path="data/telemetry.csv", fps=30, duration=30):
    """
    Generates a mock 30-second drone patrol video and synchronized telemetry CSV.
    The video simply renders colored shapes driving around a map background to simulate events.
    """
    os.makedirs(os.path.dirname(video_path), exist_ok=True)
    
    width, height = 640, 480
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(video_path, fourcc, fps, (width, height))
    
    telemetry_data = [["timestamp", "altitude", "latitude", "longitude", "zone"]]
    
    # Base "Property Map"
    base_map = np.full((height, width, 3), (50, 200, 50), dtype=np.uint8) # Green field
    cv2.rectangle(base_map, (100, 100), (500, 400), (150, 150, 150), -1) # Concrete property
    cv2.putText(base_map, "Main Property", (120, 130), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 0), 2)
    cv2.circle(base_map, (100, 250), 30, (0, 0, 255), -1) # Main Gate
    cv2.putText(base_map, "Gate", (50, 250), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 2)
    
    total_frames = fps * duration
    
    for frame_i in range(total_frames):
        ts = frame_i / fps
        frame = base_map.copy()
        
        # Determine drone telemetry (simulated patrol path)
        drone_x = 320 + int(200 * np.sin(ts / 5))
        drone_y = 240 + int(150 * np.cos(ts / 5))
        altitude = 50 + int(10 * np.sin(ts / 2))
        zone = "Gate" if drone_x < 200 and drone_y > 200 else "Inner Perimeter"
        
        # Add visual events for VLM to detect
        if 5 <= ts <= 15:
            # Event 1: Blue truck entering the gate
            truck_x = 100 + int((ts - 5) * 30)
            cv2.rectangle(frame, (truck_x, 240), (truck_x + 60, 280), (255, 0, 0), -1)
            cv2.putText(frame, "Blue Truck", (truck_x, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 0, 0), 2)
        elif 20 <= ts <= 28:
            # Event 2: Person loitering at midnight (simulated with black circle in dark frame)
            # Make the frame darker using alpha blending
            overlay = frame.copy()
            cv2.rectangle(overlay, (0, 0), (width, height), (0, 0, 0), -1)
            frame = cv2.addWeighted(overlay, 0.7, frame, 0.3, 0)
            # Person near property edge
            cv2.circle(frame, (500, 380), 10, (0, 0, 0), -1)
            cv2.putText(frame, "Person", (515, 385), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 2)
        
        # Draw drone FOV overlay to simulate drone view
        cv2.circle(frame, (drone_x, drone_y), 80, (0, 255, 255), 2)
        cv2.putText(frame, f"T: {ts:.1f}s | ALT: {altitude}m", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        
        out.write(frame)
        
        # Log telemetry once per second or logic
        if frame_i % fps == 0:
            telemetry_data.append([f"{ts:.1f}", altitude, f"37.77{drone_x}", f"-122.41{drone_y}", zone])

    out.release()
    
    with open(telemetry_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerows(telemetry_data)
        
    print(f"Generated mock video at {video_path} and telemetry at {telemetry_path}")

if __name__ == "__main__":
    generate_mock_data()
