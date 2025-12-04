"use client";

import type React from "react";
import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Upload, Loader2, Image as ImageIcon } from "lucide-react";

interface ImageYieldPredictionProps {
  onBack: () => void;
}

interface PredictionResult {
  segmentedImage: string;
  analysis: string;
  confidence: number;
  yield: number;
  mangoCount: number;
}

export default function ImageYieldPrediction({
  onBack,
}: ImageYieldPredictionProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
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
      // Next.js API route expects field name "image"
      formData.append("image", selectedFile);

      // Call Next.js API route (calls Python directly, no Flask needed)
      const response = await fetch("/api/image-segmentation", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const txt = await response.text();
        throw new Error("Server Error: " + txt);
      }

      const data = await response.json();
      // /api/image-segmentation already returns fields matching PredictionResult
      setResult(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to analyze image";
      setError(message);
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
        className="flex items-center gap-2 text-primary hover:text-primary/80 mb-6"
      >
        <ArrowLeft size={20} />
        <span>Back to Dashboard</span>
      </button>

      {/* Title */}
      <h2 className="text-3xl font-bold mb-2">Image-Based Mango Yield Prediction</h2>
      <p className="text-muted-foreground mb-8">
        Upload a mango tree image to estimate yield using AI-powered YOLO detection model
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upload Section */}
        <div>
          <Card className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Upload Box */}
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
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
                      className="max-w-full max-h-64 mx-auto rounded-lg object-contain"
                    />
                    <p className="text-sm text-muted-foreground">{selectedFile?.name}</p>
                    <Button type="button" variant="outline" onClick={resetAnalysis}>
                      Choose Different Image
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                      <ImageIcon size={32} className="text-primary" />
                    </div>
                    <p className="text-lg font-medium">Upload Mango Image</p>
                    <p className="text-sm text-muted-foreground">Click to browse</p>
                    <Button type="button" variant="outline">
                      <Upload size={16} className="mr-2" /> Choose Image
                    </Button>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-4 text-sm bg-destructive/10 border border-destructive/40 rounded-lg text-destructive">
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
                    <Loader2 className="animate-spin mr-2" /> Predicting...
                  </>
                ) : (
                  "Predict Yield"
                )}
              </Button>
            </form>
          </Card>
        </div>

        {/* Results Section */}
        <div>
          {result && (
            <Card className="p-6 bg-gradient-to-br from-accent/5 to-primary/5 border-accent/20 border-2">
              <h3 className="text-xl font-bold mb-4">Prediction Result</h3>

              {/* Yield */}
              <div className="bg-background p-4 border rounded-lg mb-4">
                <p className="text-sm text-muted-foreground mb-1">Yield</p>
                <p className="text-3xl font-bold text-primary">
                  {result.yield.toFixed(2)} <span className="text-lg text-muted-foreground">tons/ha</span>
                </p>
              </div>

              {/* Confidence */}
              <div className="bg-background p-4 border rounded-lg">
                <p className="text-sm text-muted-foreground mb-1">Confidence</p>
                <p className="text-3xl font-bold text-accent">{result.confidence.toFixed(1)}%</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
