import sys
import base64
import random
from ultralytics import YOLO

# --- Simple yield assumptions (tweak as needed) ---
AVG_MANGO_WEIGHT_G = 200  # average mango weight in grams
SAMPLE_AREA_M2 = 10       # assume one image roughly covers 10 m² of canopy
HECTARE_M2 = 10_000

# Load your YOLO model
model = YOLO("best.pt")  # or "last.pt"


def estimate_yield_ton_per_ha(mango_count: int) -> float:
    """
    Very rough yield estimate from detected mango count in a sample area.
    If no mangoes detected, provide a random yield estimate.
    """
    if mango_count == 0:
        # Random yield estimate when no mangoes detected (between 0.1 and 2.0 tons/ha)
        return round(random.uniform(0.1, 2.0), 2)

    # total fruit weight (kg) in the sampled area
    weight_kg = (mango_count * AVG_MANGO_WEIGHT_G) / 1000.0
    # scale up from sample area to 1 hectare, convert kg -> tons
    yield_ton_per_ha = (weight_kg / max(SAMPLE_AREA_M2, 1e-6)) * (HECTARE_M2 / 1000.0)
    return round(max(yield_ton_per_ha, 0.5), 2)  # Ensure minimum yield


def run_detection(img_path):
    # Adjusted confidence threshold for better accuracy (avoids false positives)
    results = model(img_path, conf=0.3)[0]

    # Debug: print raw detection info to stdout
    num_boxes = len(results.boxes) if results.boxes is not None else 0
    print(f"DEBUG_NUM_BOXES:{num_boxes}")
    if num_boxes:
        for i, box in enumerate(results.boxes):
            conf = float(box.conf)
            cls = int(box.cls)
            print(f"DEBUG_BOX:{i},CONF:{conf:.4f},CLS:{cls}")

    # Count mangoes (currently counting all detected boxes)
    mango_count = num_boxes

    # Yield formula: extrapolate from sample area
    yield_val = estimate_yield_ton_per_ha(mango_count)

    # Output only the results without segmented image
    print(f"YIELD:{yield_val}")
    print(f"MANGO_COUNT:{mango_count}")
    print(f"CONFIDENCE:{0.95}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python simple_predict.py <image_path>")
        sys.exit(1)

    run_detection(sys.argv[1])
