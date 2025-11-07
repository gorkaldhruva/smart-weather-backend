import express from "express";
import axios from "axios";
import dotenv from "dotenv";
import cors from "cors";
import fs from "fs";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const API_KEY = process.env.WEATHER_API_KEY;
const USERS_FILE = "./users.json";

// Root route
app.get("/", (req, res) => {
  res.send("✅ Weather backend is running!");
});

// Weather route
app.get("/api/weather", async (req, res) => {
  const { city } = req.query;
  if (!city) return res.status(400).json({ error: "City name required" });

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;
    const response = await axios.get(url);

    res.json({
      city: response.data.name,
      temperature: response.data.main.temp,
      condition: response.data.weather[0].main,
      description: response.data.weather[0].description
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch weather data" });
  }
});

// ✅ Weather alert route
app.get("/api/alert", async (req, res) => {
  const { city } = req.query;
  if (!city) return res.status(400).json({ error: "City name required" });

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;
    const response = await axios.get(url);
    const { main, weather } = response.data;

    const condition = weather[0].main;
    const temp = main.temp;
    let alert = null;

    if (condition === "Thunderstorm") {
      alert = `⚡ Thunderstorm Alert in ${city}! Stay indoors.`;
    } else if (condition === "Rain" || condition === "Drizzle") {
      alert = `🌧️ Rain Alert in ${city}! Carry an umbrella.`;
    } else if (temp > 35) {
      alert = `🔥 Heat Alert in ${city}! Stay hydrated.`;
    } else if (temp < 10) {
      alert = `🥶 Cold Alert in ${city}! Wear warm clothes.`;
    } else {
      alert = `✅ Weather is normal in ${city}.`;
    }

    res.json({
      city,
      temperature: temp,
      condition,
      alert
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch alert data" });
  }
});

// ✅ User Preferences Routes
app.get("/api/users", (req, res) => {
  const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
  res.json(data);
});

app.post("/api/users", (req, res) => {
  const { name, city, tempLimit } = req.body;
  if (!name || !city)
    return res.status(400).json({ error: "Name and city are required" });

  const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
  const existingUser = data.find((u) => u.name === name);

  if (existingUser) {
    existingUser.city = city;
    existingUser.tempLimit = tempLimit || existingUser.tempLimit;
  } else {
    data.push({ name, city, tempLimit });
  }

  fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2));
  res.json({ message: "✅ User preference saved successfully!" });
});

app.delete("/api/users/:name", (req, res) => {
  const name = req.params.name;
  const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
  const updated = data.filter((u) => u.name !== name);

  fs.writeFileSync(USERS_FILE, JSON.stringify(updated, null, 2));
  res.json({ message: `🗑️ ${name} removed successfully.` });
});

// ✅ Automatic Weather Alert System
async function checkWeatherAlerts() {
  try {
    const data = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));

    for (const user of data) {
      const { name, city, tempLimit } = user;
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;
      const response = await axios.get(url);

      const temp = response.data.main.temp;
      const condition = response.data.weather[0].main;

      let alert = null;

      if (condition === "Thunderstorm") {
        alert = `⚡ Thunderstorm Alert for ${name} in ${city}! Stay indoors.`;
      } else if (condition === "Rain" || condition === "Drizzle") {
        alert = `🌧️ Rain Alert for ${name} in ${city}! Carry an umbrella.`;
      } else if (tempLimit && temp > tempLimit) {
        alert = `🔥 Temperature Alert for ${name}: ${temp}°C exceeds limit (${tempLimit}°C)!`;
      } else if (temp < 10) {
        alert = `🥶 Cold Alert for ${name} in ${city}! Bundle up.`;
      } else {
        alert = `✅ ${name}, weather in ${city} is normal.`;
      }

      console.log(alert);
    }
  } catch (err) {
    console.error("Error checking weather alerts:", err);
  }
}

// Run check every 5 minutes
setInterval(checkWeatherAlerts, 5 * 60 * 1000);

// Run once at startup
checkWeatherAlerts();

// ✅ Keep this at the very end
app.listen(PORT, () => console.log(`🌦️ Server running on port ${PORT}`));
