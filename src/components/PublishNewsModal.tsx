import React, { useState } from 'react';
import { BellRing, Image as ImageIcon, Send, X } from 'lucide-react';
import { FALLBACK_IMAGES } from '../lib/newsUtils';
import { pushNotification, saveCustomArticle, savePortalSettings } from '../services/firestoreService';
import { NEWS_CATEGORIES, PortalSettings, SCHEMA_LIMITS } from '../types';
import { NewsImage } from './NewsImage';

interface PublishNewsModalProps {
  open: boolean;
  settings: PortalSettings;
  onClose: () => void;
  onPublished: (message: string) => void;
}

const PRESET_COVERS = [
  { label: 'مبنى الوزارة', url: FALLBACK_IMAGES.ministry },
  { label: 'لجان الامتحانات', url: FALLBACK_IMAGES.exams },
  { label: 'مدارس STEM', url: FALLBACK_IMAGES.stem },
];

export function PublishNewsModal({
  open,
  settings,
  onClose,
  onPublished,
}: PublishNewsModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('قرارات وبيانات');
  const [source, setSource] = useState('بيان خاص — أخبار التعليم');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState<string>(FALLBACK_IMAGES.ministry);
  const [link, setLink] = useState('');
  const [isPinned, setIsPinned] = useState(true);
  const [isBreaking, setIsBreaking] = useState(false);
  const [sendAlert, setSendAlert] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const articleId = await saveCustomArticle({
        title,
        excerpt: excerpt.trim() || body.trim().slice(0, 180),
        body,
        source,
        category,
        link,
        image,
        status: 'published',
        isBreaking,
        isPinned,
      });

      if (isBreaking) {
        const nextBreaking = [title.trim(), ...settings.breaking.filter((b) => b !== title.trim())].slice(
          0,
          SCHEMA_LIMITS.breakingMaxItems,
        );
        await savePortalSettings({
          breaking: nextBreaking,
          pinnedIds: isPinned
            ? [articleId, ...settings.pinnedIds].slice(0, SCHEMA_LIMITS.pinnedMaxItems)
            : settings.pinnedIds,
          hiddenIds: settings.hiddenIds,
          portalTitle: settings.portalTitle,
          credit: settings.credit,
          contactPhone: settings.contactPhone || '',
          contactEmail: settings.contactEmail || '',
          developerName: settings.developerName || settings.credit,
          developerBio: settings.developerBio || '',
        });
      }

      if (sendAlert) {
        await pushNotification({
          title: title.trim(),
          body: (excerpt.trim() || body.trim() || 'انقر لقراءة التفاصيل الكاملة').slice(0, 260),
          type: isBreaking ? 'breaking' : 'article',
          articleId,
          link: link.trim(),
        });
      }

      setTitle('');
      setExcerpt('');
      setBody('');
      setLink('');
      setIsBreaking(false);
      setIsPinned(true);
      setSendAlert(true);
      onPublished(
        sendAlert
          ? 'تم نشر الخبر في الموقع وإرسال إشعار فوري لكل الزوار.'
          : 'تم نشر الخبر في الموقع بنجاح.',
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر نشر الخبر.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                نشر ومشاركة خبر جديد
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                يُحفظ مباشرة في قاعدة البيانات ويظهر فوراً لكل زوار الموقع
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Form Column */}
          <div className="lg:col-span-7 space-y-4">
            {error && (
              <div className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-bold text-accent">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                عنوان الخبر *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={SCHEMA_LIMITS.articleTitleMax}
                placeholder="مثال: وزارة التعليم تعلن موعد إعلان جدول امتحانات..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-accent focus:bg-white dark:focus:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  القسم
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                >
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  المصدر
                </label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  maxLength={SCHEMA_LIMITS.articleSourceMax}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                ملخص سريع (يظهر تحت العنوان)
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                maxLength={SCHEMA_LIMITS.articleExcerptMax}
                rows={2}
                placeholder="جملة أو جملتين توضح أهم تفاصيل الخبر..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                التفاصيل الكاملة للخبر
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={SCHEMA_LIMITS.articleBodyMax}
                rows={4}
                placeholder="اكتب كامل تفاصيل البيان أو الخبر هنا..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                صورة الغلاف (اختر جاهزة أو الصق رابط)
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {PRESET_COVERS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setImage(preset.url)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                      image === preset.url
                        ? 'bg-accent text-white border-accent'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-accent'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://..."
                dir="ltr"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                رابط مصدر خارجي (اختياري)
              </label>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
                dir="ltr"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {/* Live Preview & Publish Options */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">معاينة شكل الخبر في الموقع</p>
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-700 overflow-hidden relative">
                  <NewsImage
                    src={image}
                    alt={title || 'معاينة'}
                    category={category}
                    className="w-full h-full object-cover"
                  />
                  {isBreaking && (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-accent text-white text-[11px] font-bold">
                      عاجل
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="text-accent font-bold">{category}</span> · {source || 'أخبار التعليم'}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {title.trim() || 'عنوان الخبر سيظهر هنا...'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {excerpt.trim() || body.trim() || 'ملخص الخبر الذي تكتبه سيظهر في البطاقة بهذا الشكل.'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-3 text-xs font-bold text-slate-800 dark:text-slate-100">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span>تثبيت الخبر في السلايدر الرئيسي</span>
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="w-4 h-4 accent-accent"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span>إضافة لشريط عاجل الأحمر</span>
                  <input
                    type="checkbox"
                    checked={isBreaking}
                    onChange={(e) => setIsBreaking(e.target.checked)}
                    className="w-4 h-4 accent-accent"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="inline-flex items-center gap-1.5 text-accent">
                    <BellRing className="w-4 h-4" />
                    إرسال إشعار فوري لكل الزوار
                  </span>
                  <input
                    type="checkbox"
                    checked={sendAlert}
                    onChange={(e) => setSendAlert(e.target.checked)}
                    className="w-4 h-4 accent-accent"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={busy || title.trim().length < SCHEMA_LIMITS.articleTitleMin}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-accent text-white text-sm font-bold hover:bg-accent-dark transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{busy ? 'جاري النشر...' : 'نشر الخبر الآن'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
