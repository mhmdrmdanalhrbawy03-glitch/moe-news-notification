import React, { useMemo, useState } from 'react';
import { BellRing, Flame, Plus, X } from 'lucide-react';
import { normalizeArabic } from '../../lib/newsUtils';
import { NewsArticle } from '../../types';

const WATCHLIST_KEY = 'moe-news-keyword-watchlist';
const DEFAULT_KEYWORDS = ['مصر', 'الدولار', 'الأهلي', 'امتحانات'];

function readWatchlist(): string[] {
  if (typeof window === 'undefined') return DEFAULT_KEYWORDS;
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return DEFAULT_KEYWORDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : DEFAULT_KEYWORDS;
  } catch {
    return DEFAULT_KEYWORDS;
  }
}

interface KeywordWatchlistWidgetProps {
  articles: NewsArticle[];
  onSearchKeyword: (keyword: string) => void;
}

export function KeywordWatchlistWidget({
  articles,
  onSearchKeyword,
}: KeywordWatchlistWidgetProps) {
  const [keywords, setKeywords] = useState<string[]>(() => readWatchlist());
  const [input, setInput] = useState('');

  const persist = (next: string[]) => {
    setKeywords(next);
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim().slice(0, 32);
    if (clean.length < 2) return;
    if (keywords.some((k) => normalizeArabic(k) === normalizeArabic(clean))) {
      setInput('');
      return;
    }
    persist([clean, ...keywords].slice(0, 12));
    setInput('');
  };

  const handleRemove = (kw: string) => {
    persist(keywords.filter((k) => k !== kw));
  };

  const keywordCounts = useMemo(() => {
    const normalizedArticles = articles.map((a) => normalizeArabic(`${a.title} ${a.excerpt}`));
    return keywords.map((kw) => {
      const nkw = normalizeArabic(kw);
      const count = normalizedArticles.reduce((acc, text) => acc + (text.includes(nkw) ? 1 : 0), 0);
      return { kw, count };
    });
  }, [articles, keywords]);

  return (
    <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
      <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2 w-full">
        <BellRing className="w-4 h-4 text-accent" />
        <span>رادار الكلمات التي تهمك</span>
      </h3>

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="أضف كلمة (الذهب، صلاح...)"
          className="flex-1 min-w-0 h-9 rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          className="h-9 px-3 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold hover:bg-accent dark:hover:bg-accent dark:hover:text-white cursor-pointer inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة</span>
        </button>
      </form>

      {keywordCounts.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-stone-400">
          أضف أي كلمة مفتاحية لمتابعة كل الأخبار الجديدة المتعلقة بها فوراً.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {keywordCounts.map(({ kw, count }) => (
            <div
              key={kw}
              className="inline-flex items-center rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1a1918] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => onSearchKeyword(kw)}
                className="px-2.5 py-1.5 text-xs font-bold text-stone-800 dark:text-stone-200 hover:text-accent inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{kw}</span>
                <span className="text-[11px] font-bold tabular-nums text-accent">
                  {count}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleRemove(kw)}
                className="px-1.5 py-1.5 text-stone-400 hover:text-accent cursor-pointer transition-colors"
                aria-label={`إزالة ${kw}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const STOP_WORDS = new Set([
  'اليوم', 'على', 'من', 'إلى', 'في', 'عن', 'مع', 'بين', 'بعد', 'قبل', 'خلال', 'حول', 'ضد',
  'مصر', 'المصرية', 'المصري', 'العالم', 'الدولي', 'أخبار', 'عاجل', 'تفاصيل', 'تعرف', 'ماذا',
  'لماذا', 'كيف', 'رسالة', 'بشأن', 'تعلن', 'يعلن', 'تكشف', 'يكشف', 'قرار', 'رسميا', 'جديد',
  'جديدة', 'الأول', 'الثاني', 'الثالث', 'العام', 'الدراسي', '2026', '2027', 'وزارة', 'الوزير',
  'وزير', 'رئيس', 'محمد', 'أحمد', 'عبد', 'الله', 'بن', 'التي', 'الذي', 'هذا', 'هذه', 'ذلك',
  'هناك', 'بسبب', 'طريق', 'موعد', 'أسعار', 'سعر', 'فيديو', 'صور', 'بالصور', 'والذي', 'حتى',
]);

interface TrendingClustersWidgetProps {
  articles: NewsArticle[];
  onSearchTopic: (topic: string) => void;
}

export function TrendingClustersWidget({
  articles,
  onSearchTopic,
}: TrendingClustersWidgetProps) {
  // Real frequency clustering across distinct sources (no fake numbers)
  const trends = useMemo(() => {
    const tokenSources = new Map<string, Set<string>>();
    const tokenDisplay = new Map<string, string>();
    const tokenCount = new Map<string, number>();

    for (const art of articles.slice(0, 150)) {
      const rawWords = art.title
        .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !/^\d+$/.test(w));

      const seenInTitle = new Set<string>();
      for (const word of rawWords) {
        const norm = normalizeArabic(word);
        if (norm.length < 4 || STOP_WORDS.has(word) || STOP_WORDS.has(norm) || seenInTitle.has(norm)) continue;
        seenInTitle.add(norm);
        if (!tokenDisplay.has(norm)) tokenDisplay.set(norm, word);
        tokenCount.set(norm, (tokenCount.get(norm) || 0) + 1);
        let srcSet = tokenSources.get(norm);
        if (!srcSet) {
          srcSet = new Set();
          tokenSources.set(norm, srcSet);
        }
        srcSet.add(art.source);
      }
    }

    return Array.from(tokenCount.entries())
      .map(([norm, count]) => ({
        word: tokenDisplay.get(norm) || norm,
        count,
        sourceCount: tokenSources.get(norm)?.size || 1,
      }))
      .filter((t) => t.sourceCount >= 2 && t.count >= 3)
      .sort((a, b) => b.sourceCount - a.sourceCount || b.count - a.count)
      .slice(0, 6);
  }, [articles]);

  if (trends.length === 0) return null;

  return (
    <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
      <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2 w-full">
        <Flame className="w-4 h-4 text-accent" />
        <span>الأكثر تداولاً الآن بين المصادر</span>
      </h3>
      <ol className="divide-y divide-stone-200/70 dark:divide-stone-800">
        {trends.map((t, idx) => (
          <li key={t.word}>
            <button
              type="button"
              onClick={() => onSearchTopic(t.word)}
              className="w-full flex items-center justify-between gap-2 py-2.5 text-right cursor-pointer transition-colors group"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-extrabold text-stone-400 group-hover:text-accent tabular-nums shrink-0 w-4">
                  {idx + 1}
                </span>
                <span className="text-xs font-bold text-stone-900 dark:text-stone-100 group-hover:text-accent truncate">
                  {t.word}
                </span>
              </span>
              <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 tabular-nums shrink-0">
                {t.count} خبر · {t.sourceCount} مصادر
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
