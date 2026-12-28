import { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin } from 'lucide-react';

const CITY_STORAGE_KEY = 'moe-news-prayer-city';

const EGYPT_CITIES = [
  { id: 'Cairo', label: 'القاهرة' },
  { id: 'Alexandria', label: 'الإسكندرية' },
  { id: 'Giza', label: 'الجيزة' },
  { id: 'Mansoura', label: 'المنصورة' },
  { id: 'Tanta', label: 'طنطا' },
  { id: 'Zagazig', label: 'الزقازيق' },
  { id: 'Port Said', label: 'بورسعيد' },
  { id: 'Suez', label: 'السويس' },
  { id: 'Ismailia', label: 'الإسماعيلية' },
  { id: 'Minya', label: 'المنيا' },
  { id: 'Asyut', label: 'أسيوط' },
  { id: 'Sohag', label: 'سوهاج' },
  { id: 'Luxor', label: 'الأقصر' },
  { id: 'Aswan', label: 'أسوان' },
] as const;

interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

const PRAYER_LABELS: Array<{ key: keyof PrayerTimings; label: string }> = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Sunrise', label: 'الشروق' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
];

function cleanTime(raw: string): string {
  return raw.split(' ')[0] || raw;
}

function toMinutes(hhmm: string): number {
  const [h, m] = cleanTime(hhmm).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

function format12hArabic(hhmm: string): string {
  const [h, m] = cleanTime(hhmm).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const isPm = h >= 12;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${isPm ? 'م' : 'ص'}`;
}

export function PrayerTimesWidget() {
  const [city, setCity] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Cairo';
    return localStorage.getItem(CITY_STORAGE_KEY) || 'Cairo';
  });
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [hijriDate, setHijriDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    try {
      localStorage.setItem(CITY_STORAGE_KEY, city);
    } catch {
      // Ignore storage error
    }

    fetch(
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=Egypt&method=5`,
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP error'))))
      .then((json) => {
        if (!active) return;
        const t = json?.data?.timings;
        if (!t?.Fajr) throw new Error('Invalid timings');
        setTimings({
          Fajr: t.Fajr,
          Sunrise: t.Sunrise,
          Dhuhr: t.Dhuhr,
          Asr: t.Asr,
          Maghrib: t.Maghrib,
          Isha: t.Isha,
        });
        const h = json?.data?.date?.hijri;
        if (h?.day && h?.month?.ar && h?.year) {
          setHijriDate(`${h.day} ${h.month.ar} ${h.year} هـ`);
        }
      })
      .catch(() => {
        if (!active) return;
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [city]);

  const nextPrayerInfo = useMemo(() => {
    if (!timings) return null;
    const nowCairo = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'Africa/Cairo' }),
    );
    const nowMins = nowCairo.getHours() * 60 + nowCairo.getMinutes();

    for (const item of PRAYER_LABELS) {
      if (item.key === 'Sunrise') continue;
      const pMins = toMinutes(timings[item.key]);
      if (pMins > nowMins) {
        const diff = pMins - nowMins;
        const hrs = Math.floor(diff / 60);
        const mins = diff % 60;
        return {
          key: item.key,
          label: item.label,
          countdown: hrs > 0 ? `بعد ${hrs} س و${mins} د` : `بعد ${mins} دقيقة`,
        };
      }
    }
    return { key: 'Fajr' as keyof PrayerTimings, label: 'الفجر', countdown: 'غداً بإذن الله' };
  }, [timings]);

  return (
    <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2">
          <Clock className="w-4 h-4 text-accent" />
          <span>مواقيت الصلاة</span>
        </h3>
        <label className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-600 dark:text-stone-300">
          <MapPin className="w-3 h-3 text-accent shrink-0" />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="اختر المحافظة لمواقيت الصلاة"
            className="bg-transparent border-b border-stone-300 dark:border-stone-700 py-0.5 text-[11px] font-bold focus:outline-none focus:border-accent cursor-pointer"
          >
            {EGYPT_CITIES.map((c) => (
              <option key={c.id} value={c.id} className="bg-white dark:bg-[#1a1918] text-stone-900 dark:text-stone-100">
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {hijriDate && (
        <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
          {hijriDate}
          {nextPrayerInfo && (
            <>
              {' '}
              · القادم: <span className="font-bold text-accent">{nextPrayerInfo.label}</span>{' '}
              <span className="tabular-nums">({nextPrayerInfo.countdown})</span>
            </>
          )}
        </p>
      )}

      {loading && !timings ? (
        <p className="text-xs text-stone-500 py-2">جاري تحميل مواقيت الصلاة...</p>
      ) : error || !timings ? (
        <p className="text-xs text-stone-500 py-2">تعذر تحميل مواقيت الصلاة حالياً.</p>
      ) : (
        <div className="grid grid-cols-3 gap-x-3 gap-y-2 pt-1">
          {PRAYER_LABELS.map((item) => {
            const isNext = nextPrayerInfo?.key === item.key;
            return (
              <div
                key={item.key}
                className={`border-b pb-1.5 ${
                  isNext
                    ? 'border-accent text-accent'
                    : 'border-stone-200/70 dark:border-stone-800 text-stone-800 dark:text-stone-200'
                }`}
              >
                <p className="text-[11px] font-bold">{item.label}</p>
                <p className="text-xs font-extrabold tabular-nums mt-0.5">
                  {format12hArabic(timings[item.key])}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
