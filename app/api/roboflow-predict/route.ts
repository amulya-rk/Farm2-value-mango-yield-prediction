import { NextRequest, NextResponse } from "next/server";

const FLASK_API_URL = "http://127.0.0.1:5000/predict";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("image") as File;

    if (!file) {
      return NextResponse.json({ error: "No image uploaded" }, { status: 400 });
    }

    // Convert uploaded image to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Construct multipart/form-data manually for better server-side compatibility
    const boundary = `----WebKitFormBoundary${Date.now()}`;
    const filename = file.name || "image.jpg";
    const contentType = file.type || "image/jpeg";

    const formDataBuffer = Buffer.concat([
      Buffer.from(`--${boundary}\r\n`),
      Buffer.from(`Content-Disposition: form-data; name="file"; filename="${filename}"\r\n`),
      Buffer.from(`Content-Type: ${contentType}\r\n\r\n`),
      buffer,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    // Send to Flask backend with proper error handling
    let response: Response;
    try {
      response = await fetch(FLASK_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
        },
        body: formDataBuffer,
      });
    } catch (fetchError: any) {
      console.error("Fetch error details:", fetchError);
      return NextResponse.json(
        {
          error: `Cannot connect to Flask server. Make sure it's running on http://127.0.0.1:5000. Error: ${fetchError.message}`,
        },
        { status: 503 }
      );
    }

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json(
        { error: `Flask error: ${err}` },
        { status: response.status }
      );
    }

    const result = await response.json();

    // Map Flask response to component format
    return NextResponse.json({
      segmentedImage: `http://127.0.0.1:5000${result.annotated_url}`,
      mangoCount: result.count || 0,
      yield: result.yield_ton_per_hectare || 0,
      confidence: result.avg_confidence_percent || 0,
      analysis: `Detected ${result.count || 0} mangoes → estimated yield: ${(
        result.yield_ton_per_hectare || 0
      ).toFixed(2)} tons/ha`,
    });
  } catch (err: any) {
    console.error("Flask API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to process image. Make sure Flask server is running on http://127.0.0.1:5000" },
      { status: 500 }
    );
  }
}

