const weatherCodeMap = {
  0: "晴朗",
  1: "多云",
  2: "多云",
  3: "阴",
  45: "有雾",
  48: "霜雾",
  51: "小雨",
  53: "中雨",
  55: "大雨",
  56: "冻雨",
  57: "冻雨",
  61: "小雨",
  63: "中雨",
  65: "大雨",
  71: "小雪",
  73: "中雪",
  75: "大雪",
  80: "阵雨",
  81: "阵雨",
  82: "暴雨",
  95: "雷暴",
  96: "雷暴",
  99: "强雷暴",
};

const elements = {
  status: document.getElementById("status"),
  location: document.getElementById("locationText"),
  weather: document.getElementById("weatherText"),
  feels: document.getElementById("feelsText"),
  canvas: document.getElementById("shareCanvas"),
  imagePreview: document.getElementById("imagePreview"),
  shareImage: document.getElementById("shareImage"),
  cityInput: document.getElementById("cityInput"),
  locateBtn: document.getElementById("locateBtn"),
  generateBtn: document.getElementById("generateBtn"),
  downloadBtn: document.getElementById("downloadBtn"),
};

let lastWeather = null;

function setStatus(text) {
  elements.status.textContent = text;
}

async function reverseGeocode(lat, lon) {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({ format: "jsonv2", lat, lon }).toString();
    const res = await fetch(url.toString(), {
      headers: {
        "Accept-Language": "zh-CN",
      },
    });
    const json = await res.json();
    return json.address?.city || json.address?.town || json.address?.village || json.address?.state || "未知地点";
  } catch (error) {
    console.error("reverseGeocode error", error);
    return "未知地点";
  }
}

async function fetchCoordsByCity(city) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({ name: city, count: 1, language: "zh" }).toString();
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("未找到该城市的地理位置");
  const data = await res.json();
  if (!data.results || !data.results.length) throw new Error("未找到该城市的地理位置");
  const [first] = data.results;
  return {
    lat: first.latitude,
    lon: first.longitude,
    label: `${first.name}${first.admin1 ? ` · ${first.admin1}` : ""}`,
  };
}

async function fetchWeather(lat, lon) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current_weather: true,
    daily: "temperature_2m_max,temperature_2m_min",
    timezone: "auto",
  }).toString();
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("无法获取天气数据");
  return res.json();
}

function drawShareImage(data) {
  const ctx = elements.canvas.getContext("2d");
  const { width, height } = elements.canvas;
  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#111827");
  gradient.addColorStop(1, "#0b1224");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const accent = ctx.createLinearGradient(0, 0, width, 0);
  accent.addColorStop(0, "#7c3aed");
  accent.addColorStop(1, "#38bdf8");
  ctx.fillStyle = accent;
  ctx.fillRect(40, 40, width - 80, 2);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "32px 'SF Pro Display', 'Inter', sans-serif";
  ctx.fillText("早上好，优雅甲方。", 48, 96);

  ctx.font = "24px 'SF Pro Display', 'Inter', sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`今天的天气灵感：${data.description}`, 48, 138);

  ctx.font = "bold 68px 'Inter', sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText(`${data.temperature}°C`, 48, 230);

  ctx.font = "24px 'Inter', sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`体感 ${data.apparent}°C · ${data.label}`, 48, 270);

  ctx.fillStyle = "rgba(59, 130, 246, 0.25)";
  ctx.beginPath();
  ctx.arc(width - 200, height - 160, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#a5b4fc";
  ctx.font = "20px 'Inter', sans-serif";
  ctx.fillText(new Date().toLocaleString("zh-CN", { month: "long", day: "numeric", weekday: "long" }), width - 360, height - 90);
  ctx.fillText("优雅甲方灵感场 · 早安分享", width - 360, height - 55);

  const url = elements.canvas.toDataURL("image/png");
  elements.shareImage.src = url;
  elements.imagePreview.hidden = false;
}

async function updateByCoords(lat, lon, labelOverride) {
  try {
    setStatus("正在获取天气…");
    const [place, weather] = await Promise.all([
      labelOverride || reverseGeocode(lat, lon),
      fetchWeather(lat, lon),
    ]);

    const description = weatherCodeMap[weather.current_weather.weathercode] || "晴朗";
    const temperature = Math.round(weather.current_weather.temperature);
    const apparent = Math.round(weather.daily.apparent_temperature_max?.[0] ?? weather.current_weather.temperature);

    const data = {
      label: typeof place === "string" ? place : labelOverride,
      description,
      temperature,
      apparent,
    };

    lastWeather = { ...data, lat, lon };
    elements.location.textContent = data.label;
    elements.weather.textContent = `${temperature}°C · ${description}`;
    elements.feels.textContent = `体感 ${apparent}°C`;
    setStatus("准备好生成海报");
    drawShareImage(data);
  } catch (error) {
    console.error(error);
    setStatus(error.message || "获取信息失败");
  }
}

async function locate() {
  setStatus("正在请求定位权限…");
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("浏览器不支持定位"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  });
}

async function handleGenerate() {
  const city = elements.cityInput.value.trim();
  if (city) {
    try {
      setStatus("正在根据城市查找…");
      const result = await fetchCoordsByCity(city);
      updateByCoords(result.lat, result.lon, result.label);
    } catch (error) {
      setStatus(error.message || "无法根据城市获取天气");
    }
    return;
  }

  try {
    const { lat, lon } = await locate();
    updateByCoords(lat, lon);
  } catch (error) {
    setStatus(error.message || "定位失败，可尝试手动输入城市");
  }
}

function downloadImage() {
  if (!elements.shareImage.src) {
    setStatus("请先生成分享图");
    return;
  }
  const link = document.createElement("a");
  link.download = "早安天气分享.png";
  link.href = elements.shareImage.src;
  link.click();
}

elements.locateBtn.addEventListener("click", handleGenerate);
elements.generateBtn.addEventListener("click", handleGenerate);
elements.downloadBtn.addEventListener("click", downloadImage);

document.addEventListener("DOMContentLoaded", () => {
  drawShareImage({
    label: "正在定位…",
    description: "等待天气数据",
    temperature: "--",
    apparent: "--",
  });
  handleGenerate();
});
