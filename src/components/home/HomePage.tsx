import { useMemo } from 'react';
import {
  Bell,
  ChevronLeft,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AppPage, getCategoryColor, QUICK_TOPICS } from '../../lib/categoryMeta';
import {
  formatArabicToday,
  formatRelativeArabic,
  formatTimestampArabic,
} from '../../lib/newsUtils';
import { NEWS_CATEGORIES, NewsArticle, NotificationItem } from '../../types';
import { HeroCarousel } from '../HeroCarousel';
import { NewsCard } from '../news/NewsCard';
import { NewsImage } from '../NewsImage';

interface HomePageProps {
  visibleArticles: NewsArticle[];
  pinnedSet: Set<string>;
  bookmarkedIdSet: Set<string>;
  notifications: NotificationItem[];
  unreadNotifCount: number;
  isAdmin: boolean;
  dark: boolean;
  refreshing: boolean;
  lastSyncedAt?: number | null;
  onToggleDark: () => void;
  onRefresh: () => void;
  onNavigate: (page: AppPage, category?: string, query?: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onOpenQuickPublish: () => void;
}

export function HomePage({
  visibleArticles,
  pinnedSet,
  bookmarkedIdSet,
  notifications,
  unreadNotifCount,
  isAdmin,
  dark,
  refreshing,
  lastSyncedAt,
  onToggleDark,
  onRefresh,
  onNavigate,
  onOpenArticle,
  onToggleBookmark,
  onOpenQuickPublish,
}: HomePageProps) {
  const heroSlides = useMemo(() => visibleArticles.slice(0, 5), [visibleArticles]);
  const latestRail = useMemo(() => visibleArticles.slice(5, 10), [visibleArticles]);
  const spotlightThree = useMemo(() => visibleArticles.slice(10, 13), [visibleArticles]);

  const sections = useMemo(() => {
    return NEWS_CATEGORIES.map((cat) => ({
      name: cat,
      color: getCategoryColor(cat),
      items: visibleArticles.filter((a) => a.category === cat),
    })).filter((s) => s.items.length > 0);
  }, [visibleArticles]);

  const topSources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of visibleArticles) {
      counts.set(a.source, (counts.get(a.source) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [visibleArticles]);

  return (
    <div className="space-y-8">
      {/* Compact Newsroom Utility Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-navy dark:text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            {formatArabicToday()}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{visibleArticles.length} خبر محدث</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {lastSyncedAt
              ? `تحديث تلقائي (${new Date(lastSyncedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })})`
              : 'تحديث تلقائي مفعل'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('explore', 'all')}
            className="h-9 px-3.5 inline-flex items-center gap-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-navy dark:text-slate-200 hover:border-navy dark:hover:border-accent hover:text-accent transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>بحث في الأرشيف</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-accent transition-colors cursor-pointer"
            title="الإشعارات"
          >
            <Bell className="w-3.5 h-3.5 text-accent" />
            {unreadNotifCount > 0 ? (
              <span className="tabular-nums text-accent">{unreadNotifCount}</span>
            ) : (
              <span className="hidden sm:inline">الإشعارات</span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-accent transition-colors cursor-pointer"
            aria-label={dark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-accent transition-colors cursor-pointer disabled:opacity-60"
            title="تحديث الأخبار"
            aria-label="تحديث الأخبار"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenQuickPublish}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>نشر خبر</span>
            </button>
          )}
        </div>
      </section>

      {/* Flagship Hero Bento: Carousel + Latest Rail */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <HeroCarousel
            slides={heroSlides}
            pinnedSet={pinnedSet}
            onSelectArticle={onOpenArticle}
          />
        </div>

        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col shadow-sm">
          <div className="flex items-center justify-between px-5 py-3.5 bg-navy text-white">
            <h2 className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent inline-block animate-pulse" />
              أحدث النشرات
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('explore', 'all')}
              className="text-xs font-bold text-red-200 hover:text-white cursor-pointer"
            >
              عرض الكل
            </button>
          </div>
          <ol className="px-5 py-2 divide-y divide-slate-100 dark:divide-slate-800 flex-1 flex flex-col justify-between">
            {latestRail.map((story, idx) => (
              <li key={story.id} className="py-3 first:pt-1 last:pb-0">
                <button
                  type="button"
                  onClick={() => onOpenArticle(story)}
                  className="flex items-start gap-3 text-right w-full group cursor-pointer"
                >
                  <span className="font-display text-xl font-extrabold text-slate-300 dark:text-slate-600 group-hover:text-accent transition-colors tabular-nums leading-none pt-1">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-accent transition-colors leading-snug line-clamp-2">
                      {story.title}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {story.category} · <span className="tabular-nums">{formatRelativeArabic(story.pubDate)}</span>
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      {/* 3-Card Horizontal Spotlight Strip */}
      {spotlightThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {spotlightThree.map((art) => (
            <NewsCard
              key={art.id}
              article={art}
              saved={bookmarkedIdSet.has(art.id)}
              variant="horizontal"
              onOpen={onOpenArticle}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </section>
      )}

      {/* Main 2-Column Editorial Split + Sticky Sidebar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Editorial Feed (8 cols) */}
        <div className="lg:col-span-8 space-y-10">
          {sections.map((sec, secIdx) => {
            const useMagazineSplit = secIdx % 2 === 0 && sec.items.length >= 2;
            const lead = sec.items[0];
            const restCompact = sec.items.slice(1, 5);
            const gridItems = sec.items.slice(0, 3);

            return (
              <div key={sec.name} className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b-2 border-navy dark:border-slate-700 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2 h-5 rounded-sm inline-block"
                      style={{ backgroundColor: sec.color }}
                    />
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-navy dark:text-white">
                      {sec.name}
                    </h2>
                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                      ({sec.items.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('explore', sec.name)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-navy dark:text-slate-300 hover:text-accent cursor-pointer transition-colors"
                  >
                    <span>المزيد</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                {useMagazineSplit ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
                    {/* Lead Feature */}
                    <article className="md:col-span-6 flex flex-col justify-between gap-3">
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(lead)}
                          className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 block cursor-pointer group"
                        >
                          <NewsImage
                            src={lead.image}
                            alt={lead.title}
                            category={lead.category}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        </button>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {lead.source} · <span className="tabular-nums">{formatRelativeArabic(lead.pubDate)}</span>
                        </p>
                        <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(lead)}
                            className="text-right hover:text-accent transition-colors cursor-pointer line-clamp-3"
                          >
                            {lead.title}
                          </button>
                        </h3>
                        {lead.excerpt && (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                            {lead.excerpt}
                          </p>
                        )}
                      </div>
                    </article>

                    {/* Compact Stacked Siblings */}
                    <div className="md:col-span-6 md:border-r md:border-slate-100 md:dark:border-slate-800 md:pr-5 divide-y divide-slate-100 dark:divide-slate-800 flex flex-col justify-between">
                      {restCompact.map((item) => (
                        <NewsCard
                          key={item.id}
                          article={item}
                          saved={bookmarkedIdSet.has(item.id)}
                          variant="compact"
                          onOpen={onOpenArticle}
                          onToggleBookmark={onToggleBookmark}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {gridItems.map((item) => (
                      <NewsCard
                        key={item.id}
                        article={item}
                        saved={bookmarkedIdSet.has(item.id)}
                        variant="grid"
                        onOpen={onOpenArticle}
                        onToggleBookmark={onToggleBookmark}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Sticky Utility Sidebar (4 cols) */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* Owner Control Shortcut */}
          {isAdmin && (
            <div className="rounded-xl bg-navy text-white p-5 space-y-3 border-t-[3px] border-accent shadow-sm">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <ShieldCheck className="w-5 h-5 text-red-400" />
                <span>أدوات المالك والتحليلات</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                انشر خبراً جديداً مع إشعار فوري للزوار أو تابع الإحصائيات وإدارة التعليقات من لوحة المالك.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenQuickPublish}
                  className="flex-1 h-9 rounded-lg bg-accent text-white text-xs font-bold hover:bg-accent-dark transition-colors cursor-pointer"
                >
                  + نشر خبر
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="flex-1 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  لوحة المالك
                </button>
              </div>
            </div>
          )}

          {/* Latest Alerts Widget */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-accent" />
                آخر التنبيهات
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-bold text-accent hover:underline cursor-pointer"
              >
                الكل
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                لا توجد تنبيهات عاجلة حالياً. ستظهر لك فور نشرها من الإدارة.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('notifications')}
                      className="text-right w-full group cursor-pointer"
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-accent leading-snug line-clamp-2">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {n.type === 'breaking' ? 'عاجل' : n.type === 'article' ? 'خبر جديد' : 'تنويه'} ·{' '}
                        <span className="tabular-nums">{formatTimestampArabic(n.createdAt)}</span>
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Trending Topics */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              موضوعات يبحث عنها الجميع
            </h3>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onNavigate('explore', 'all', topic)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-accent hover:text-white transition-colors cursor-pointer"
                >
                  #{topic}
                </button>
              ))}
            </div>
          </div>

          {/* Top Egyptian Sources */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              المصادر المصرية النشطة
            </h3>
            <ul className="space-y-2.5 text-xs">
              {topSources.map(([src, count]) => (
                <li key={src} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('explore', 'all', src)}
                    className="font-semibold text-slate-700 dark:text-slate-200 hover:text-accent cursor-pointer truncate"
                  >
                    {src}
                  </button>
                  <span className="font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {count} خبر
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </div>
  );
}
