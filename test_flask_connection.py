"""Quick test to check if Flask server is running"""
import requests
import sys

try:
    response = requests.get("http://127.0.0.1:5000/health", timeout=2)
    if response.status_code == 200:
        print("[OK] Flask server is RUNNING!")
        print(f"Response: {response.json()}")
        sys.exit(0)
    else:
        print(f"[ERROR] Flask server responded with status {response.status_code}")
        sys.exit(1)
except requests.exceptions.ConnectionError:
    print("[ERROR] Flask server is NOT running!")
    print("\nTo start Flask server:")
    print("  1. Double-click: start_flask_server.bat")
    print("  2. Or run: python flask_yolo_server.py")
    sys.exit(1)
except Exception as e:
    print(f"[ERROR] Error checking Flask: {e}")
    sys.exit(1)

