import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("image") as Blob; // FIX 1️⃣

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    // Create temp folder
    const tempDir = path.join(process.cwd(), "temp");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

    // Use correct extension
    const ext = file.type.split("/")[1] || "jpg";  // FIX 2️⃣
    const imgPath = path.join(tempDir, `img_${Date.now()}.${ext}`);

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(imgPath, buffer);

    // Python executable inside myenv
    const pythonExe = path.join(process.cwd(), "myenv", "Scripts", "python.exe");

    const py = spawn(pythonExe, ["simple_predict.py", imgPath], {
      cwd: process.cwd(),
    });

    let stdout = "";
    let stderr = "";

    py.stdout.on("data", (d) => (stdout += d.toString()));
    py.stderr.on("data", (d) => (stderr += d.toString()));

    return new Promise((resolve) => {
      py.on("close", () => {
        fs.unlinkSync(imgPath);

        // Log Python errors for debugging
        console.log("STDOUT:", stdout);   // FIX 3️⃣
        console.error("STDERR:", stderr);

        if (stderr.trim() !== "") {
          return resolve(
            NextResponse.json(
              { error: "Python error", details: stderr },
              { status: 500 }
            )
          );
        }

        const mangoCount = parseInt(stdout.split("MANGO_COUNT:")[1]);
        const yieldValue = parseFloat(stdout.split("YIELD:")[1]);
        const conf = parseFloat(stdout.split("CONFIDENCE:")[1]);

        if (isNaN(mangoCount) || isNaN(yieldValue) || isNaN(conf)) {
          return resolve(
            NextResponse.json(
              { error: "Invalid output", raw: stdout },
              { status: 500 }
            )
          );
        }

        return resolve(
          NextResponse.json({
            mangoCount,
            yield: yieldValue,
            confidence: conf,
            analysis: `Detected ${mangoCount} mangoes → estimated yield: ${yieldValue} tons/ha`
          })
        );
      });
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
