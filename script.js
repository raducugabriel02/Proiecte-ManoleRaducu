
const DAYS = ['Dum', 'Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm'];

let activeIndex = -1;
let currentSuggestions = [];
let debounceTimer = null;


function cleanCityName(name) {
  return name
    .replace(/\s+county$/i, '')
    .replace(/\s+municipality$/i, '')
    .replace(/\s+district$/i, '')
    .replace(/\s+province$/i, '')
    .replace(/\s+region$/i, '')
    .replace(/^municipality of\s+/i, '')
    .replace(/^city of\s+/i, '')
    .trim();
}

function getWeatherEmoji(code) {
  if (code >= 200 && code < 300) return '⛈️';
  if (code >= 300 && code < 400) return '🌦️';
  if (code >= 500 && code < 600) return '🌧️';
  if (code >= 600 && code < 700) return '❄️';
  if (code >= 700 && code < 800) return '🌫️';
  if (code === 800)               return '☀️';
  if (code === 801)               return '🌤️';
  if (code <= 804)                return '☁️';
  return '🌡️';
}

function show(id) {
  document.getElementById(id).classList.remove('hidden');
}

function hide(id) {
  document.getElementById(id).classList.add('hidden');
}

function showError(msg) {
  const box = document.getElementById('errorBox');
  box.textContent = '✕ ' + msg;
  box.classList.remove('hidden');
  box.style.animation = 'none';
  box.offsetHeight;
  box.style.animation = '';
}

function hideSuggestions() {
  hide('suggestionsBox');
  activeIndex = -1;
  currentSuggestions = [];
}


async function fetchSuggestions(query) {
  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  const box = document.getElementById('suggestionsBox');

  box.innerHTML = `
    <div class="suggestion-loading">
      <div class="dot-loader">
        <span></span><span></span><span></span>
      </div>
      se caută...
    </div>
  `;
  show('suggestionsBox');

  try {
    const res = await fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`
    );

    if (!res.ok) throw new Error('Eroare API');

    const data = await res.json();
    currentSuggestions = data;

    if (data.length === 0) {
      box.innerHTML = `<div class="suggestion-loading">niciun oraș găsit</div>`;
      return;
    }

    box.innerHTML = data.map((city, i) => {
      const statePart = city.state ? `<span class="suggestion-state">${city.state},</span>` : '';
      return `
        <div class="suggestion-item" data-index="${i}">
          <span class="suggestion-city">${cleanCityName(city.name)}</span>
          <span class="suggestion-meta">
            ${statePart}
            <span class="suggestion-country">${city.country}</span>
          </span>
        </div>
      `;
    }).join('');

    box.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.index);
        selectSuggestion(idx);
      });
    });

  } catch (err) {
    hideSuggestions();
  }
}

function selectSuggestion(idx) {
  const city = currentSuggestions[idx];
  if (!city) return;

  document.getElementById('cityInput').value = city.name;
  hideSuggestions();

  fetchWeatherByCoords(city.lat, city.lon, city.name, city.country);
}

function updateActiveItem() {
  const items = document.querySelectorAll('.suggestion-item');
  items.forEach((item, i) => {
    item.classList.toggle('active', i === activeIndex);
  });
}


const cityInput = document.getElementById('cityInput');

cityInput.addEventListener('input', (e) => {
  const val = e.target.value.trim();
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => fetchSuggestions(val), 350);
});

cityInput.addEventListener('keydown', (e) => {
  const items = document.querySelectorAll('.suggestion-item');

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = Math.min(activeIndex + 1, items.length - 1);
    updateActiveItem();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = Math.max(activeIndex - 1, -1);
    updateActiveItem();
  } else if (e.key === 'Enter') {
    if (activeIndex >= 0 && currentSuggestions.length > 0) {
      selectSuggestion(activeIndex);
    } else {
      hideSuggestions();
      fetchWeather();
    }
  } else if (e.key === 'Escape') {
    hideSuggestions();
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-wrapper')) {
    hideSuggestions();
  }
});

document.getElementById('searchBtn').addEventListener('click', () => {
  hideSuggestions();
  fetchWeather();
});


async function fetchWeatherByCoords(lat, lon, cityName, country) {
  hide('errorBox');
  hide('weatherSection');
  hide('emptyState');
  show('loadingBox');

  try {
    const weatherRes = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=ro`
    );

    if (!weatherRes.ok) throw new Error('Nu s-au putut încărca datele');

    const w = await weatherRes.json();
    displayWeather(w);

    const forecastRes = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=ro&cnt=40`
    );

    if (forecastRes.ok) {
      const fd = await forecastRes.json();
      displayForecast(fd);
    }

    hide('loadingBox');
    show('weatherSection');

  } catch (err) {
    hide('loadingBox');
    show('emptyState');
    showError(err.message);
  }
}


async function fetchWeather() {
  const city = cityInput.value.trim();
  if (!city) return;

  hide('errorBox');
  hide('weatherSection');
  hide('emptyState');
  show('loadingBox');

  try {
    const weatherRes = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=ro`
    );

    if (!weatherRes.ok) {
      const err = await weatherRes.json();
      throw new Error(err.message || 'Oraș negăsit');
    }

    const w = await weatherRes.json();
    displayWeather(w);

    const forecastRes = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=ro&cnt=40`
    );

    if (forecastRes.ok) {
      const fd = await forecastRes.json();
      displayForecast(fd);
    }

    hide('loadingBox');
    show('weatherSection');

  } catch (err) {
    hide('loadingBox');
    show('emptyState');
    showError(err.message);
  }
}


function displayWeather(w) {
  document.getElementById('cityName').textContent = cleanCityName(w.name);
  document.getElementById('countryLabel').textContent = w.sys.country;
  document.getElementById('tempValue').textContent = Math.round(w.main.temp);
  document.getElementById('weatherEmoji').textContent = getWeatherEmoji(w.weather[0].id);
  document.getElementById('weatherDesc').textContent = w.weather[0].description;
  document.getElementById('humidity').textContent = w.main.humidity + '%';
  document.getElementById('wind').textContent = Math.round(w.wind.speed * 3.6) + ' km/h';
  document.getElementById('feelsLike').textContent = Math.round(w.main.feels_like) + '°';
  document.getElementById('visibility').textContent = (w.visibility / 1000).toFixed(1) + ' km';
}

function displayForecast(fd) {
  const byDay = {};
  fd.list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const key = date.toDateString();
    if (!byDay[key]) byDay[key] = { temps: [], codes: [], date };
    byDay[key].temps.push(item.main.temp);
    byDay[key].codes.push(item.weather[0].id);
  });

  document.getElementById('forecastRow').innerHTML = Object.values(byDay)
    .slice(0, 5)
    .map((day, i) => {
      const max = Math.round(Math.max(...day.temps));
      const min = Math.round(Math.min(...day.temps));
      const code = day.codes[Math.floor(day.codes.length / 2)];
      const dayName = i === 0 ? 'Azi' : DAYS[day.date.getDay()];
      return `
        <div class="forecast-card">
          <div class="forecast-day">${dayName}</div>
          <div class="forecast-icon">${getWeatherEmoji(code)}</div>
          <div class="forecast-max">${max}°</div>
          <div class="forecast-min">${min}°</div>
        </div>
      `;
    })
    .join('');
}