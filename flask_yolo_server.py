import os
import uuid
import cv2
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from ultralytics import YOLO
import logging

# ---------------- CONFIG ----------------
MODEL_PATH = "best.pt"               # Downloaded YOLO model
CONF_THRESHOLD = 0.25
IOU = 0.45
AVG_MANGO_WEIGHT_G = 200            # Adjust as needed
UPLOAD_FOLDER = "uploads"
OUT_DIR = "yolo_out"
SAMPLE_AREA_M2 = 10                 # 1 image represents 10m²
HECTARE_M2 = 10000
# ----------------------------------------

logging.basicConfig(level=logging.INFO)

# Load YOLO model ONCE (very important)
logging.info(f"Loading YOLO model from: {MODEL_PATH}")
try:
    if not os.path.exists(MODEL_PATH):
        logging.error(f"Model file not found: {MODEL_PATH}")
        logging.info("Available model files:")
        for f in os.listdir("."):
            if f.endswith(".pt"):
                logging.info(f"  - {f}")
        model = None
    else:
        model = YOLO(MODEL_PATH)
        logging.info(f"Model '{MODEL_PATH}' loaded successfully!")
except Exception as e:
    logging.error(f"Failed to load model: {e}")
    import traceback
    logging.error(traceback.format_exc())
    model = None

app = Flask(__name__, static_folder=OUT_DIR)
CORS(app)

# Create directories
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

def predict_and_count(image_path):
    if model is None:
        raise Exception("Model not loaded")
    
    results = model.predict(source=image_path, imgsz=640, conf=CONF_THRESHOLD, iou=IOU, verbose=False)
    r = results[0]
    count = 0
    detections = []
    img = cv2.imread(image_path)
    
    if img is None:
        raise Exception(f"Could not read image: {image_path}")
    
    for box in r.boxes:
        conf = float(box.conf)
        cls = int(box.cls)
        if conf < CONF_THRESHOLD:
            continue
        count += 1
        xyxy = box.xyxy[0].cpu().numpy()
        x1, y1, x2, y2 = map(int, xyxy)
        # Draw bounding box
        cv2.rectangle(img, (x1, y1), (x2, y2), (0, 255, 0), 2)
        cv2.putText(img, f"Mango {conf:.2f}", (x1, y1 - 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 0), 2)
        detections.append(conf)
    
    # Save annotated file
    unique_output = f"{uuid.uuid4().hex}.jpg"
    out_path = os.path.join(OUT_DIR, unique_output)
    cv2.imwrite(out_path, img)
    return count, out_path, detections

def mango_weight(count):
    return (count * AVG_MANGO_WEIGHT_G) / 1000.0

@app.route("/predict", methods=["POST"])
def predict():
    if model is None:
        return jsonify({"error": "Model not loaded"}), 500
    
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400
    
    ext = os.path.splitext(file.filename)[1]
    filename = f"{uuid.uuid4().hex}{ext}"
    img_path = os.path.join(UPLOAD_FOLDER, filename)
    
    try:
        file.save(img_path)
        count, annotated_path, detections = predict_and_count(img_path)
        weight_kg = mango_weight(count)
        # yield per hectare
        yield_ton_per_ha = (weight_kg / SAMPLE_AREA_M2) * (HECTARE_M2 / 1000)
        avg_conf = (sum(detections) / len(detections) * 100) if detections else 0
        
        # Clean up uploaded file
        if os.path.exists(img_path):
            os.remove(img_path)
        
        return jsonify({
            "count": count,
            "weight_kg": round(weight_kg, 2),
            "yield_ton_per_hectare": round(yield_ton_per_ha, 2),
            "avg_confidence_percent": round(avg_conf, 1),
            "annotated_url": f"/{OUT_DIR}/{os.path.basename(annotated_path)}"
        })
    except Exception as e:
        logging.error(f"Prediction error: {e}")
        if os.path.exists(img_path):
            os.remove(img_path)
        return jsonify({"error": str(e)}), 500

@app.route(f"/{OUT_DIR}/<filename>")
def serve_annotated(filename):
    return send_from_directory(OUT_DIR, filename)

@app.route("/")
def home():
    return jsonify({
        "status": "Flask YOLO Mango Detection API Running",
        "model_loaded": model is not None,
        "model_path": MODEL_PATH
    })

@app.route("/health")
def health():
    return jsonify({
        "status": "ok",
        "model_loaded": model is not None,
        "port": 5000
    })

if __name__ == "__main__":
    print("\n" + "="*60)
    print("Flask YOLO Mango Detection Server")
    print("="*60)
    if model is None:
        print("WARNING: Model not loaded! Server will start but predictions will fail.")
        print("Make sure 'best.pt' exists in the current directory.")
    else:
        print(f"✓ Model '{MODEL_PATH}' loaded successfully!")
    print(f"✓ Server starting on http://127.0.0.1:5000")
    print("✓ Health check: http://127.0.0.1:5000/health")
    print("✓ API endpoint: http://127.0.0.1:5000/predict")
    print("="*60 + "\n")
    try:
        app.run(host="127.0.0.1", port=5000, debug=True, use_reloader=False)
    except Exception as e:
        print(f"\nERROR: Failed to start server: {e}")
        print("Make sure port 5000 is not already in use.")
        import sys
        sys.exit(1)

