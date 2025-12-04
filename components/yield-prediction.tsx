"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Loader2 } from "lucide-react"

type WeatherMode = "auto" | "manual"

interface YieldPredictionProps {
  onBack: () => void
}

interface PredictionResult {
  yield: number
  confidence: number
  analysis: string
}

export default function YieldPrediction({ onBack }: YieldPredictionProps) {
  const [formData, setFormData] = useState({
    district: "",
    season: "",
    variety: "",
    soil_type: "",
    rainfall_mm: "",
    temperature_C: "",
    humidity_percent: "",
    area: "",
  })

  const [weatherMode, setWeatherMode] = useState<WeatherMode>("auto")
  const [result, setResult] = useState<PredictionResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [autoFilled, setAutoFilled] = useState(false)
  const [loadingWeather, setLoadingWeather] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  // AUTO WEATHER FETCH (Open-Meteo Seasonal & Current Weather)
  useEffect(() => {
    async function autofillWeather() {
      if (!formData.district || !formData.season) return
      setLoadingWeather(true)
      setAutoFilled(false)

      try {
        // 1. Fetch SEASONAL weather (Open-Meteo climate/ archive API)
        const seasonalRes = await fetch(
          `/api/seasonal-weather?district=${formData.district}&season=${formData.season}`
        )
        const seasonal = seasonalRes.ok ? await seasonalRes.json() : null

        // 2. Fetch CURRENT weather (OpenWeatherMap OR your new dynamic API)
        const currentRes = await fetch(`/api/current-weather?district=${formData.district}`)
        const current = currentRes.ok ? await currentRes.json() : null

        // Extract values
        const seasonalRain = seasonal?.rainfall_mm
        const seasonalTemp = seasonal?.temperature_C
        const seasonalHum = seasonal?.humidity_percent

        const nowTemp = current?.temperature_C
        const nowHum = current?.humidity_percent

        // Pick best values
        const rainfallVal = seasonalRain ?? 800
        const tempVal = nowTemp ?? seasonalTemp ?? 28
        const humidVal = nowHum ?? seasonalHum ?? 70

        setFormData((prev) => ({
          ...prev,
          rainfall_mm: String(rainfallVal.toFixed ? rainfallVal.toFixed(1) : rainfallVal),
          temperature_C: String(tempVal.toFixed ? tempVal.toFixed(1) : tempVal),
          humidity_percent: String(humidVal.toFixed ? humidVal.toFixed(1) : humidVal),
        }))

        setAutoFilled(true)
      } catch (error) {
        console.error("Auto weather error:", error)
      } finally {
        setLoadingWeather(false)
      }
    }

    if (weatherMode === "auto" && formData.district && formData.season) {
      autofillWeather()
    }
  }, [formData.district, formData.season, weatherMode])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setResult(null)

    const missing = Object.entries(formData).some(([_, v]) => !v)
    if (missing) {
      setError("Please fill in all fields")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/predict-yield", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: formData.district,
          season: formData.season,
          variety: formData.variety,
          soil_type: formData.soil_type,
          rainfall_mm: Number(formData.rainfall_mm),
          temperature_C: Number(formData.temperature_C),
          humidity_percent: Number(formData.humidity_percent),
          area: Number(formData.area),
        }),
      })

      if (!response.ok) throw new Error("Prediction failed")
      const data = await response.json()
      setResult(data)
    } catch (err) {
      setError("Failed to generate prediction. Please try again.")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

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

      <h2 className="text-3xl font-bold mb-2">Mango Yield Prediction</h2>
      <p className="text-muted-foreground mb-4">Weather auto-filled using Open-Meteo (no API key needed)</p>

      {/* Weather Mode Toggle */}
      <div className="mb-4">
        <Label htmlFor="weather_mode">Weather Input</Label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="weather_mode"
            type="checkbox"
            checked={weatherMode === "auto"}
            onChange={(e) => setWeatherMode(e.target.checked ? "auto" : "manual")}
          />
          <span className="text-sm">Auto (from Open-Meteo)</span>
        </div>

        {weatherMode === "auto" && loadingWeather && (
          <p className="text-xs text-muted-foreground mt-2">Fetching weather…</p>
        )}

        {weatherMode === "auto" && autoFilled && (
          <p className="text-xs text-green-700 mt-2">Weather auto-filled successfully ✓</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-2">
          <Card className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* District */}
              <div className="space-y-2">
                <Label>District</Label>
                <Select
                  value={formData.district}
                  onValueChange={(value) => handleSelectChange("district", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select district" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Tumkur">Tumkur</SelectItem>
                    <SelectItem value="Kolar">Kolar</SelectItem>
                    <SelectItem value="Mandya">Mandya</SelectItem>
                    <SelectItem value="Hassan">Hassan</SelectItem>
                    <SelectItem value="Chikkaballapur">Chikkaballapur</SelectItem>
                    <SelectItem value="Ramanagara">Ramanagara</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Season */}
              <div className="space-y-2">
                <Label>Season</Label>
                <Select
                  value={formData.season}
                  onValueChange={(value) => handleSelectChange("season", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select season" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Summer">Summer</SelectItem>
                    <SelectItem value="Monsoon">Monsoon</SelectItem>
                    <SelectItem value="Winter">Winter</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Variety */}
              <div className="space-y-2">
                <Label>Variety</Label>
                <Select
                  value={formData.variety}
                  onValueChange={(value) => handleSelectChange("variety", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select variety" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Alphonso">Alphonso</SelectItem>
                    <SelectItem value="Kesar">Kesar</SelectItem>
                    <SelectItem value="Dasheri">Dasheri</SelectItem>
                    <SelectItem value="Banganapalli">Banganapalli</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Soil Type */}
              <div className="space-y-2">
                <Label>Soil Type</Label>
                <Select
                  value={formData.soil_type}
                  onValueChange={(value) => handleSelectChange("soil_type", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select soil" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Loamy">Loamy</SelectItem>
                    <SelectItem value="Sandy">Sandy</SelectItem>
                    <SelectItem value="Clay">Clay</SelectItem>
                    <SelectItem value="Sandy Loam">Sandy Loam</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Rainfall */}
              <div className="space-y-2">
                <Label>Rainfall (mm)</Label>
                <Input
                  name="rainfall_mm"
                  value={formData.rainfall_mm}
                  onChange={handleInputChange}
                  disabled={weatherMode === "auto"}
                />
              </div>

              {/* Temp */}
              <div className="space-y-2">
                <Label>Temperature (°C)</Label>
                <Input
                  name="temperature_C"
                  value={formData.temperature_C}
                  onChange={handleInputChange}
                  disabled={weatherMode === "auto"}
                />
              </div>

              {/* Humidity */}
              <div className="space-y-2">
                <Label>Humidity (%)</Label>
                <Input
                  name="humidity_percent"
                  value={formData.humidity_percent}
                  onChange={handleInputChange}
                  disabled={weatherMode === "auto"}
                />
              </div>

              {/* Area */}
              <div className="space-y-2">
                <Label>Farm Area (hectares)</Label>
                <Input
                  name="area"
                  value={formData.area}
                  onChange={handleInputChange}
                />
              </div>

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-100 text-red-700 rounded">{error}</div>
              )}

              {/* Submit */}
              <Button className="w-full h-11" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin mr-2" /> Predicting...
                  </>
                ) : (
                  "Get Yield Prediction"
                )}
              </Button>
            </form>
          </Card>
        </div>

        {/* Result */}
        <div>
          {result && (
            <Card className="p-6 border-2 border-primary/20">
              <h3 className="text-xl font-bold mb-4">Prediction Result</h3>

              <div className="bg-white p-4 rounded border">
                <p className="text-sm text-gray-500">Estimated Yield</p>
                <p className="text-3xl font-bold text-primary">
                  {result.yield.toFixed(1)} <span className="text-lg">quintal/acre</span>
                </p>
              </div>

              <div className="bg-white p-4 rounded border mt-4">
                <p className="text-sm text-gray-500">Confidence</p>
                <p className="text-2xl font-bold">{result.confidence.toFixed(1)}%</p>
              </div>

              <div className="bg-white p-4 rounded border mt-4">
                <p className="text-sm text-gray-500 mb-1">Analysis</p>
                <p className="text-sm">{result.analysis}</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
