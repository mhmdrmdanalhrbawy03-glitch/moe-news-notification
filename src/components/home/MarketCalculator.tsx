import { useMemo, useState } from 'react';
import { ArrowLeftRight, Calculator, Coins } from 'lucide-react';
import { MarketPulseSnapshot } from './MarketShareModal';

interface MarketCalculatorProps {
  data: MarketPulseSnapshot;
}

export function MarketCalculator({ data }: MarketCalculatorProps) {
  const [mode, setMode] = useState<'fx' | 'gold'>('fx');
  const [amount, setAmount] = useState<string>('100');
  const [currencyCode, setCurrencyCode] = useState<string>('USD');
  const [direction, setDirection] = useState<'toEgp' | 'fromEgp'>('toEgp');
  const [karat, setKarat] = useState<'24' | '21' | '18'>('21');
  const [grams, setGrams] = useState<string>('10');

  const selectedRate = useMemo(
    () => data.rates.find((r) => r.code === currencyCode) || data.rates[0],
    [data.rates, currencyCode],
  );

  const fxResult = useMemo(() => {
    const val = Number(amount);
    if (!Number.isFinite(val) || val < 0 || !selectedRate || selectedRate.egp <= 0) return 0;
    return direction === 'toEgp' ? val * selectedRate.egp : val / selectedRate.egp;
  }, [amount, direction, selectedRate]);

  const goldPricePerGram = useMemo(() => {
    if (!data.gold) return 0;
    if (karat === '24') return data.gold.egp24;
    if (karat === '18') return data.gold.egp18;
    return data.gold.egp21;
  }, [data.gold, karat]);

  const goldTotal = useMemo(() => {
    const g = Number(grams);
    if (!Number.isFinite(g) || g < 0) return 0;
    return g * goldPricePerGram;
  }, [grams, goldPricePerGram]);

  return (
    <div className="md:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-extrabold text-navy dark:text-white inline-flex items-center gap-1.5 text-xs">
          <Calculator className="w-4 h-4 text-accent" />
          <span>حاسبة العملات والذهب المباشرة</span>
        </p>
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('fx')}
            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
              mode === 'fx' ? 'bg-navy dark:bg-accent text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            محول العملات
          </button>
          {data.gold && (
            <button
              type="button"
              onClick={() => setMode('gold')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                mode === 'gold' ? 'bg-navy dark:bg-accent text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Coins className="w-3 h-3" />
              <span>حاسبة الذهب</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'fx' && selectedRate ? (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
          <div className="sm:col-span-3">
            <input
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              dir="ltr"
              aria-label="المبلغ"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 font-extrabold text-navy dark:text-white tabular-nums focus:outline-none focus:border-accent"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              aria-label="اختر العملة"
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 font-bold text-navy dark:text-white focus:outline-none focus:border-accent"
            >
              {data.rates.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.labelAr} ({r.code})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-center">
            <button
              type="button"
              onClick={() => setDirection((d) => (d === 'toEgp' ? 'fromEgp' : 'toEgp'))}
              className="h-9 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-navy hover:text-white dark:hover:bg-accent text-navy dark:text-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="عكس التحويل"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span className="text-[11px]">{direction === 'toEgp' ? 'إلى ج.م' : `إلى ${selectedRate.code}`}</span>
            </button>
          </div>
          <div className="sm:col-span-4 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3 flex items-center justify-between font-extrabold tabular-nums">
            <span className="text-slate-500 dark:text-slate-400 text-[11px]">الناتج التقريبي</span>
            <span className="text-emerald-700 dark:text-emerald-400 text-sm">
              {direction === 'toEgp'
                ? `${fxResult.toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`
                : `${fxResult.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${selectedRate.code}`}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
          <div className="sm:col-span-4 flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              dir="ltr"
              aria-label="عدد الجرامات"
              className="flex-1 min-w-0 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 font-extrabold text-navy dark:text-white tabular-nums focus:outline-none focus:border-accent"
            />
            <span className="font-bold text-slate-500 shrink-0">جرام</span>
          </div>
          <div className="sm:col-span-3 flex items-center gap-1.5">
            {(['24', '21', '18'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKarat(k)}
                className={`flex-1 h-9 rounded-lg font-extrabold border cursor-pointer transition-colors ${
                  karat === k
                    ? 'bg-gold text-navy border-gold'
                    : 'bg-slate-50 dark:bg-slate-800 text-navy dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-gold'
                }`}
              >
                {k}K
              </button>
            ))}
          </div>
          <div className="sm:col-span-5 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-gold/40 px-3 flex items-center justify-between font-extrabold tabular-nums">
            <span className="text-slate-600 dark:text-slate-300 text-[11px]">القيمة التقديرية (بدون مصنعية)</span>
            <span className="text-amber-700 dark:text-gold text-sm">
              {Math.round(goldTotal).toLocaleString('en-US')} ج.م
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
