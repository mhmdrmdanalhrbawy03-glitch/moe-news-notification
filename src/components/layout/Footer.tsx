import { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { AppPage } from '../../lib/categoryMeta';
import { NEWS_CATEGORIES } from '../../types';
import { SiteInfoModal, SiteInfoTab } from './SiteInfoModal';

interface FooterProps {
  portalTitle: string;
  credit: string;
  isAdmin: boolean;
  onNavigate: (page: AppPage, category?: string) => void;
}

export function Footer({ portalTitle, credit, isAdmin, onNavigate }: FooterProps) {
  const displayCredit = credit.trim() || 'محمد رمضان الحرباوي';
  const [infoTab, setInfoTab] = useState<SiteInfoTab | null>(null);

  return (
    <>
      <footer className="bg-navy text-slate-200 border-t-[3px] border-accent mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-9 border-b border-white/10">
            {/* Brand */}
            <div className="md:col-span-5 space-y-4">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex items-center gap-3 text-right cursor-pointer group"
              >
                <span className="w-10 h-10 bg-accent text-white flex items-center justify-center rounded-lg shrink-0 shadow-lg shadow-accent/25">
                  <Newspaper className="w-5 h-5" />
                </span>
                <span className="font-display text-2xl font-extrabold text-white group-hover:text-red-300 transition-colors">
                  {portalTitle}
                </span>
              </button>

              <p className="text-sm text-slate-300/90 leading-relaxed max-w-md">
                بوابة إخبارية مصرية وعالمية شاملة تتابع أخبار مصر والعالم والاقتصاد والرياضة والتكنولوجيا والطقس وأسعار الذهب والعملات، مع تغطية متخصصة لقرارات وزارة التربية والتعليم المصرية.
              </p>

              <div className="pt-1">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-navy-light border border-white/15 text-sm font-bold text-white">
                  <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                  <span>بتطوير :- {displayCredit}</span>
                </div>
              </div>
            </div>

            {/* Sections */}
            <div className="md:col-span-4 space-y-4">
              <h3 className="font-display text-sm font-extrabold text-white flex items-center gap-2">
                <span className="w-1 h-4 bg-accent rounded-full inline-block" />
                أقسام الموقع
              </h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-semibold text-slate-300">
                {NEWS_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onNavigate('explore', cat)}
                    className="text-right hover:text-white hover:translate-x-[-2px] cursor-pointer transition-all"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick links */}
            <div className="md:col-span-3 space-y-4">
              <h3 className="font-display text-sm font-extrabold text-white flex items-center gap-2">
                <span className="w-1 h-4 bg-accent rounded-full inline-block" />
                روابط ومعلومات
              </h3>
              <div className="flex flex-col items-start gap-2.5 text-xs font-semibold text-slate-300">
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-white cursor-pointer transition-colors">
                  الصفحة الرئيسية
                </button>
                <button type="button" onClick={() => onNavigate('explore', 'all')} className="hover:text-white cursor-pointer transition-colors">
                  الأقسام والأرشيف
                </button>
                <button type="button" onClick={() => onNavigate('notifications')} className="hover:text-white cursor-pointer transition-colors">
                  مركز الإشعارات والمتابعة
                </button>
                <button type="button" onClick={() => onNavigate('saved')} className="hover:text-white cursor-pointer transition-colors">
                  الأخبار المحفوظة
                </button>
                <button type="button" onClick={() => setInfoTab('about')} className="hover:text-white cursor-pointer transition-colors">
                  من نحن
                </button>
                <button type="button" onClick={() => setInfoTab('privacy')} className="hover:text-white cursor-pointer transition-colors">
                  سياسة الخصوصية
                </button>
                <button type="button" onClick={() => setInfoTab('terms')} className="hover:text-white cursor-pointer transition-colors">
                  الشروط والأحكام
                </button>
                <button type="button" onClick={() => setInfoTab('contact')} className="hover:text-white cursor-pointer transition-colors">
                  اتصل بنا
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="text-red-300 font-bold hover:text-white cursor-pointer transition-colors"
                  >
                    لوحة تحكم المالك والإحصائيات
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>جميع الحقوق محفوظة © {new Date().getFullYear()} — {portalTitle}</span>
            <span className="font-semibold text-slate-300">بتطوير :- {displayCredit}</span>
          </div>
        </div>
      </footer>

      <SiteInfoModal
        open={infoTab !== null}
        initialTab={infoTab || 'about'}
        portalTitle={portalTitle}
        credit={displayCredit}
        onClose={() => setInfoTab(null)}
      />
    </>
  );
}
