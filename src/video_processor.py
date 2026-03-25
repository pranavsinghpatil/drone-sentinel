import cv2
import csv
import os

class VideoProcessor:
    def __init__(self, video_path: str, telemetry_path: str):
        self.video_path = video_path
        self.telemetry_path = telemetry_path
        
        # Load telemetry into a dictionary keyed by timestamp string "0.0", "1.0", etc
        self.telemetry_data = {}
        if os.path.exists(telemetry_path):
            with open(telemetry_path, 'r') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    self.telemetry_data[row['timestamp']] = {
                        "altitude": float(row['altitude']),
                        "latitude": float(row['latitude']),
                        "longitude": float(row['longitude']),
                        "zone": row['zone']
                    }
                    
    def get_telemetry(self, timestamp: float) -> dict:
        """Finds closest telemetry row for a given timestamp."""
        ts_str = f"{timestamp:.1f}"
        if ts_str in self.telemetry_data:
            return {"timestamp": timestamp, **self.telemetry_data[ts_str]}
        
        # Fallback to closest
        closest_ts = min([float(k) for k in self.telemetry_data.keys()], key=lambda k: abs(k - timestamp), default=None)
        if closest_ts is not None:
             return {"timestamp": timestamp, **self.telemetry_data[f"{closest_ts:.1f}"]}
             
        return {"timestamp": timestamp, "altitude": 0.0, "zone": "Unknown"}

    def extract_frame(self, timestamp: float, output_path: str = "temp_frame.jpg"):
        """Extracts a specific frame by timestamp (seconds) and saves it to disk."""
        cap = cv2.VideoCapture(self.video_path)
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_number = int(timestamp * fps)
        
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_number)
        ret, frame = cap.read()
        
        if ret:
            cv2.imwrite(output_path, frame)
            cap.release()
            return output_path
        
        cap.release()
        return None
