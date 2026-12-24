export function buildArticleShareUrl(articleId: string): string {
  const safeId = encodeURIComponent(articleId);
  if (typeof window === 'undefined') {
    return `/news/${safeId}`;
  }
  return `${window.location.origin}/news/${safeId}`;
}

export function extractArticleIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/news\/([^/?#]+)/);
  if (pathMatch && pathMatch[1]) {
    try {
      return decodeURIComponent(pathMatch[1]);
    } catch {
      return pathMatch[1];
    }
  }
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('article');
  if (queryId && queryId.trim()) return queryId.trim();
  return null;
}

export function setArticleUrlInHistory(articleId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const nextUrl = articleId ? `/news/${encodeURIComponent(articleId)}` : '/';
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}
