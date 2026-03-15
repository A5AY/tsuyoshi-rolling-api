const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());

// 檜町公園（東京）
const START_LAT = 35.6653;
const START_LON = 139.7300;

// 2009/4/23 00:00
const START_DATE = new Date("2009-04-23T00:00:00+09:00");

// 時速4.5km
const SPEED_KMH = 4.5;

// でんぐり返し1回の距離（m）
const ROLL_DISTANCE_M = 1.5;

// 方角 → 単位ベクトル
const DIRECTIONS = {
  east: { dx: 1, dy: 0 },
  west: { dx: -1, dy: 0 },
  north: { dx: 0, dy: 1 },
  south: { dx: 0, dy: -1 },
  northeast: { dx: 1, dy: 1 },
  southeast: { dx: 1, dy: -1 },
  northwest: { dx: -1, dy: 1 },
  southwest: { dx: -1, dy: -1 },
};

app.get("/location", (req, res) => {
  const dateParam = req.query.date;
  const direction = req.query.direction || "east";

  // 日付が指定されていればその日時、なければ現在時刻
  const targetDate = dateParam ? new Date(dateParam) : new Date();

  const diffHours = (targetDate - START_DATE) / (1000 * 60 * 60);
  const distanceKm = diffHours * SPEED_KMH;

  const vec = DIRECTIONS[direction] || DIRECTIONS.east;
  const length = Math.sqrt(vec.dx * vec.dx + vec.dy * vec.dy);
  const dx = vec.dx / length;
  const dy = vec.dy / length;

  const lat = START_LAT;
  const lon = START_LON;

  const dLat = (distanceKm * dy) / 111.32;
  const lonPerDegree = 111.32 * Math.cos((lat * Math.PI) / 180);
  const dLonRaw = (distanceKm * dx) / lonPerDegree;

  const rawLon = lon + dLonRaw;
  const newLon = ((rawLon + 180) % 360 + 360) % 360 - 180;

  const earthRounds = dLonRaw / 360;
  const totalRolls = (distanceKm * 1000) / ROLL_DISTANCE_M;

  res.json({
    message: `${dateParam || "現在"} の草彅剛は ${direction} に ${distanceKm.toFixed(2)} km 進んだ地点です`,
    lat: lat + dLat,
    lon: newLon,
    earthRounds,
    totalRolls,
    date: dateParam || null
  });
});

app.get("/reverse-location", (req, res) => {
  const lat2 = parseFloat(req.query.lat);
  const lon2 = parseFloat(req.query.lon);

  if (!lat2 || !lon2) {
    return res.status(400).json({ error: "lat と lon が必要です" });
  }

  const lat1 = START_LAT;
  const lon1 = START_LON;

  const R = 6371; // km
  const toRad = (x) => (x * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.asin(Math.sqrt(a));
  const distanceKm = R * c;

  const earthCircumference = 40075; // km
  const speed = SPEED_KMH;

  // 何周目まで到達しているか
  const totalRounds = Math.floor(distanceKm / earthCircumference);

  // 各周の通過日時を計算
  const passes = [];
  for (let i = 1; i <= totalRounds + 1; i++) {
    const dist = earthCircumference * i;
    const hours = dist / speed;
    const passedDate = new Date(START_DATE.getTime() + hours * 3600 * 1000);

    passes.push({
      round: i,
      passedDate,
    });
  }

  res.json({
    distanceKm,
    passes,
  });
});

app.listen(3001, () => {
  console.log("API running on http://localhost:3001");
});
