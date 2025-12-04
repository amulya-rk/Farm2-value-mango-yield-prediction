import { NextResponse } from "next/server"

// 1) Get coordinates using Open-Meteo Geocoding API
async function getCoords(district: string) {
  const geoURL = `https://geocoding-api.open-meteo.com/v1/search?name=${district}&country=IN&count=1`
  const res = await fetch(geoURL)
  if (!res.ok) return null

  const data = await res.json()
  if (!data.results || data.results.length === 0) return null

  return {
    lat: data.results[0].latitude,
    lon: data.results[0].longitude,
  }
}

// 2) Seasonal date ranges (Archive API needs dates)
const seasonRanges: Record<string, { start: string; end: string }> = {
  Summer: { start: "2023-03-01", end: "2023-05-31" },
  Monsoon: { start: "2023-06-01", end: "2023-09-30" },
  Winter: { start: "2023-12-01", end: "2024-02-28" },
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const district = searchParams.get("district")
  const season = searchParams.get("season") || "Monsoon"

  if (!district) {
    return NextResponse.json({ error: "Missing district parameter" }, { status: 400 })
  }

  // 1) Get coordinates
  const coords = await getCoords(district)
  if (!coords) {
    return NextResponse.json({ error: "Could not geocode district" }, { status: 404 })
  }

  // 2) Get season date range
  const range = seasonRanges[season]
  if (!range) {
    return NextResponse.json({ error: "Invalid season" }, { status: 400 })
  }

  // 3) Build Archive API URL
  const archiveURL =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&start_date=${range.start}&end_date=${range.end}` +
    `&daily=temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum` +
    `&timezone=Asia/Kolkata`

  const resArchive = await fetch(archiveURL)
  if (!resArchive.ok) {
    return NextResponse.json({ error: "Archive API failed" }, { status: resArchive.status })
  }

  const data = await resArchive.json()

  const temps = data?.daily?.temperature_2m_mean || []
  const hums = data?.daily?.relative_humidity_2m_mean || []
  const rains = data?.daily?.precipitation_sum || []

  const avgTemp =
    temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null

  const avgHumidity =
    hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : null

  const totalRain =
    rains.length ? rains.reduce((a, b) => a + b, 0) : null

  return NextResponse.json({
    district,
    lat: coords.lat,
    lon: coords.lon,
    season,
    temperature_C: avgTemp,
    humidity_percent: avgHumidity,
    rainfall_mm: totalRain,
  })
}
