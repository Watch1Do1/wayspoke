import { useEffect, useState } from 'react';
import { AlertTriangle, CloudSun, Sunset, Wind } from 'lucide-react';
import { alertTone, CityWeather, fetchCityWeather } from '../../services/weather';

export function WeatherStrip({ city }: { city: string }) {
  const [weather, setWeather] = useState<CityWeather | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!city.trim()) {
      setWeather(null);
      return;
    }
    fetchCityWeather(city).then((data) => {
      if (!cancelled) setWeather(data);
    });
    return () => {
      cancelled = true;
    };
  }, [city]);

  if (!weather) return null;

  const topAlert = weather.alerts[0];
  const tone = topAlert ? alertTone(topAlert.severity) : null;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-[#D4DFE8] bg-[#F2F6FA] px-4 py-2.5 text-xs text-[#222629]"
      aria-label={`Today's ride window for ${weather.cityLabel}`}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#2B5B84] whitespace-nowrap">
          <CloudSun className="w-4 h-4 shrink-0" aria-hidden="true" />
          Today&apos;s Ride Window
        </span>
        <span className="text-[#8E9AA3]" aria-hidden="true">·</span>
        <span className="font-medium truncate">{weather.cityLabel}</span>
        <span className="text-[#8E9AA3]" aria-hidden="true">·</span>
        <span className="font-semibold tabular-nums">{weather.tempF}°F</span>
        <span className="text-[#5C5852]">{weather.weatherLabel}</span>
        <span className="text-[#8E9AA3]" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 text-[#4A4742] tabular-nums whitespace-nowrap">
          <Wind className="w-3.5 h-3.5 text-[#2B5B84] shrink-0" aria-hidden="true" />
          {weather.windMph} mph {weather.windDir}
        </span>
        {topAlert && tone && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
              tone === 'red'
                ? 'bg-[#FBECEA] text-[#9E3A2F] border border-[#E7C2BC]'
                : 'bg-[#FBF3E2] text-[#8A5C12] border border-[#EBDAB6]'
            }`}
            title={topAlert.headline}
          >
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            {topAlert.event}
          </span>
        )}
      </div>
      {weather.sunsetTime && (
        <span className="inline-flex items-center gap-1 text-[#4A4742] tabular-nums whitespace-nowrap shrink-0">
          <Sunset className="w-3.5 h-3.5 text-[#E09F3E] shrink-0" aria-hidden="true" />
          Sunset {weather.sunsetTime}
        </span>
      )}
    </div>
  );
}
