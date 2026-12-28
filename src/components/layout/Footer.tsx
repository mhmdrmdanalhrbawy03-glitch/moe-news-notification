import { Newspaper, Phone } from 'lucide-react';
import { AppPage } from '../../lib/categoryMeta';
import { NEWS_CATEGORIES } from '../../types';

interface FooterProps {
  portalTitle: string;
  credit: string;
  contactPhone?: string;
  isAdmin: boolean;
  onNavigate: (page: AppPage, category?: string) => void;
}

export function Footer({
  portalTitle,
  credit,
  contactPhone,
  isAdmin,
  onNavigate,
}: FooterProps) {
  const displayCredit = credit.trim() || 'محمد رمضان الحرباوي';
  const cleanPhone = (contactPhone || '').trim();

  return (
    <footer className="bg-stone-100/80 dark:bg-[#161514] text-stone-700 dark:text-stone-300 border-t border-stone-300 dark:border-stone-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-stone-200 dark:border-stone-800">
          {/* Brand */}
          <div className="md:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2.5 text-right cursor-pointer group"
            >
              <span className="w-9 h-9 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 flex items-center justify-center rounded shrink-0 group-hover:bg-accent group-hover:text-white transition-colors">
                <Newspaper className="w-4 h-4" />
              </span>
              <span className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50 group-hover:text-accent transition-colors">
                {portalTitle}
              </span>
            </button>

            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-md">
              بوابة إخبارية مصرية وعالمية شاملة تتابع أخبار مصر والعالم والاقتصاد والرياضة والتكنولوجيا والطقس وأسعار الذهب والعملات، مع تغطية متخصصة لقرارات وزارة التربية والتعليم المصرية.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-stone-900 dark:text-stone-100">
              <span>بتطوير :- {displayCredit}</span>
              {cleanPhone && (
                <>
                  <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">·</span>
                  <a
                    href={`tel:${cleanPhone.replace(/[^\d+]/g, '')}`}
                    dir="ltr"
                    className="inline-flex items-center gap-1 text-stone-700 dark:text-stone-300 hover:text-accent transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-accent" />
                    <span>{cleanPhone}</span>
                  </a>
                </>
              )}
            </div>
          </div>

          {/* Sections */}
          <div className="md:col-span-4 space-y-4">
            <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 pb-2 border-b border-stone-200 dark:border-stone-800">
              أقسام الموقع
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-semibold text-stone-600 dark:text-stone-400">
              {NEWS_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onNavigate('explore', cat)}
                  className="text-right hover:text-accent cursor-pointer transition-colors"
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Institutional & Policy Links (Dedicated Pages) */}
          <div className="md:col-span-3 space-y-4">
            <h3 className="font-display text-sm font-extrabold text-stone-900 dark:text-stone-50 pb-2 border-b border-stone-200 dark:border-stone-800">
              عن المنصة والسياسات
            </h3>
            <div className="flex flex-col items-start gap-2.5 text-xs font-semibold text-stone-600 dark:text-stone-400">
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-accent cursor-pointer transition-colors">
                من نحن
              </button>
              <button type="button" onClick={() => onNavigate('developer')} className="hover:text-accent cursor-pointer transition-colors">
                عن المطور ورقم التواصل
              </button>
              <button type="button" onClick={() => onNavigate('contact')} className="hover:text-accent cursor-pointer transition-colors">
                تواصل معنا
              </button>
              <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-accent cursor-pointer transition-colors">
                سياسة الخصوصية
              </button>
              <button type="button" onClick={() => onNavigate('terms')} className="hover:text-accent cursor-pointer transition-colors">
                سياسة الاستخدام والشروط
              </button>
              <span className="w-full border-t border-stone-200 dark:border-stone-800 my-1" />
              <button type="button" onClick={() => onNavigate('notifications')} className="hover:text-accent cursor-pointer transition-colors">
                مركز الإشعارات والمتابعة
              </button>
              <button type="button" onClick={() => onNavigate('saved')} className="hover:text-accent cursor-pointer transition-colors">
                الأخبار المحفوظة
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="text-accent font-bold hover:underline cursor-pointer transition-colors"
                >
                  لوحة تحكم المالك والرسائل
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <span>جميع الحقوق محفوظة © {new Date().getFullYear()} — {portalTitle}</span>
          <span className="font-semibold text-stone-700 dark:text-stone-300">بتطوير :- {displayCredit}</span>
        </div>
      </div>
    </footer>
  );
}
