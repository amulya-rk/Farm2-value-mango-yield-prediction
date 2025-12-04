import sys
import os
from ultralytics import YOLO              # pip install ultralytics
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS              # pip install Flask-Cors
from werkzeug.utils import secure_filename
import cv2
import numpy as np
import logging
import uuid

# Configure logging
logging.basicConfig(level=logging.INFO)

# ---------- CONFIG ----------
CONF_THRESHOLD = 0.25            # confidence threshold (tune)
IOU = 0.45                       # NMS iou threshold
CLASS_TO_COUNT = None            # None => count all classes; or list of ints e.g. [0]
AVG_MANGO_WEIGHT_G = 200         # average weight per mango in grams (adjust/calibrate)
UPLOAD_FOLDER = 'uploads'
OUT_DIR = "yolo_out"             # This will be our static folder for results
SAMPLE_AREA_M2 = 10.0            # The area (in m^2) represented by a single sample image
HECTARE_M2 = 10000.0             # 10,000 m^2 in one hectare
# -----------------------------

# --- PERFORMANCE OPTIMIZATION: Load model only once at startup ---
logging.info("Loading YOLO model...")
try:
    model = YOLO("best.pt")
    logging.info("YOLO model loaded successfully.")
except Exception as e:
    logging.error(f"Fatal: Failed to load YOLO model. Error: {e}")
    sys.exit(1)

def predict_and_count(image_path, model_instance):
    # run inference
    results = model_instance.predict(source=image_path, imgsz=640, conf=CONF_THRESHOLD, iou=IOU, verbose=False)
    # results is a list (one entry per image). We'll use first
    r = results[0]
    # r.boxes contains detected boxes; each box has conf, cls, xyxy
    boxes = r.boxes
    count = 0
    detections = []
    for box in boxes:
        # Note: ultralytics already filters by conf, but we do it again for clarity
        conf = float(box.conf.cpu().numpy()) if hasattr(box, "conf") else float(box.conf)
        cls = int(box.cls.cpu().numpy()) if hasattr(box, "cls") else int(box.cls)
        if conf < CONF_THRESHOLD:
            continue
        # optionally filter by class:
        if CLASS_TO_COUNT is None or cls in CLASS_TO_COUNT:
            count += 1
            xyxy = box.xyxy.cpu().numpy().tolist()[0]  # [x1, y1, x2, y2]
            detections.append((xyxy, cls, conf))

    # Visualization: annotate and save
    os.makedirs(OUT_DIR, exist_ok=True)
    img = cv2.imread(image_path)
    for (xyxy, cls, conf) in detections:
        x1, y1, x2, y2 = map(int, xyxy)
        cv2.rectangle(img, (x1, y1), (x2, y2), (0,255,0), 2)
        cv2.putText(img, f"mango {conf:.2f}", (x1, y1-8), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0,255,0), 2)

    # Use the unique filename for the output image as well
    unique_filename = os.path.basename(image_path)
    out_path = os.path.join(OUT_DIR, unique_filename)
    cv2.imwrite(out_path, img)
    return count, out_path, detections

def count_to_yield(count, avg_weight_g=AVG_MANGO_WEIGHT_G):
    total_weight_kg = (count * avg_weight_g) / 1000.0
    return total_weight_kg

app = Flask(__name__, static_folder=OUT_DIR)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
# --- FIX: Enable CORS for all domains on all routes ---
CORS(app)


# Ensure upload and output directories exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

# Endpoint to serve the annotated images
@app.route(f'/{OUT_DIR}/<filename>')
def send_annotated_file(filename):
    return send_from_directory(app.static_folder, filename)

@app.route('/predict', methods=['POST'])
def predict():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part in the request'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected for uploading'}), 400

    if file:
        original_filename = secure_filename(file.filename)
        file_extension = os.path.splitext(original_filename)[1]
        unique_filename = f"{uuid.uuid4().hex}{file_extension}"

        image_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(image_path)
        logging.info(f"File saved to {image_path}")

        try:
            # --- Perform Prediction using the pre-loaded model ---
            count, annotated_path, detections = predict_and_count(image_path, model)
            weight_kg = count_to_yield(count)

            # The URL the frontend can use to fetch the image
            annotated_url = f'/{OUT_DIR}/{unique_filename}'

            # --- NEW: Calculate yield per hectare and average confidence ---
            yield_per_sample_kg = weight_kg
            yield_ton_per_hectare = (yield_per_sample_kg / SAMPLE_AREA_M2) * (HECTARE_M2 / 1000) if SAMPLE_AREA_M2 > 0 else 0

            total_confidence = sum(d[2] for d in detections)
            avg_confidence = (total_confidence / count) if count > 0 else 0.0

            logging.info(f"Prediction successful: count={count}, weight={weight_kg:.2f}kg")
            return jsonify({
                'count': count,
                'weight_kg': round(weight_kg, 2),
                'annotated_url': annotated_url,
                'yield_ton_per_hectare': round(yield_ton_per_hectare, 2),
                'avg_confidence_percent': round(avg_confidence * 100, 1)
            })
        except Exception as e:
            logging.error(f"An error occurred during prediction: {e}")
            return jsonify({'error': 'Failed to process image'}), 500

if __name__ == '__main__':
    # Note: `debug=True` reloads on code change, which will reload the model.
    # For production, use a proper WSGI server like Gunicorn or Waitress.
    app.run(debug=True, port=5000)
