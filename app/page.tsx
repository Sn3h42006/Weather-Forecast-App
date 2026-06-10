'use client';

import { useState, useEffect } from 'react';
import { Cloud, CloudRain, Sun, Wind, Droplets, Eye, Gauge, MapPin, Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface WeatherData {
  location: string;
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  visibility: number;
  pressure: number;
  feelsLike: number;
  forecast: Array<{
    day: string;
    high: number;
    low: number;
    condition: string;
    icon: string;
  }>;
}

export default function WeatherForecast() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ name: string; country: string; lat: number; lon: number }>>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [selectedLocationName, setSelectedLocationName] = useState('');

  const searchCity = async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?city=${query}&format=json&limit=5`
      );
      const data = await response.json();
      
      const results = data.map((result: any) => ({
        name: result.name,
        country: result.address?.country || '',
        lat: parseFloat(result.lat),
        lon: parseFloat(result.lon),
      }));
      
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching cities:', error);
    }
  };

  const selectLocation = (lat: number, lon: number, name: string, country: string) => {
    setLocation({ latitude: lat, longitude: lon });
    setSelectedLocationName(`${name}, ${country}`);
    setSearchInput('');
    setShowSearchResults(false);
  };

  const handleAutoDetect = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setSelectedLocationName('');
          setSearchInput('');
          setShowSearchResults(false);
        },
        () => {
          console.error('Failed to get location');
          setLoading(false);
        }
      );
    }
  };

  useEffect(() => {
    // Get user's location on initial load
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        () => {
          // Default location if geolocation fails
          setLocation({ latitude: 40.7128, longitude: -74.006 });
        }
      );
    }
  }, []);

  useEffect(() => {
    if (location) {
      fetchWeatherData(location.latitude, location.longitude);
    }
  }, [location]);

  const fetchWeatherData = async (latitude: number, longitude: number) => {
    try {
      setLoading(true);
      
      // Fetch current weather and forecast data from Open-Meteo API
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility,pressure_msl&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&wind_speed_unit=mph&visibility_unit_preference=mi&forecast_days=6&timezone=auto`
      );

      if (!response.ok) throw new Error('Failed to fetch weather data');

      const data = await response.json();
      
      // Fetch location name using reverse geocoding
      const geoResponse = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
      );
      const geoData = await geoResponse.json();
      const cityName = geoData.address?.city || geoData.address?.town || 'Unknown Location';
      const stateName = geoData.address?.state || '';
      const locationName = stateName ? `${cityName}, ${stateName}` : cityName;

      // Helper function to convert WMO weather codes to descriptions
      const getWeatherDescription = (code: number) => {
        if (code === 0 || code === 1) return 'Clear';
        if (code === 2) return 'Partly Cloudy';
        if (code === 3) return 'Overcast';
        if (code === 45 || code === 48) return 'Foggy';
        if (code >= 51 && code <= 67) return 'Drizzle';
        if (code >= 71 && code <= 77) return 'Snow';
        if (code >= 80 && code <= 82) return 'Rain Showers';
        if (code === 85 || code === 86) return 'Snow Showers';
        if (code >= 90 && code <= 99) return 'Thunderstorm';
        return 'Cloudy';
      };

      const currentData = data.current;
      const dailyData = data.daily;

      // Process 5-day forecast
      const forecast = [];
      
      for (let i = 1; i <= 5; i++) {
        const forecastDate = new Date();
        forecastDate.setDate(forecastDate.getDate() + i);
        const dayName = forecastDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        
        forecast.push({
          day: dayName,
          high: Math.round(dailyData.temperature_2m_max[i]),
          low: Math.round(dailyData.temperature_2m_min[i]),
          condition: getWeatherDescription(dailyData.weather_code[i]),
          icon: dailyData.weather_code[i].toString(),
        });
      }

      setWeather({
        location: locationName,
        temperature: Math.round(currentData.temperature_2m),
        condition: getWeatherDescription(currentData.weather_code),
        humidity: currentData.relative_humidity_2m,
        windSpeed: Math.round(currentData.wind_speed_10m),
        visibility: currentData.visibility,
        pressure: Math.round(currentData.pressure_msl),
        feelsLike: Math.round(currentData.apparent_temperature),
        forecast: forecast,
      });
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching weather:', error);
      // Fallback to default location if API fails
      setWeather({
        location: 'Unable to load location',
        temperature: 0,
        condition: 'Error',
        humidity: 0,
        windSpeed: 0,
        visibility: 0,
        pressure: 0,
        feelsLike: 0,
        forecast: [],
      });
      setLoading(false);
    }
  };

  const convertFtoC = (fahrenheit: number): number => {
    return Math.round(((fahrenheit - 32) * 5) / 9);
  };

  const getWeatherIcon = (condition: string) => {
    const iconClass = 'w-16 h-16 text-accent';
    switch (condition.toLowerCase()) {
      case 'sunny':
      case 'clear':
        return <Sun className={iconClass} />;
      case 'cloudy':
      case 'partly cloudy':
        return <Cloud className={iconClass} />;
      case 'rainy':
      case 'rain':
        return <CloudRain className={iconClass} />;
      default:
        return <Cloud className={iconClass} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-card flex items-center justify-center">
        <div className="animate-pulse">
          <div className="w-32 h-32 bg-primary/30 rounded-full"></div>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-background to-card p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-accent via-primary to-secondary mb-2">
            Weather Forecast
          </h1>
          <p className="text-muted-foreground text-lg">Real-time weather updates with location detection</p>
        </div>

        {/* Location Selection */}
        <Card className="mb-8 bg-card border-border/50 shadow-lg">
          <div className="p-6 bg-gradient-to-r from-card to-[#252d48]">
            <h2 className="text-xl font-semibold text-foreground mb-4">Select Location</h2>
            <div className="flex flex-col md:flex-row gap-4">
              {/* Search Input */}
              <div className="flex-1 relative">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Search by city name..."
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      searchCity(e.target.value);
                      setShowSearchResults(true);
                    }}
                    className="pl-10 bg-background border-border text-foreground placeholder:text-muted-foreground focus:border-accent"
                  />
                </div>

                {/* Search Results Dropdown */}
                {showSearchResults && searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border/50 rounded-lg shadow-xl z-50 max-h-64 overflow-y-auto">
                    {searchResults.map((result, index) => (
                      <button
                        key={index}
                        onClick={() => selectLocation(result.lat, result.lon, result.name, result.country)}
                        className="w-full text-left px-4 py-3 hover:bg-background/50 border-b border-border/30 last:border-b-0 transition-colors"
                      >
                        <p className="text-foreground font-medium">{result.name}</p>
                        <p className="text-xs text-muted-foreground">{result.country}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Auto-Detect Button */}
              <Button
                onClick={handleAutoDetect}
                className="bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg flex items-center gap-2 whitespace-nowrap"
              >
                <MapPin className="w-5 h-5" />
                Auto-Detect Location
              </Button>
            </div>
          </div>
        </Card>

        {/* Current Weather Card */}
        {weather && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Main Weather Card */}
            <Card className="lg:col-span-2 bg-card border-border/50 shadow-2xl overflow-hidden">
              <div className="p-8 bg-gradient-to-br from-card via-card to-[#252d48]">
                <div className="flex items-start justify-between mb-8">
                  <div>
                    <h2 className="text-2xl font-semibold text-foreground mb-1">{weather.location}</h2>
                    <p className="text-muted-foreground">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
                  </div>
                  <div className="text-right">
                    <Button
                      className="bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg"
                      onClick={() => window.location.reload()}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>

                <div className="flex items-end justify-between">
                  <div>
                    <div className="flex items-baseline gap-3 mb-2">
                      <div className="text-7xl font-bold text-accent">{weather.temperature}°F</div>
                      <div className="text-3xl font-semibold text-secondary">{convertFtoC(weather.temperature)}°C</div>
                    </div>
                    <p className="text-xl text-foreground font-medium">{weather.condition}</p>
                    <p className="text-muted-foreground">Feels like {weather.feelsLike}°F / {convertFtoC(weather.feelsLike)}°C</p>
                  </div>
                  <div className="mb-4">
                    {getWeatherIcon(weather.condition)}
                  </div>
                </div>
              </div>
            </Card>

            {/* Stats Card */}
            <Card className="bg-card border-border/50 shadow-2xl">
              <div className="p-6 bg-gradient-to-br from-card via-card to-[#252d48]">
                <h3 className="text-lg font-semibold text-foreground mb-6">Current Conditions</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-background/40 border border-border/30 hover:border-accent/50 transition-colors">
                    <div className="flex items-center gap-2">
                      <Droplets className="w-5 h-5 text-accent" />
                      <span className="text-muted-foreground">Humidity</span>
                    </div>
                    <span className="font-semibold text-foreground">{weather.humidity}%</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-background/40 border border-border/30 hover:border-accent/50 transition-colors">
                    <div className="flex items-center gap-2">
                      <Wind className="w-5 h-5 text-accent" />
                      <span className="text-muted-foreground">Wind Speed</span>
                    </div>
                    <span className="font-semibold text-foreground">{weather.windSpeed} mph</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-background/40 border border-border/30 hover:border-accent/50 transition-colors">
                    <div className="flex items-center gap-2">
                      <Eye className="w-5 h-5 text-accent" />
                      <span className="text-muted-foreground">Visibility</span>
                    </div>
                    <span className="font-semibold text-foreground">{weather.visibility} mi</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-background/40 border border-border/30 hover:border-accent/50 transition-colors">
                    <div className="flex items-center gap-2">
                      <Gauge className="w-5 h-5 text-accent" />
                      <span className="text-muted-foreground">Pressure</span>
                    </div>
                    <span className="font-semibold text-foreground">{weather.pressure} mb</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* 5-Day Forecast */}
        {weather && (
          <div>
            <h3 className="text-2xl font-bold text-foreground mb-4">5-Day Forecast</h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {weather.forecast.map((day, index) => (
                <Card
                  key={index}
                  className="bg-card border-border/50 shadow-lg hover:shadow-2xl hover:border-accent/50 transition-all duration-300 transform hover:scale-105"
                >
                  <div className="p-6 bg-gradient-to-br from-card to-[#252d48] flex flex-col items-center text-center">
                    <h4 className="text-lg font-semibold text-foreground mb-4">{day.day}</h4>
                    <div className="mb-4">
                      {getWeatherIcon(day.condition)}
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">{day.condition}</p>
                    <div className="w-full space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">High</span>
                        <span className="text-sm font-bold text-accent">{day.high}°F / {convertFtoC(day.high)}°C</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">Low</span>
                        <span className="text-sm font-bold text-secondary">{day.low}°F / {convertFtoC(day.low)}°C</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 pt-8 border-t border-border/30 text-center">
          <p className="text-muted-foreground text-sm">
            Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
        </div>
      </div>
    </main>
  );
}
