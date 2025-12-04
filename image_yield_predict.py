import io
import base64
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from ultralytics import YOLO
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load model safely inside startup event
@app.on_event("startup")
def load_model():
    global model
    logger.info("Loading YOLO model...")
    model = YOLO("best.pt")
    logger.info("YOLO model loaded successfully.")

@app.get("/")
def home():
    return {"status": "Mango Yield API Running"}

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    image_bytes = await file.read()
    image = Image.open(io.BytesIO(image_bytes))

    # Run YOLO prediction
    results = model.predict(image, save=False)

    # Extract count
    count = 0
    for r in results:
        count += len(r.boxes)

    # Convert segmented image to base64
    r = results[0]
    seg_img = r.plot()  # numpy array with boxes
    seg_pil = Image.fromarray(seg_img)
    buffer = io.BytesIO()
    seg_pil.save(buffer, format="JPEG")
    img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")

    return {
        "MANGO_COUNT": count,
        "YIELD_VALUE": float(count * 0.0),  # update formula later
        "SEGMENTED_IMAGE_BASE64": img_str,
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
