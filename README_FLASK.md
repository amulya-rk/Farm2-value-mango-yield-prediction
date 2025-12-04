# How to Start Flask Server

## Quick Start (Easiest Method)

**Double-click:** `start_flask_server.bat`

This will automatically:
- Activate your virtual environment
- Start Flask on port 5000
- Load your YOLO model (best.pt)

## Manual Start (PowerShell)

1. Open PowerShell
2. Navigate to project folder:
   ```
   cd C:\Users\sahus\Waste\v0-farm2-value-web-app
   ```
3. Activate virtual environment:
   ```
   .\myenv\Scripts\activate
   ```
4. Start Flask:
   ```
   python flask_yolo_server.py
   ```

## Verify Flask is Running

1. Open browser: http://127.0.0.1:5000/health
2. You should see: `{"status": "ok", "model_loaded": true, "port": 5000}`

## Important Notes

- **Keep the Flask terminal window open** - closing it stops Flask
- Flask must be running before using Image Yield Prediction in the app
- If port 5000 is busy, close other apps using that port

## Troubleshooting

- **"Port 5000 already in use"**: Close other apps using port 5000
- **"Model not found"**: Make sure `best.pt` is in the project folder
- **"Module not found"**: Run `pip install -r requirements.txt`

