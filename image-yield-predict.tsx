// image-yield-predict.tsx
import React, { useState, useCallback } from 'react';

interface PredictionResult {
  count: number;
  weight_kg: number;
  yield_ton_per_hectare: number;
  avg_confidence: number;
  annotated_url: string;
}

const API_BASE_URL = 'http://127.0.0.1:5000';

export default function ImageYieldPredictor(): JSX.Element {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setSelectedFile(f);
    setResult(null);
    setError(null);
    if (f) {
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (!selectedFile) {
      setError('Please choose an image file.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setResult(null);

    const fd = new FormData();
    fd.append('file', selectedFile);

    try {
      const resp = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        body: fd,
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'Server returned an error');
      }
      const data = await resp.json();
      // Map server keys to our interface names
      const mapped: PredictionResult = {
        count: data.count ?? 0,
        weight_kg: data.weight_kg ?? 0,
        yield_ton_per_hectare: data.yield_ton_per_hectare ?? 0,
        // Backend returns avg_confidence_percent (0–100), we keep it as-is
        avg_confidence: data.avg_confidence_percent ?? 0,
        annotated_url: data.annotated_url ?? '',
      };
      setResult(mapped);
    } catch (err: any) {
      setError(err.message ?? 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [selectedFile]);

  return (
    <div style={{ fontFamily: 'sans-serif', maxWidth: 900, margin: '20px auto', padding: 20, border: '4px solid #1E90FF', borderRadius: 12 }}>
      <h1 style={{ color: '#1E90FF', margin: 0 }}>DYNAMIC YIELD PREDICTOR (Live)</h1>
      <p style={{ marginTop: 6 }}>Upload an image of mangoes. The app sends it to the backend and displays the model result.</p>

      <input type="file" accept="image/*" onChange={handleFileChange} />
      <div style={{ marginTop: 12 }}>
        <button onClick={handleSubmit} disabled={isLoading || !selectedFile}>
          {isLoading ? 'Analyzing...' : 'Predict Yield'}
        </button>
      </div>

      {error && <p style={{ color: 'crimson' }}>Error: {error}</p>}

      <div style={{ display: 'flex', gap: 16, marginTop: 20 }}>
        {preview && (
          <div style={{ flex: 1 }}>
            <h4>Original</h4>
            <img src={preview} alt="preview" style={{ width: '100%', borderRadius: 8 }} />
          </div>
        )}

        {result && (
          <div style={{ width: 360 }}>
            <h4>Result</h4>
            {result.annotated_url ? (
              <img src={`${API_BASE_URL}${result.annotated_url}`} alt="annotated" style={{ width: '100%', borderRadius: 8 }} />
            ) : (
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8 }}>No annotated image returned.</div>
            )}
            <div style={{ marginTop: 12, padding: 12, background: '#f7f7f7', borderRadius: 8 }}>
              <p><strong>Mangoes counted:</strong> {result.count}</p>
              <p><strong>Estimated weight (kg):</strong> {result.weight_kg}</p>
              <p><strong>Yield (tons/ha):</strong> {result.yield_ton_per_hectare}</p>
              <p><strong>Avg confidence:</strong> {result.avg_confidence.toFixed(1)}%</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
