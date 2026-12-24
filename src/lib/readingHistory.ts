import { NewsArticle } from '../types';

const HISTORY_KEY = 'moe-news-reading-history';
const MAX_HISTORY = 8;

export interface HistoryEntry {
  id: string;
  title: string;
  source: string;
  category: string;
  link: string;
  image: string;
  excerpt: string;
  pubDate: string;
  readAt: number;
}

export function readReadingHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.id && x.title).slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

export function recordReadingHistory(article: NewsArticle): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  const nextItem: HistoryEntry = {
    id: article.id,
    title: article.title,
    source: article.source,
    category: article.category,
    link: article.link,
    image: article.image,
    excerpt: article.excerpt,
    pubDate: article.pubDate,
    readAt: Date.now(),
  };
  const merged = [nextItem, ...readReadingHistory().filter((x) => x.id !== article.id)].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota errors
  }
  return merged;
}

export function clearReadingHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}
