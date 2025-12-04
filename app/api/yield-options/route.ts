import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET() {
  try {
    const csvPath = path.join(process.cwd(), "farm2.csv")
    const csvData = fs.readFileSync(csvPath, "utf8")
    const lines = csvData.split("\n").filter((line) => line.trim())
    const headers = lines[0].split(",")
    const rows = lines.slice(1).map((line) => line.split(","))

    const districts = new Set<string>()
    const seasons = new Set<string>()
    const varieties = new Set<string>()
    const soil_types = new Set<string>()
    const rainfalls: number[] = []
    const temps: number[] = []
    const humidities: number[] = []

    for (const row of rows) {
      if (row.length >= 7) {
        districts.add(row[0].trim())
        seasons.add(row[2].trim())
        varieties.add(row[3].trim())
        soil_types.add(row[4].trim())
        const rainfall = parseFloat(row[5])
        const temp = parseFloat(row[6])
        const humidity = parseFloat(row[7])
        if (!isNaN(rainfall)) rainfalls.push(rainfall)
        if (!isNaN(temp)) temps.push(temp)
        if (!isNaN(humidity)) humidities.push(humidity)
      }
    }

    const avgRainfall = rainfalls.length ? rainfalls.reduce((a, b) => a + b, 0) / rainfalls.length : 800
    const avgTemp = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : 28
    const avgHumidity = humidities.length ? humidities.reduce((a, b) => a + b, 0) / humidities.length : 70

    return NextResponse.json({
      districts: Array.from(districts).sort(),
      seasons: Array.from(seasons).sort(),
      varieties: Array.from(varieties).sort(),
      soil_types: Array.from(soil_types).sort(),
      fallback_rainfall: Math.round(avgRainfall * 100) / 100,
      fallback_temp: Math.round(avgTemp * 100) / 100,
      fallback_humidity: Math.round(avgHumidity * 100) / 100,
    })
  } catch (error) {
    console.error("Error reading CSV:", error)
    return NextResponse.json({ error: "Failed to load options" }, { status: 500 })
  }
}
