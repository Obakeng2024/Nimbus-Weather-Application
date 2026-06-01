let unit = 'metric';
let currentCity = 'London';
let currentCoords = { lat: 51.5074, lon: -0.1278 };

const WX = {
  0: { d: 'Clear sky', e: '☀️' },
  1: { d: 'Mainly clear', e: '🌤' },
  2: { d: 'Partly cloudy', e: '⛅' },
  3: { d: 'Overcast', e: '☁️' },
  45: { d: 'Foggy', e: '🌫' },
  48: { d: 'Icy fog', e: '🌫' },
  51: { d: 'Light drizzle', e: '🌦' },
  53: { d: 'Drizzle', e: '🌧' },
  55: { d: 'Heavy drizzle', e: '🌧' },
  61: { d: 'Light rain', e: '🌧' },
  63: { d: 'Rain', e: '🌧' },
  65: { d: 'Heavy rain', e: '⛈' },
  71: { d: 'Light snow', e: '🌨' },
  73: { d: 'Snow', e: '❄️' },
  75: { d: 'Heavy snow', e: '❄️' },
  77: { d: 'Snow grains', e: '🌨' },
  80: { d: 'Rain showers', e: '🌦' },
  81: { d: 'Showers', e: '🌦' },
  82: { d: 'Violent showers', e: '⛈' },
  85: { d: 'Snow showers', e: '🌨' },
  95: { d: 'Thunderstorm', e: '⛈' },
  96: { d: 'Thunder + hail', e: '⛈' },
  99: { d: 'Severe thunder', e: '⛈' }
};

const geocache = {};

function showStatus(type, msg) {
  const bar = document.getElementById('statusBar');
  bar.className = 'status-bar ' + type;
  document.getElementById('statusMsg').textContent = msg;
}

function hideStatus() {
  document.getElementById('statusBar').className = 'status-bar';
}

async function geocode(city) {
  const key = city.toLowerCase().trim();
  if (geocache[key]) return geocache[key];
  
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
    const data = await response.json();
    
    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      const geo = {
        lat: result.latitude,
        lon: result.longitude,
        name: result.name,
        country: result.country || '',
        admin: result.admin1 || ''
      };
      geocache[key] = geo;
      return geo;
    }
    return null;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

function cvtTemp(c) {
  if (unit === 'imperial') return Math.round(c * 9/5 + 32);
  return Math.round(c);
}

function cvtWind(kmh) {
  if (unit === 'imperial') return (kmh * 0.621371).toFixed(1);
  return kmh.toFixed(1);
}

function tempUnit() {
  return unit === 'imperial' ? '°F' : '°C';
}

function windUnit() {
  return unit === 'imperial' ? 'mph' : 'km/h';
}

async function fetchWeather(city) {
  showStatus('loading', `Looking up ${city}…`);
  
  try {
    const geo = await geocode(city);
    if (!geo) throw new Error('City not found');
    
    currentCoords = { lat: geo.lat, lon: geo.lon };
    
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}` +
      `&current_weather=true` +
      `&hourly=relativehumidity_2m,apparent_temperature,pressure_msl,uv_index,visibility` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (!data.current_weather) throw new Error('No data received');
    
    const current = data.current_weather;
    const hourly = data.hourly;
    const idx = 0;
    
    const rawTemp = current.temperature;
    const rawFeels = hourly?.apparent_temperature?.[idx] ?? rawTemp;
    const rawWind = current.windspeed;
    const humidity = hourly?.relativehumidity_2m?.[idx] ?? '—';
    const pressure = hourly?.pressure_msl?.[idx] ?? 1013;
    const uv = hourly?.uv_index?.[idx] ?? '—';
    const visibility = hourly?.visibility?.[idx] != null ? Math.round(hourly.visibility[idx] / 1000) : '—';
    
    const temp = cvtTemp(rawTemp);
    const feels = cvtTemp(rawFeels);
    const wind = cvtWind(rawWind);
    const tu = tempUnit();
    const wu = windUnit();
    
    const weather = WX[current.weathercode] || { d: 'Unknown', e: '🌡' };
    
    const regionDisplay = [geo.admin, geo.country].filter(Boolean).join(', ') || geo.name || city;
    
    document.getElementById('regionLabel').textContent = regionDisplay;
    document.getElementById('cityName').textContent = geo.name || city.split(',')[0];
    document.getElementById('condition').textContent = weather.d;
    document.getElementById('weatherGlyph').textContent = weather.e;
    document.getElementById('temperature').innerHTML = `${temp}<sup>${tu}</sup>`;
    document.getElementById('feelsLike').textContent = `Feels like ${feels}${tu}`;
    document.getElementById('humidity').textContent = humidity !== '—' ? `${humidity}%` : '—';
    document.getElementById('windSpeed').textContent = `${wind} ${wu}`;
    
    document.getElementById('statFeels').textContent = `${feels}${tu}`;
    document.getElementById('statHumidity').textContent = humidity !== '—' ? `${humidity}%` : '—';
    document.getElementById('statWind').textContent = `${wind} ${wu}`;
    document.getElementById('statPressure').textContent = `${Math.round(pressure)} hPa`;
    document.getElementById('statUV').textContent = uv !== '—' ? uv.toFixed(1) : '—';
    document.getElementById('statVis').textContent = visibility !== '—' ? `${visibility} km` : '—';
    
    if (data.daily) renderForecast(data.daily);
    
    hideStatus();
  } catch (error) {
    console.error('Weather fetch error:', error);
    showStatus('error', `Could not find "${city}". Try another city name.`);
  }
}

function renderForecast(daily) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const tu = tempUnit();
  const container = document.getElementById('forecastRow');
  
  container.innerHTML = daily.time.slice(0, 5).map((date, i) => {
    const dateObj = new Date(date + 'T12:00:00');
    const dayName = days[dateObj.getDay()];
    const high = cvtTemp(daily.temperature_2m_max[i]);
    const low = cvtTemp(daily.temperature_2m_min[i]);
    const weather = WX[daily.weathercode[i]] || { d: '', e: '🌡' };
    const isToday = i === 0;
    
    return `
      <div class="forecast-card${isToday ? ' today' : ''}">
        ${isToday ? '<div class="today-badge">Today</div>' : ''}
        <div class="fc-day">${isToday ? '—' : dayName}</div>
        <div class="fc-glyph">${weather.e}</div>
        <div class="fc-high">${high}${tu}</div>
        <div class="fc-low">↓ ${low}${tu}</div>
      </div>
    `;
  }).join('');
}

function doSearch() {
  const input = document.getElementById('cityInput');
  const city = input.value.trim();
  if (city) {
    currentCity = city;
    fetchWeather(city);
    input.value = '';
  }
}

function updateDateTime() {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('dateTime').textContent = `${dateStr}  ${timeStr}`;
}

document.getElementById('searchBtn').addEventListener('click', doSearch);
document.getElementById('cityInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') doSearch();
});

document.querySelectorAll('.unit-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.unit-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    unit = btn.dataset.unit;
    fetchWeather(currentCity);
  });
});

updateDateTime();
setInterval(updateDateTime, 1000);
fetchWeather('London');