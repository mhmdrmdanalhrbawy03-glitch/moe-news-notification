export interface CityDef {
  id: string;
  nameAr: string;
  lat: number;
  lon: number;
}

export const EGYPT_CITIES: CityDef[] = [
  { id: 'cairo', nameAr: 'القاهرة', lat: 30.0444, lon: 31.2357 },
  { id: 'giza', nameAr: 'الجيزة', lat: 30.0131, lon: 31.2089 },
  { id: 'alex', nameAr: 'الإسكندرية', lat: 31.2001, lon: 29.9187 },
  { id: 'mansoura', nameAr: 'المنصورة', lat: 31.0409, lon: 31.3785 },
  { id: 'luxor', nameAr: 'الأقصر', lat: 25.6872, lon: 32.6396 },
  { id: 'aswan', nameAr: 'أسوان', lat: 24.0889, lon: 32.8998 },
];

export interface MarketPulsePayload {
  updatedAt: string;
  city: { id: string; nameAr: string };
  weather: {
    tempC: number;
    feelsLikeC: number;
    highC: number;
    lowC: number;
    humidity: number;
    windKmh: number;
    code: number;
    labelAr: string;
  } | null;
  rates: Array<{
    code: string;
    labelAr: string;
    egp: number;
  }>;
  gold: {
    xauUsd: number;
    egp24: number;
    egp21: number;
    egp18: number;
    updatedAt: string;
  } | null;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let fxGoldCache: {
  fetchedAt: number;
  rates: MarketPulsePayload['rates'];
  gold: MarketPulsePayload['gold'];
} | null = null;
const weatherCache = new Map<string, { fetchedAt: number; data: MarketPulsePayload['weather'] }>();

function mapWmoCodeToArabic(code: number): string {
  if (code === 0) return 'سماء صافية';
  if (code === 1 || code === 2) return 'غائم جزئياً';
  if (code === 3) return 'غائم';
  if (code === 45 || code === 48) return 'شبورة مائية';
  if (code >= 51 && code <= 57) return 'رذاذ خفيف';
  if (code >= 61 && code <= 67) return 'أمطار';
  if (code >= 80 && code <= 82) return 'زخات مطر';
  if (code >= 95) return 'عاصفة رعدية';
  return 'معتدل';
}

async function fetchFxAndGold() {
  const now = Date.now();
  if (fxGoldCache && now - fxGoldCache.fetchedAt < CACHE_TTL_MS) {
    return fxGoldCache;
  }

  let rates: MarketPulsePayload['rates'] = [];
  let gold: MarketPulsePayload['gold'] = null;
  let usdToEgp = 0;

  const [fxRes, goldRes] = await Promise.allSettled([
    fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    }),
    fetch('https://api.gold-api.com/price/XAU', {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    }),
  ]);

  if (fxRes.status === 'fulfilled' && fxRes.value.ok) {
    try {
      const json = (await fxRes.value.json()) as { rates?: Record<string, number> };
      const r = json.rates || {};
      if (typeof r.EGP === 'number' && r.EGP > 0) {
        usdToEgp = r.EGP;
        const round2 = (n: number) => Math.round(n * 100) / 100;
        rates = [
          { code: 'USD', labelAr: 'الدولار الأمريكي', egp: round2(r.EGP) },
          ...(r.EUR ? [{ code: 'EUR', labelAr: 'اليورو الأوروبي', egp: round2(r.EGP / r.EUR) }] : []),
          ...(r.SAR ? [{ code: 'SAR', labelAr: 'الريال السعودي', egp: round2(r.EGP / r.SAR) }] : []),
          ...(r.AED ? [{ code: 'AED', labelAr: 'الدرهم الإماراتي', egp: round2(r.EGP / r.AED) }] : []),
          ...(r.GBP ? [{ code: 'GBP', labelAr: 'الجنيه الإسترليني', egp: round2(r.EGP / r.GBP) }] : []),
        ];
      }
    } catch {
      // Ignore malformed FX payload
    }
  }

  if (goldRes.status === 'fulfilled' && goldRes.value.ok) {
    try {
      const g = (await goldRes.value.json()) as { price?: number; updatedAt?: string };
      if (typeof g.price === 'number' && g.price > 0 && usdToEgp > 0) {
        const usdPerGram24 = g.price / 31.1034768;
        const egp24 = Math.round(usdPerGram24 * usdToEgp);
        const egp21 = Math.round(egp24 * (21 / 24));
        const egp18 = Math.round(egp24 * (18 / 24));
        gold = {
          xauUsd: Math.round(g.price * 10) / 10,
          egp24,
          egp21,
          egp18,
          updatedAt: g.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // Ignore malformed gold payload
    }
  }

  if (rates.length > 0 || gold) {
    fxGoldCache = { fetchedAt: now, rates, gold };
    return fxGoldCache;
  }
  return fxGoldCache || { fetchedAt: now, rates: [], gold: null };
}

async function fetchCityWeather(city: CityDef): Promise<MarketPulsePayload['weather']> {
  const now = Date.now();
  const cached = weatherCache.get(city.id);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo&forecast_days=1`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!resp.ok) return cached?.data || null;
    const json = (await resp.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        wind_speed_10m?: number;
        relative_humidity_2m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
      };
    };
    const c = json.current;
    if (!c || typeof c.temperature_2m !== 'number') return cached?.data || null;
    const code = typeof c.weather_code === 'number' ? c.weather_code : 0;
    const data: MarketPulsePayload['weather'] = {
      tempC: Math.round(c.temperature_2m),
      feelsLikeC: Math.round(typeof c.apparent_temperature === 'number' ? c.apparent_temperature : c.temperature_2m),
      highC: Math.round(json.daily?.temperature_2m_max?.[0] ?? c.temperature_2m),
      lowC: Math.round(json.daily?.temperature_2m_min?.[0] ?? c.temperature_2m),
      humidity: Math.round(c.relative_humidity_2m ?? 0),
      windKmh: Math.round(c.wind_speed_10m ?? 0),
      code,
      labelAr: mapWmoCodeToArabic(code),
    };
    weatherCache.set(city.id, { fetchedAt: now, data });
    return data;
  } catch {
    return cached?.data || null;
  }
}

export async function getMarketPulse(cityId = 'cairo'): Promise<MarketPulsePayload> {
  const city = EGYPT_CITIES.find((c) => c.id === cityId) || EGYPT_CITIES[0];
  const [fxGold, weather] = await Promise.all([fetchFxAndGold(), fetchCityWeather(city)]);
  return {
    updatedAt: new Date().toISOString(),
    city: { id: city.id, nameAr: city.nameAr },
    weather,
    rates: fxGold.rates,
    gold: fxGold.gold,
  };
}
