import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Coins,
  Droplets,
  MapPin,
  RefreshCw,
  Share2,
  Sun,
  Wind,
} from 'lucide-react';
import { MarketCalculator } from './MarketCalculator';
import {
  MarketPulseSnapshot,
  MarketShareModal,
  MarketShareScope,
} from './MarketShareModal';

type MarketPulseData = MarketPulseSnapshot;

interface LiveMarketStripProps {
  onPulseUpdate?: (data: MarketPulseSnapshot) => void;
}

const CITY_STORAGE_KEY = 'moe-news-weather-city';

const CITY_OPTIONS = [
  { id: 'cairo', nameAr: 'القاهرة' },
  { id: 'giza', nameAr: 'الجيزة' },
  { id: 'alex', nameAr: 'الإسكندرية' },
  { id: 'mansoura', nameAr: 'المنصورة' },
  { id: 'luxor', nameAr: 'الأقصر' },
  { id: 'aswan', nameAr: 'أسوان' },
];

function WeatherIcon({ code, className }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={className} />;
  if (code === 1 || code === 2) return <CloudSun className={className} />;
  if (code >= 95) return <CloudLightning className={className} />;
  if (code >= 51 && code <= 82) return <CloudRain className={className} />;
  return <Cloud className={className} />;
}

export function LiveMarketStrip({ onPulseUpdate }: LiveMarketStripProps = {}) {
  const [cityId, setCityId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'cairo';
    const qCity = new URLSearchParams(window.location.search).get('city')?.trim().toLowerCase();
    if (qCity && CITY_OPTIONS.some((c) => c.id === qCity)) {
      return qCity;
    }
    return localStorage.getItem(CITY_STORAGE_KEY) || 'cairo';
  });
  const [data, setData] = useState<MarketPulseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareScope, setShareScope] = useState<MarketShareScope>('all');

  const openShare = (scope: MarketShareScope) => {
    setShareScope(scope);
    setShareOpen(true);
  };

  const loadPulse = async (targetCity: string) => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/market-pulse?city=${encodeURIComponent(targetCity)}`);
      if (resp.ok) {
        const next = (await resp.json()) as MarketPulseData;
        setData(next);
        onPulseUpdate?.(next);
      }
    } catch {
      // Non-fatal; strip stays hidden if network unavailable
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPulse(cityId);
    const interval = setInterval(() => void loadPulse(cityId), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [cityId]);

  const handleCityChange = (nextCity: string) => {
    setCityId(nextCity);
    try {
      localStorage.setItem(CITY_STORAGE_KEY, nextCity);
    } catch {
      // Ignore storage quota errors
    }
  };

  if (!data && !loading) return null;
  if (!data && loading) {
    return (
      <div className="h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 skeleton-shimmer" />
    );
  }
  if (!data) return null;

  const usd = data.rates.find((r) => r.code === 'USD');
  const eur = data.rates.find((r) => r.code === 'EUR');
  const sar = data.rates.find((r) => r.code === 'SAR');

  return (
    <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          {/* Weather Pill */}
          {data.weather && (
            <div className="inline-flex items-center gap-2 font-bold text-navy dark:text-white">
              <span className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <WeatherIcon code={data.weather.code} className="w-4 h-4" />
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-accent" />
                <select
                  value={cityId}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="bg-transparent font-extrabold text-navy dark:text-white focus:outline-none cursor-pointer"
                  aria-label="اختر المدينة لحالة الطقس"
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id} className="text-slate-900 bg-white">
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </span>
              <span className="text-sm font-extrabold tabular-nums text-sky-700 dark:text-sky-300">
                {data.weather.tempC}°C
              </span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 font-semibold">
                {data.weather.labelAr}
              </span>
            </div>
          )}

          {data.weather && (usd || data.gold) && (
            <span aria-hidden="true" className="hidden md:inline text-slate-300 dark:text-slate-700">|</span>
          )}

          {/* FX Highlights */}
          {usd && (
            <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">الدولار:</span>
              <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                {usd.egp.toFixed(2)} ج.م
              </span>
            </div>
          )}

          {eur && (
            <div className="hidden lg:inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">اليورو:</span>
              <span className="font-extrabold text-navy dark:text-white">{eur.egp.toFixed(2)} ج.م</span>
            </div>
          )}

          {sar && (
            <div className="hidden xl:inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">الريال:</span>
              <span className="font-extrabold text-navy dark:text-white">{sar.egp.toFixed(2)} ج.م</span>
            </div>
          )}

          {/* Gold 21K Highlight */}
          {data.gold && (
            <>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                <Coins className="w-3.5 h-3.5 text-gold shrink-0" />
                <span className="text-slate-500 dark:text-slate-400">ذهب عيار 21:</span>
                <span className="font-extrabold text-amber-700 dark:text-gold">
                  {data.gold.egp21.toLocaleString('en-US')} ج.م
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openShare('all')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-bold hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors"
            title="مشاركة الطقس والعملات والذهب"
            aria-label="مشاركة الطقس والأسعار"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مشاركة</span>
          </button>
          <button
            type="button"
            onClick={() => void loadPulse(cityId)}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-500 hover:text-accent hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors disabled:opacity-50"
            title="تحديث الأسعار والطقس"
            aria-label="تحديث الأسعار والطقس"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-navy dark:text-slate-200 hover:bg-navy hover:text-white dark:hover:bg-accent cursor-pointer transition-colors"
          >
            <span>{expanded ? 'إخفاء' : 'كل الأسعار'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expandable Full Live Market & Weather Panel */}
      {expanded && (
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1628] px-4 py-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Weather Detail */}
          {data.weather && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-navy dark:text-white inline-flex items-center gap-1.5">
                  <WeatherIcon code={data.weather.code} className="w-4 h-4 text-sky-500" />
                  طقس {data.city.nameAr}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">{data.weather.labelAr}</span>
                  <button
                    type="button"
                    onClick={() => openShare('weather')}
                    className="p-1 rounded-md text-slate-400 hover:text-accent hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                    title="مشاركة حالة الطقس"
                    aria-label="مشاركة حالة الطقس"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="font-display text-2xl font-extrabold text-sky-600 dark:text-sky-400">
                  {data.weather.tempC}°C
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  العظمى {data.weather.highC}° · الصغرى {data.weather.lowC}°
                </span>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-sky-500" />
                  رطوبة {data.weather.humidity}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-slate-400" />
                  رياح {data.weather.windKmh} كم/س
                </span>
              </div>
            </div>
          )}

          {/* Exchange Rates Table */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold text-navy dark:text-white">أسعار العملات مقابل الجنيه المصري</p>
              <button
                type="button"
                onClick={() => openShare('rates')}
                className="p-1 rounded-md text-slate-400 hover:text-accent hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
                title="مشاركة أسعار العملات"
                aria-label="مشاركة أسعار العملات"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {data.rates.map((r) => (
                <li key={r.code} className="flex items-center justify-between tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">
                    {r.labelAr} ({r.code})
                  </span>
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                    {r.egp.toFixed(2)} ج.م
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Spot Gold Table */}
          {data.gold && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-extrabold text-navy dark:text-white inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-gold" />
                  الذهب العالمي (تقريبي بالجنيه)
                </p>
                <button
                  type="button"
                  onClick={() => openShare('gold')}
                  className="p-1 rounded-md text-slate-400 hover:text-accent hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
                  title="مشاركة أسعار الذهب"
                  aria-label="مشاركة أسعار الذهب"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <ul className="space-y-1.5 tabular-nums">
                <li className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">عيار 24</span>
                  <span className="font-extrabold text-amber-700 dark:text-gold">
                    {data.gold.egp24.toLocaleString('en-US')} ج.م/جم
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">عيار 21</span>
                  <span className="font-extrabold text-amber-700 dark:text-gold">
                    {data.gold.egp21.toLocaleString('en-US')} ج.م/جم
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">عيار 18</span>
                  <span className="font-extrabold text-amber-700 dark:text-gold">
                    {data.gold.egp18.toLocaleString('en-US')} ج.م/جم
                  </span>
                </li>
                <li className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                  <span>الأوقية عالمياً</span>
                  <span dir="ltr">${data.gold.xauUsd.toLocaleString('en-US')}</span>
                </li>
              </ul>
            </div>
          )}

          {/* Live Currency & Gold Calculator */}
          <MarketCalculator data={data} />
        </div>
      )}

      <MarketShareModal
        open={shareOpen}
        data={data}
        initialScope={shareScope}
        onClose={() => setShareOpen(false)}
      />
    </section>
  );
}
