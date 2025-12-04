"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Upload, Loader2, Image as ImageIcon } from "lucide-react";

interface MangoImageAnalysisProps {
  onBack: () => void;
}

interface AnalysisResult {
  segmentedImage: string;
  analysis: string;
  confidence: number;
  yield: string;
  mangoCount: number;
}

export default function MangoImageAnalysis({ onBack }: MangoImageAnalysisProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File) => {
    if (file && file.type.startsWith("image/")) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setResult(null);
      setError("");
    } else {
      setError("Please select a valid image file");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);

      const response = await fetch("http://localhost:8000/predict", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const txt = await response.text();
        throw new Error("Upload failed: " + txt);
      }

      const data = await response.json(); // JSON response from FastAPI
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze image");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const resetAnalysis = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError("");
  };

  return (
    <div>
      {/* Back Button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-primary hover:text-primary/80 mb-6 transition-colors"
      >
        <ArrowLeft size={20} />
        <span>Back to Dashboard</span>
      </button>

      {/* Title */}
      <h2 className="text-3xl font-bold mb-2">Mango Image Analysis</h2>
      <p className="text-muted-foreground mb-8">
        Upload a mango image for AI-powered segmentation using YOLO deep learning model
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upload Section */}
        <div>
          <Card className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer ${
                  dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                }`}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelect(file);
                  }}
                />

                {previewUrl ? (
                  <div className="space-y-4">
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="max-w-full max-h-64 mx-auto rounded-lg object-contain"
                    />
                    <p className="text-sm text-muted-foreground">{selectedFile?.name}</p>

                    <Button type="button" variant="outline" onClick={resetAnalysis}>
                      Choose Another Image
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                      <ImageIcon size={32} className="text-primary" />
                    </div>

                    <p className="text-lg font-medium">Upload Mango Image</p>

                    <p className="text-sm text-muted-foreground mb-4">
                      Drag & drop or click to browse
                    </p>

                    <Button type="button" variant="outline">
                      <Upload size={16} className="mr-2" /> Choose Image
                    </Button>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={!selectedFile || loading}
                className="w-full h-11 bg-gradient-to-r from-accent to-primary text-white"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="mr-2 animate-spin" /> Analyzing...
                  </>
                ) : (
                  "Analyze Image"
                )}
              </Button>
            </form>
          </Card>
        </div>

        {/* Results Section */}
        <div>
          {result && (
            <Card className="p-6 bg-gradient-to-br from-accent/5 to-primary/5 border-2">
              <h3 className="text-xl font-bold mb-4">Analysis Result</h3>

              <div className="space-y-4">
                {/* Metrics */}
                <div className="bg-background p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Predicted Yield</p>
                  <p className="text-3xl font-bold">{parseFloat(result.yield).toFixed(3)} tons/ha</p>
                </div>

                <div className="bg-background p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Confidence</p>
                  <p className="text-3xl font-bold">{result.confidence.toFixed(1)}%</p>
                </div>

                {/* Analysis */}
                <div className="bg-background p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Analysis</p>
                  <p>{result.analysis}</p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
