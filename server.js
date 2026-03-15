const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());

// 檜町公園（東京）
const START_LAT = 35.6653;
const START_LON = 139.73;

//読み替え　ゆくゆくはMysQLなどで管理する想定
const DIRECTION_JA = {
  north: "北",
  south: "南",
  east: "東",
  west: "西",
  northeast: "北東",
  southeast: "南東",
  northwest: "北西",
  southwest: "南西",
};

// 2009/4/23 00:00
const START_DATE = new Date("2009-04-23T00:00:00+09:00");

// 時速4.5km
const SPEED_KMH = 4.5;

// でんぐり返し1回の距離（m）
const ROLL_DISTANCE_M = 1.5;

// 地球半径（km）
const EARTH_RADIUS_KM = 6371;

// 方角 → 方位角（度）
// 北を0°, 東を90°として扱う
const DIRECTION_BEARINGS = {
  north: 0,
  northeast: 45,
  east: 90,
  southeast: 135,
  south: 180,
  southwest: 225,
  west: 270,
  northwest: 315,
};

// 経度を -180〜180 に正規化
function normalizeLongitude(lon) {
  return ((lon + 180) % 360 + 360) % 360 - 180;
}

// /location: 指定日時・方角での現在位置
app.get("/location", (req, res) => {
  const dateParam = req.query.date;
  const direction = req.query.direction || "east";

  // 日付が指定されていればその日時、なければ現在時刻
  const targetDate = dateParam ? new Date(dateParam) : new Date();

  const diffHours = (targetDate - START_DATE) / (1000 * 60 * 60);
  const distanceKm = diffHours * SPEED_KMH;

  // 方角 → 方位角（bearing）
  const bearingDeg = DIRECTION_BEARINGS[direction] ?? DIRECTION_BEARINGS.east;
  const bearingRad = (bearingDeg * Math.PI) / 180;

  // 出発点（ラジアン）
  const lat1 = (START_LAT * Math.PI) / 180;
  const lon1 = (START_LON * Math.PI) / 180;

  // 球面三角法による移動
  const dByR = distanceKm / EARTH_RADIUS_KM;

  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinDByR = Math.sin(dByR);
  const cosDByR = Math.cos(dByR);
  const cosBearing = Math.cos(bearingRad);
  const sinBearing = Math.sin(bearingRad);

  const lat2 = Math.asin(
    sinLat1 * cosDByR + cosLat1 * sinDByR * cosBearing
  );

  const lon2 =
    lon1 +
    Math.atan2(
      sinBearing * sinDByR * cosLat1,
      cosDByR - sinLat1 * Math.sin(lat2)
    );

  const newLatDeg = (lat2 * 180) / Math.PI;
  const newLonDeg = normalizeLongitude((lon2 * 180) / Math.PI);

  const earthCircumference = 40075; // km
  const earthRounds = distanceKm / earthCircumference;
  const totalRolls = (distanceKm * 1000) / ROLL_DISTANCE_M;

  const directionJa = DIRECTION_JA[direction] ?? direction;

  res.json({
    message: `${dateParam || "現在"} の草彅剛は ${directionJa} に ${distanceKm.toFixed(
      2
    )} km 進んだ地点です`,
    lat: newLatDeg,
    lon: newLonDeg,
    earthRounds,
    totalRolls,
    date: dateParam || null,
  });
});

// /reverse-location: 任意の地点を何周目で通過したか
app.get("/reverse-location", (req, res) => {
  const lat2 = parseFloat(req.query.lat);
  const lon2 = parseFloat(req.query.lon);

  if (!lat2 || !lon2) {
    return res.status(400).json({ error: "lat と lon が必要です" });
  }

  const lat1 = START_LAT;
  const lon1 = START_LON;

  const R = EARTH_RADIUS_KM;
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

  const totalRounds = Math.floor(distanceKm / earthCircumference);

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
