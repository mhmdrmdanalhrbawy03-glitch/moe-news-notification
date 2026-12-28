import { useEffect, useState } from 'react';
import { Check, Copy, FileText, Info, Mail, ShieldCheck, X } from 'lucide-react';

export type SiteInfoTab = 'about' | 'privacy' | 'terms' | 'contact';

interface SiteInfoModalProps {
  open: boolean;
  initialTab: SiteInfoTab;
  portalTitle: string;
  credit: string;
  onClose: () => void;
}

const CONTACT_EMAIL = 'mhmdrmdanalhrbawy03@gmail.com';

const TABS: Array<{ id: SiteInfoTab; label: string; icon: typeof Info }> = [
  { id: 'about', label: 'من نحن', icon: Info },
  { id: 'privacy', label: 'سياسة الخصوصية', icon: ShieldCheck },
  { id: 'terms', label: 'الشروط والأحكام', icon: FileText },
  { id: 'contact', label: 'اتصل بنا', icon: Mail },
];

export function SiteInfoModal({
  open,
  initialTab,
  portalTitle,
  credit,
  onClose,
}: SiteInfoModalProps) {
  const [tab, setTab] = useState<SiteInfoTab>(initialTab);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const displayCredit = credit.trim() || 'محمد رمضان الحرباوي';

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-navy/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-navy text-white px-5 py-4 border-b-2 border-accent flex items-center justify-between shrink-0">
          <h2 className="font-display text-base sm:text-lg font-extrabold">{portalTitle} — معلومات الموقع</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar shrink-0">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent text-white'
                    : 'bg-white dark:bg-slate-900 text-navy dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-accent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {tab === 'about' && (
            <>
              <h3 className="font-display text-lg font-extrabold text-navy dark:text-white">عن {portalTitle}</h3>
              <p>
                {portalTitle} هو منصة إخبارية رقمية مصرية شاملة تتابع لحظة بلحظة أخبار مصر والعالم، الاقتصاد وأسعار العملات والذهب، حالة الطقس للمحافظات، الرياضة، التكنولوجيا، الفن، الصحة، بالإضافة إلى تغطية متخصصة وموسعة لقرارات وزارة التربية والتعليم المصرية والامتحانات والثانوية العامة والبكالوريا.
              </p>
              <p>
                تعتمد المنصة على التحديث التلقائي من كبرى المؤسسات الصحفية المصرية والعربية الموثوقة مع إبراز المصدر الأصلي لكل خبر، وإتاحة أدوات قراءة مريحة تشمل النص الكامل، القراءة الصوتية، الإشعارات الذكية، ومشاركة الأخبار والطقس والأسعار كروابط مصوّرة أو بطاقات PNG جاهزة.
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-bold text-navy dark:text-white">
                تطوير وإدارة المنصة: {displayCredit}
              </div>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h3 className="font-display text-lg font-extrabold text-navy dark:text-white">سياسة الخصوصية</h3>
              <p>
                نحن في {portalTitle} نحترم خصوصية زوارنا ونلتزم بحماية بياناتهم الشخصية. توضح هذه الصفحة كيفية التعامل مع البيانات أثناء تصفح الموقع.
              </p>
              <h4 className="font-bold text-navy dark:text-white">1. التخزين المحلي وملفات تعريف الارتباط (Cookies)</h4>
              <p>
                يستخدم الموقع التخزين المحلي في متصفحك لحفظ تفضيلات القراءة (مثل الوضع الليلي، حجم الخط، المدينة المختارة للطقس، الأقسام المتابَعة، الكلمات المفتاحية، والأخبار المحفوظة للزوار) بهدف تقديم تجربة مخصصة وسريعة.
              </p>
              <h4 className="font-bold text-navy dark:text-white">2. إعلانات Google AdSense</h4>
              <p>
                قد يعرض الموقع إعلانات من خلال خدمة Google AdSense، والتي تستخدم ملفات تعريف الارتباط (بما في ذلك ملف DART من Google) لعرض إعلانات ملائمة للمستخدمين بناءً على زياراتهم لهذا الموقع أو لمواقع أخرى على الإنترنت. يمكنك إدارة أو تعطيل الإعلانات المخصصة في أي وقت عبر إعدادات إعلانات Google.
              </p>
              <h4 className="font-bold text-navy dark:text-white">3. الحسابات والمزامنة</h4>
              <p>
                عند اختيارك تسجيل الدخول عبر Google أو البريد الإلكتروني لمزامنة محفوظاتك أو إضافة تعليقات، تُحفظ بياناتك الأساسية بشكل آمن عبر خدمات Firebase Authentication وFirestore ولا نبيع أو نشارك بياناتك الشخصية مع أي جهة خارجية.
              </p>
            </>
          )}

          {tab === 'terms' && (
            <>
              <h3 className="font-display text-lg font-extrabold text-navy dark:text-white">الشروط والأحكام</h3>
              <p>
                باستخدامك لموقع {portalTitle} فإنك توافق على الشروط التالية:
              </p>
              <ul className="list-disc pr-5 space-y-2">
                <li>تُنسب جميع الأخبار المنقولة تلقائياً إلى مصادرها الصحفية الرسمية الأصلية، وتبقى حقوق الملكية الفكرية محفوظة لأصحابها.</li>
                <li>أسعار الذهب العالمية والعملات المعروضة في شريط الأسعار والمحول هي مؤشرات لحظية استرشادية وقد تختلف قليلاً عن أسعار الصاغة أو البنوك الفعلية عند التنفيذ.</li>
                <li>يُمنع نشر تعليقات مسيئة أو مخالفة للآداب العامة أو تحتوي على روابط ضارة أو إعلانات عشوائية، وتحتفظ الإدارة بحق حذف أي تعليق مخالف.</li>
                <li>نعمل على دقة التحديثات التلقائية باستمرار، ومع ذلك يُنصح بالرجوع للبيانات الرسمية للجهات الحكومية عند اتخاذ قرارات رسمية أو مالية.</li>
              </ul>
            </>
          )}

          {tab === 'contact' && (
            <>
              <h3 className="font-display text-lg font-extrabold text-navy dark:text-white">اتصل بنا</h3>
              <p>
                نسعد دائماً بتلقي مقترحاتكم، استفساراتكم، أو الإبلاغ عن أي خبر أو مشكلة تقنية لتحسين الموقع باستمرار.
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">البريد الإلكتروني للإدارة</p>
                  <p className="text-sm font-extrabold text-navy dark:text-white" dir="ltr">
                    {CONTACT_EMAIL}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold text-navy dark:text-white hover:border-accent inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedEmail ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-dark text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>مراسلة الآن</span>
                  </a>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                بتطوير :- {displayCredit}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
