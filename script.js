let currentLocation = {
  latitude: 24.8607,
  longitude: 67.0011,
  name: "Karachi",
  country: "Pakistan",
};

async function searchCity() {
  const input = document.getElementById("cityInput");
  const city = input.value.trim();
  if (!city) return;
  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        city
      )}&count=1`
    );
    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      alert("City not found");
      return;
    }
    const { latitude, longitude, name, country } = data.results[0];
    document.getElementById("city").textContent = `${name}, ${country}`;
    updateDate();
    input.value = "";
    currentLocation = { latitude, longitude };
    updateWeather();
  } catch (err) {
    console.error("City search failed:", err);
  }
}

async function useMyLocation() {
  if (!navigator.geolocation) {
    alert("Geolocation not supported");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      currentLocation = {
        latitude,
        longitude,
        name: "Current Location",
        country: "",
      };
      document.getElementById("city").textContent = "My Location";
      updateDate();
      updateWeather();
    },
    () => alert("Location permission denied")
  );
}

function openSettings() {
  const dropdown = document.getElementById("settingsDropdown");
  dropdown.classList.toggle("hidden");
  const storedCity = localStorage.getItem("defaultCity");
  if (storedCity) {
    document.getElementById("defaultCityInput").value = storedCity;
  }
}

async function saveDefaultCity() {
  const city = document.getElementById("defaultCityInput").value.trim();
  if (!city) return;
  localStorage.setItem("defaultCity", city);
  document.getElementById("settingsDropdown").classList.add("hidden");
  document.getElementById("cityInput").value = city;
  await searchCity();
}

function updateDate() {
  const now = new Date();
  document.getElementById("date").textContent = now.toLocaleDateString(
    "en-US",
    {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );
}

async function updateWeather() {
  const { latitude, longitude } = currentLocation;

  const btn = document.getElementById("refreshBtn");
  if (btn) {
    btn.innerHTML =
      '<span class="animate-spin inline-block">↻</span> Refreshing...';
    btn.disabled = true;
  }
  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&timezone=auto&current_weather=true&daily=temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset,weathercode&hourly=relativehumidity_2m,windspeed_10m,pressure_msl,visibility`
    );
    const data = await response.json();

    updateWeatherIcon(data.current_weather.weathercode);
    updateDate();
    /* CURRENT WEATHER */
    document.getElementById("currentTemp").textContent =
      Math.round(data.current_weather.temperature) + "°";
    document.getElementById("currentCondition").textContent = weatherCodeToText(
      data.current_weather.weathercode
    );

    const now = new Date();
    const currentHour = now.toISOString().slice(0, 13); 
    const hourIndex = data.hourly.time.findIndex((time) =>
      time.startsWith(currentHour)
    );

    const safeIndex = hourIndex !== -1 ? hourIndex : 0;
    const visibilityArray = data.hourly.visibility;
    if (hourIndex !== -1) {
      document.getElementById(
        "humidity"
      ).textContent = `Humidity: ${data.hourly.relativehumidity_2m[safeIndex]}%`;
      document.getElementById("wind").textContent = `Wind: ${Math.round(
        data.hourly.windspeed_10m[safeIndex]
      )} km/h`;
      if (visibilityArray && visibilityArray[safeIndex] != null) {
        document.getElementById(
          "visibility"
        ).textContent = `Visibility: ${Math.round(visibilityArray[safeIndex] / 1000)} km`;
      } else {
        document.getElementById("visibility").textContent = "Visibility: N/A";
      }
      document.getElementById("pressure").textContent = Math.round(
        data.hourly.pressure_msl[hourIndex]
      );
    }

    document.getElementById("uv").textContent = data.daily.uv_index_max[0];
    document.getElementById("uvDesc").textContent =
      data.daily.uv_index_max[0] >= 7 ? "High" : "Moderate";
    document.getElementById("sunrise").textContent =
      data.daily.sunrise[0].split("T")[1];
    document.getElementById("sunset").textContent =
      data.daily.sunset[0].split("T")[1];


    const forecastGrid = document.getElementById("forecastGrid");
    forecastGrid.innerHTML = "";
    for (let i = 0; i < data.daily.time.length; i++) {
      const date = new Date(data.daily.time[i] + "T12:00");
      const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
      const iconClass = getForecastIconClass(data.daily.weathercode[i]);
    
      const card = document.createElement("div");
      card.className =
        "text-center hover:bg-white hover:bg-opacity-10 p-4 rounded-xl transition cursor-pointer";
      card.innerHTML = `
        <p class="text-white text-sm mb-2">${dayName}</p>
        <i class="fa-solid ${iconClass} text-3xl text-white"></i>
        <p class="text-white font-semibold mt-2">${Math.round(
          data.daily.temperature_2m_max[i]
        )}°</p>
        <p class="text-white text-opacity-60 text-sm">${Math.round(
          data.daily.temperature_2m_min[i]
        )}°</p>
      `;
      forecastGrid.appendChild(card);
    }
  } catch (err) {
    console.error("Weather fetch failed:", err);
  } finally {
    if (btn) {
      btn.innerHTML = "Refresh";
      btn.disabled = false;
    }
  }
}

function weatherCodeToText(code) {
  const map = {
    0: "Sunny",
    1: "Mainly Clear",
    2: "Partly Cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Fog",
    51: "Drizzle",
    61: "Rain",
    71: "Snow",
    95: "Thunderstorm",
  };
  return map[code] || "Cloudy";
}

function getForecastIconClass(code) {
  if (code === 0) return "fa-sun";               // Sunny
  else if (code === 1 || code === 2) return "fa-cloud-sun"; // Mainly clear /  cloudy
  else if (code === 3) return "fa-cloud";        // Overcast
  else if (code >= 51 && code <= 67) return "fa-cloud-rain"; // Rain / drizzle
  else if (code >= 71) return "fa-snowflake";   // Snow
  else if (code === 95) return "fa-bolt";        // Thunderstorm
  else return "fa-cloud";                        
}


function updateWeatherIcon(code) {
  const icon = document.getElementById("weatherIcon");

  if (code === 0) {
    icon.className = "fa-solid fa-sun text-[8rem]";
  } else if (code <= 2) {
    icon.className = "fa-solid fa-cloud-sun text-[8rem]";
  } else if (code <= 3) {
    icon.className = "fa-solid fa-cloud text-[8rem]";
  } else if (code >= 61 && code <= 67) {
    icon.className = "fa-solid fa-cloud-rain text-[8rem]";
  } else if (code >= 71) {
    icon.className = "fa-solid fa-snowflake text-[8rem]";
  } else {
    icon.className = "fa-solid fa-cloud text-[8rem]";
  }
}

/* DEFAULT LOAD */
const savedCity = localStorage.getItem("defaultCity");

if (savedCity) {
  document.getElementById("cityInput").value = savedCity;
  searchCity();
} else {
  updateWeather();
}
