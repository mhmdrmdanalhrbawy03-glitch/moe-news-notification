import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileCheck2,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { AppPage } from '../../lib/categoryMeta';
import { submitContactMessage } from '../../services/firestoreService';
import { PortalSettings, SCHEMA_LIMITS } from '../../types';

interface InfoPageLayoutProps {
  activePage: 'about' | 'privacy' | 'terms' | 'developer' | 'contact';
  kicker: string;
  title: string;
  lead: string;
  onNavigate: (page: AppPage) => void;
  children: React.ReactNode;
}

const INFO_TABS: Array<{ id: InfoPageLayoutProps['activePage']; label: string }> = [
  { id: 'about', label: 'من نحن' },
  { id: 'privacy', label: 'سياسة الخصوصية' },
  { id: 'terms', label: 'سياسة الاستخدام' },
  { id: 'developer', label: 'عن المطور' },
  { id: 'contact', label: 'تواصل معنا' },
];

function formatWhatsAppHref(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('01') && digits.length === 11) {
    return `https://wa.me/2${digits}`;
  }
  if (digits.startsWith('20')) {
    return `https://wa.me/${digits}`;
  }
  return `https://wa.me/${digits}`;
}

function InfoPageLayout({
  activePage,
  kicker,
  title,
  lead,
  onNavigate,
  children,
}: InfoPageLayoutProps) {
  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-8">
      {/* Top breadcrumb & quick page switcher */}
      <div className="space-y-5 border-b border-stone-300 dark:border-stone-800 pb-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-accent cursor-pointer transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة إلى الصفحة الرئيسية</span>
        </button>

        <div className="space-y-2.5 max-w-3xl">
          <p className="text-xs font-bold tracking-wide text-accent">{kicker}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-stone-900 dark:text-stone-50 leading-tight">
            {title}
          </h1>
          <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 leading-relaxed">
            {lead}
          </p>
        </div>

        <nav className="flex items-center gap-5 overflow-x-auto no-scrollbar pt-2" aria-label="صفحات الموقع">
          {INFO_TABS.map((tab) => {
            const active = tab.id === activePage;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                className={`relative pb-2 text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'font-extrabold text-stone-900 dark:text-stone-50 border-b-2 border-accent'
                    : 'font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div>{children}</div>
    </div>
  );
}

interface SharedPageProps {
  settings: PortalSettings;
  isAdmin?: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenAdminSettings?: () => void;
  onNotifyToast?: (msg: string) => void;
}

export function AboutPage({ settings, onNavigate }: SharedPageProps) {
  const portalTitle = settings.portalTitle || 'أخبار التعليم';
  const developerName = settings.developerName || settings.credit || 'محمد رمضان الحرباوي';

  return (
    <InfoPageLayout
      activePage="about"
      kicker="التعريف بالمنصة"
      title={`من نحن — ${portalTitle}`}
      lead="بوابة إخبارية مصرية وعالمية مستقلة تقدم تغطية لحظية وموثوقة للأخبار المحلية والدولية وأسعار السوق والطقس وقرارات التعليم في تجربة قراءة هادئة وواضحة."
      onNavigate={onNavigate}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <article className="lg:col-span-8 space-y-6 text-sm sm:text-[15px] text-stone-700 dark:text-stone-300 leading-[1.9] max-w-prose">
          <p>
            تأسست منصة <strong className="text-stone-900 dark:text-stone-50">{portalTitle}</strong> بهدف جمع الأخبار المصرية والعالمية والقرارات الرسمية لوزارة التربية والتعليم المصرية في مكان واحد منظم وسريع التصفح، بعيداً عن الضوضاء البصرية أو الإعلانات المزعجة.
          </p>
          <p>
            تعمل المنصة على تحديث الأخبار تلقائياً من أبرز الصحف والوكالات العربية والدولية والمصادر التعليمية الموثوقة، مع إتاحة قراءة المقالات داخل الموقع بخط واضح، وحفظ الأخبار المفضلة، والاستماع الصوتي للأخبار، ومشاركة حالة الطقس وأسعار العملات والذهب لحظياً.
          </p>

          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
              ماذا تغطي المنصة؟
            </h2>
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {[
                { label: 'أخبار مصر والعالم', desc: 'متابعة يومية للأحداث المحلية والإقليمية والدولية من مصادر موثوقة.' },
                { label: 'وزارة التربية والتعليم', desc: 'قرارات وبيانات الوزارة، الجداول، الامتحانات، الثانوية العامة والبكالوريا، وأخبار المعلمين.' },
                { label: 'الاقتصاد والأسواق والطقس', desc: 'أسعار الدولار والعملات والذهب وحالة الطقس الحية للمحافظات مع حاسبة تحويل ومشاركة.' },
                { label: 'الرياضة والتكنولوجيا والمنوعات', desc: 'تغطية شاملة للأهلي والزمالك والمنتخب والذكاء الاصطناعي والصحة والفن والثقافة.' },
              ].map((item) => (
                <li key={item.label} className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                  <span className="sm:col-span-4 font-bold text-stone-900 dark:text-stone-100">{item.label}</span>
                  <span className="sm:col-span-8 text-stone-600 dark:text-stone-400">{item.desc}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <aside className="lg:col-span-4 space-y-6 lg:border-r lg:border-stone-200 dark:lg:border-stone-800 lg:pr-8">
          <div className="space-y-2">
            <p className="text-xs font-bold text-stone-500">التحرير والتطوير</p>
            <p className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
              {developerName}
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              تطوير وتشغيل كامل للمنصة وتحديثها بشكل مستمر لخدمة القراء والطلاب وأولياء الأمور في مصر.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('developer')}
              className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline cursor-pointer pt-1"
            >
              <span>اقرأ المزيد عن المطور</span>
            </button>
          </div>

          <div className="pt-5 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <p className="text-xs font-bold text-stone-500">للاقتراحات أو الاستفسارات</p>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              يسعدنا استقبال ملاحظاتكم وأخباركم ومقترحات التطوير عبر نموذج التواصل المباشر.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold rounded-md hover:bg-accent dark:hover:bg-accent dark:hover:text-white transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>تواصل معنا</span>
            </button>
          </div>
        </aside>
      </div>
    </InfoPageLayout>
  );
}

export function PrivacyPage({ settings, onNavigate }: SharedPageProps) {
  const portalTitle = settings.portalTitle || 'أخبار التعليم';

  return (
    <InfoPageLayout
      activePage="privacy"
      kicker="الخصوصية وحماية البيانات"
      title="سياسة الخصوصية"
      lead={`توضح هذه الصفحة كيف تتعامل منصة ${portalTitle} مع بيانات الزوار وملفات تعريف الارتباط والإعلانات والخدمات الخارجية لضمان الشفافية الكاملة.`}
      onNavigate={onNavigate}
    >
      <article className="space-y-8 text-sm sm:text-[15px] text-stone-700 dark:text-stone-300 leading-[1.9] max-w-3xl">
        <section className="space-y-2.5">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent" />
            <span>1. المعلومات التي نجمعها</span>
          </h2>
          <p>
            يمكنك تصفح الأخبار وحفظها محلياً دون الحاجة لإنشاء حساب. عند اختيار تسجيل الدخول بحساب Google لحفظ الأخبار على السحابة أو إضافة التعليقات، نستخدم فقط البيانات الأساسية (الاسم، البريد الإلكتروني، الصورة الشخصية) عبر خدمة Firebase Authentication الآمنة.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            2. نموذج تواصل معنا
          </h2>
          <p>
            عند إرسال رسالة عبر صفحة «تواصل معنا»، تُحفظ البيانات التي تدخلها (الاسم، رقم الهاتف أو البريد الإلكتروني الاختياري، الموضوع، ونص الرسالة) بسرية تامة داخل قاعدة البيانات ليطّلع عليها مالك الموقع فقط لغرض الرد على استفسارك، ولا تتم مشاركتها أو بيعها لأي طرف ثالث.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            3. الإعلانات وملفات تعريف الارتباط (Google AdSense)
          </h2>
          <p>
            تستخدم هذه المنصة خدمات إعلانية من جهات خارجية، بما في ذلك شركة <strong>Google</strong>، لعرض الإعلانات عند زيارتك للموقع. قد تستخدم Google وشركاؤها ملفات تعريف الارتباط (Cookies) مثل ملف تعريف الارتباط <strong>DART</strong> لعرض إعلانات مخصصة بناءً على زياراتك السابقة لهذا الموقع أو لمواقع أخرى على الإنترنت.
          </p>
          <p>
            يمكنك في أي وقت إدارة تفضيلاتك أو تعطيل الإعلانات المخصصة عبر صفحة إعدادات إعلانات Google. كما نستخدم التخزين المحلي في المتصفح (localStorage) فقط لحفظ تفضيلاتك مثل الوضع الليلي، المدينة المختارة للطقس، الأقسام المتابَعة، والأخبار المحفوظة على جهازك.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            4. الروابط الخارجية ومصادر الأخبار
          </h2>
          <p>
            قد تحتوي المقالات على روابط لمواقع صحفية أو جهات رسمية خارجية. تخضع تلك المواقع لسياسات الخصوصية الخاصة بها ولا تتحمل منصتنا مسؤولية محتواها أو ممارسات جمع البيانات لديها.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            5. التواصل بخصوص الخصوصية
          </h2>
          <p>
            إذا كان لديك أي استفسار حول بياناتك أو رغبة في حذف رسالة أو تعليق خاص بك، يمكنك مراسلتنا مباشرة عبر{' '}
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="text-accent font-bold hover:underline cursor-pointer"
            >
              صفحة تواصل معنا
            </button>
            .
          </p>
        </section>

        <p className="text-xs text-stone-500 pt-4">
          آخر تحديث لسياسة الخصوصية: ديسمبر 2026
        </p>
      </article>
    </InfoPageLayout>
  );
}

export function TermsPage({ settings, onNavigate }: SharedPageProps) {
  const portalTitle = settings.portalTitle || 'أخبار التعليم';

  return (
    <InfoPageLayout
      activePage="terms"
      kicker="القواعد والإرشادات"
      title="سياسة الاستخدام والشروط والأحكام"
      lead={`باستخدامك لمنصة ${portalTitle} فإنك توافق على الضوابط البسيطة التالية لضمان تجربة قراءة محترمة وآمنة للجميع.`}
      onNavigate={onNavigate}
    >
      <article className="space-y-8 text-sm sm:text-[15px] text-stone-700 dark:text-stone-300 leading-[1.9] max-w-3xl">
        <section className="space-y-2.5">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50 inline-flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-accent" />
            <span>1. دقة المحتوى والمصادر</span>
          </h2>
          <p>
            تلتزم المنصة بنسب كل خبر إلى مصدره الأصلي وإتاحة رابط المصدر للتحقق. ورغم حرصنا المستمر على التحديث الفوري، فإن الأخبار والمواعيد الرسمية وأسعار العملات والذهب والطقس تُعرض لأغراض إعلامية ويجب الرجوع للجهات الرسمية والبنوك عند اتخاذ قرارات نهائية.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            2. آداب التعليقات والنقاش
          </h2>
          <p>
            يُمنع نشر أي تعليقات مسيئة أو مضللة أو ترويجية أو تتضمن أخباراً كاذبة أو انتهاكاً لخصوصية الآخرين. وتحتفظ إدارة الموقع بحق إخفاء أو حذف أي تعليق يخالف هذه الضوابط دون إشعار مسبق.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            3. حقوق النشر والملكية الفكرية
          </h2>
          <p>
            تعود حقوق المقالات الإخبارية المنقولة إلى الصحف والوكالات المصدرية المذكورة على كل خبر. أما تصميم المنصة وأدواتها الخاصة والمقالات التحريرية الحصرية فهي مملوكة لإدارة {portalTitle}.
          </p>
        </section>

        <section className="space-y-2.5 pt-6 border-t border-stone-200 dark:border-stone-800">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-stone-900 dark:text-stone-50">
            4. تعديل الشروط واستمرارية الخدمة
          </h2>
          <p>
            قد نقوم بتطوير أو تحديث أجزاء من الموقع أو هذه الشروط من وقت لآخر لمواكبة الميزات الجديدة. ويُعد استمرارك في استخدام المنصة بعد أي تحديث موافقةً على النسخة المحدثة.
          </p>
        </section>

        <p className="text-xs text-stone-500 pt-4">
          آخر تحديث لسياسة الاستخدام: ديسمبر 2026
        </p>
      </article>
    </InfoPageLayout>
  );
}

export function DeveloperPage({
  settings,
  isAdmin,
  onNavigate,
  onOpenAdminSettings,
  onNotifyToast,
}: SharedPageProps) {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const developerName = (settings.developerName || settings.credit || 'محمد رمضان الحرباوي').trim();
  const contactPhone = (settings.contactPhone || '').trim();
  const contactEmail = (settings.contactEmail || '').trim();
  const developerBio = (settings.developerBio || '').trim();
  const whatsappHref = formatWhatsAppHref(contactPhone);

  const handleCopyPhone = async () => {
    if (!contactPhone) return;
    try {
      await navigator.clipboard.writeText(contactPhone);
      setCopiedPhone(true);
      onNotifyToast?.('تم نسخ رقم التواصل.');
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <InfoPageLayout
      activePage="developer"
      kicker="التصميم والتطوير"
      title="عن المطور"
      lead="معلومات عن القائم على تطوير وتشغيل البوابة الإخبارية وقنوات التواصل المباشرة معه."
      onNavigate={onNavigate}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-start gap-4 pb-6 border-b border-stone-200 dark:border-stone-800">
            <div className="w-16 h-16 rounded-full bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 flex items-center justify-center shrink-0">
              <UserRound className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-accent inline-flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" />
                <span>مطور ومؤسس المنصة</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50">
                {developerName}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                المسؤول عن تطوير واجهة الموقع، نظام التحديث التلقائي للأخبار، لوحة التحكم، وتجربة القراءة على الهاتف والحاسوب.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm sm:text-[15px] text-stone-700 dark:text-stone-300 leading-[1.9] max-w-prose">
            {developerBio ? (
              developerBio.split('\n').filter(Boolean).map((para, i) => (
                <p key={i}>{para}</p>
              ))
            ) : (
              <>
                <p>
                  قام <strong>{developerName}</strong> ببناء منصة {settings.portalTitle || 'أخبار التعليم'} لتكون مرجعاً يومياً هادئاً وسريعاً يجمع أخبار مصر والعالم وأهم بيانات وزارة التربية والتعليم المصرية في تجربة عربية متقنة.
                </p>
                <p>
                  تركّز المنصة على بساطة القراءة، مصداقية المصادر، دقة التحديثات الفورية للطقس والذهب والعملات، وسهولة التواصل المباشر مع المطور لتنفيذ أي اقتراح أو تطوير جديد.
                </p>
              </>
            )}
          </div>

          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="text-xs text-stone-500">التخصص</p>
              <p className="font-bold text-stone-900 dark:text-stone-100 mt-0.5">تطوير مواقع ومنصات ويب</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">اللغة والواجهة</p>
              <p className="font-bold text-stone-900 dark:text-stone-100 mt-0.5">عربي RTL · متجاوب</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">الدعم والتواصل</p>
              <p className="font-bold text-stone-900 dark:text-stone-100 mt-0.5">مباشر عبر النموذج</p>
            </div>
          </div>
        </div>

        {/* Contact Details Card */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
              بيانات التواصل المباشر
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              للاستفسارات الفنية، الإعلانات، أو طلبات تطوير المواقع
            </p>
          </div>

          <div className="space-y-4 divide-y divide-stone-200 dark:divide-stone-800">
            <div className="pt-1 space-y-2">
              <p className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-accent" />
                <span>رقم التواصل</span>
              </p>
              {contactPhone ? (
                <div className="space-y-2.5">
                  <a
                    href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                    dir="ltr"
                    className="block font-display text-xl font-extrabold text-stone-900 dark:text-stone-50 hover:text-accent text-right tabular-nums"
                  >
                    {contactPhone}
                  </a>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 rounded-md text-xs font-bold hover:bg-accent dark:hover:bg-accent dark:hover:text-white transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </a>
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 rounded-md text-xs font-bold hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyPhone()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 rounded-md text-xs font-bold hover:border-stone-900 dark:hover:border-stone-300 cursor-pointer transition-colors"
                    >
                      {copiedPhone ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPhone ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    لم يتم إضافة رقم الهاتف العام بعد. يمكنك إرسال رسالتك مباشرة عبر نموذج تواصل معنا وسيتواصل معك المطور.
                  </p>
                  {isAdmin && onOpenAdminSettings && (
                    <button
                      type="button"
                      onClick={onOpenAdminSettings}
                      className="text-xs font-bold text-accent hover:underline cursor-pointer"
                    >
                      أضف رقم التواصل الآن من لوحة التحكم ←
                    </button>
                  )}
                </div>
              )}
            </div>

            {contactEmail && (
              <div className="pt-4 space-y-1.5">
                <p className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-accent" />
                  <span>البريد الإلكتروني</span>
                </p>
                <a
                  href={`mailto:${contactEmail}`}
                  dir="ltr"
                  className="block text-sm font-bold text-stone-900 dark:text-stone-100 hover:text-accent text-right break-all"
                >
                  {contactEmail}
                </a>
              </div>
            )}

            <div className="pt-4">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="w-full h-11 rounded-md bg-accent text-white text-sm font-bold hover:opacity-90 cursor-pointer inline-flex items-center justify-center gap-2 transition-opacity"
              >
                <Send className="w-4 h-4" />
                <span>أرسل رسالة عبر تواصل معنا</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </InfoPageLayout>
  );
}

export function ContactPage({ settings, onNavigate, onNotifyToast }: SharedPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const contactPhone = (settings.contactPhone || '').trim();
  const contactEmail = (settings.contactEmail || '').trim();
  const developerName = (settings.developerName || settings.credit || 'محمد رمضان الحرباوي').trim();
  const whatsappHref = formatWhatsAppHref(contactPhone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('يرجى إدخال الاسم الكامل (حرفين على الأقل).');
      return;
    }
    if (message.trim().length < SCHEMA_LIMITS.contactMessageMin) {
      setError('يرجى كتابة رسالتك بالتفصيل (5 أحرف على الأقل).');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, phone, email, subject, message });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setSubject('');
      setMessage('');
      onNotifyToast?.('تم إرسال رسالتك بنجاح إلى إدارة الموقع.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة، حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <InfoPageLayout
      activePage="contact"
      kicker="يسعدنا تواصلك"
      title="تواصل معنا"
      lead="أرسل اقتراحك أو استفسارك أو طلبك عبر النموذج التالي، وستصل رسالتك مباشرة إلى لوحة تحكم إدارة الموقع."
      onNavigate={onNavigate}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Form Column */}
        <div className="lg:col-span-7">
          {submitted ? (
            <div className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
                وصلت رسالتك بنجاح
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
                شكراً لتواصلك معنا. تم حفظ رسالتك داخل لوحة تحكم الإدارة وسنقوم بمراجعتها والرد عليك في أقرب وقت.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-xs font-bold hover:bg-accent dark:hover:bg-accent dark:hover:text-white cursor-pointer transition-colors"
              >
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-[#1a1918] border border-stone-200 dark:border-stone-800 rounded-lg p-6 sm:p-8 space-y-5"
            >
              <div className="space-y-1 pb-3 border-b border-stone-200 dark:border-stone-800">
                <h2 className="font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
                  نموذج تواصل معنا
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  الحقول المطلوبة: الاسم ونص الرسالة
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-bold text-accent">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                    الاسم الكامل <span className="text-accent">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.displayNameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="اكتب اسمك"
                    className="w-full h-11 rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-phone" className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                    رقم الهاتف / واتساب
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    dir="ltr"
                    maxLength={SCHEMA_LIMITS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-11 rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-accent text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                    البريد الإلكتروني <span className="text-stone-400 font-normal">(اختياري)</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    dir="ltr"
                    maxLength={SCHEMA_LIMITS.emailMax}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-accent text-right"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-subject" className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                    الموضوع
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    maxLength={SCHEMA_LIMITS.contactSubjectMax}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="اقتراح، إبلاغ عن خبر، إعلان..."
                    className="w-full h-11 rounded-md border border-stone-300 dark:border-stone-700 bg-transparent px-3.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                  الرسالة <span className="text-accent">*</span>
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  maxLength={SCHEMA_LIMITS.contactMessageMax}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب تفاصيل رسالتك هنا..."
                  className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-transparent p-3.5 text-sm leading-relaxed text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-accent"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-8 h-11 rounded-md bg-accent text-white text-sm font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-2 transition-opacity"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري الإرسال...' : 'إرسال الرسالة'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Direct Info Column */}
        <aside className="lg:col-span-5 space-y-6 lg:border-r lg:border-stone-200 dark:lg:border-stone-800 lg:pr-8">
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
              قنوات التواصل المباشرة
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              تُدار المنصة بواسطة <strong>{developerName}</strong>
            </p>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            <div className="py-4 space-y-1.5">
              <p className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-accent" />
                <span>رقم الهاتف</span>
              </p>
              {contactPhone ? (
                <div className="space-y-2">
                  <a
                    href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                    dir="ltr"
                    className="block font-display text-lg font-extrabold text-stone-900 dark:text-stone-50 hover:text-accent text-right tabular-nums"
                  >
                    {contactPhone}
                  </a>
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>مراسلة عبر واتساب</span>
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  استخدم النموذج المقابل وسيتم الرد عليك مباشرة.
                </p>
              )}
            </div>

            {contactEmail && (
              <div className="py-4 space-y-1.5">
                <p className="text-xs font-bold text-stone-500 inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-accent" />
                  <span>البريد الإلكتروني</span>
                </p>
                <a
                  href={`mailto:${contactEmail}`}
                  dir="ltr"
                  className="block text-sm font-bold text-stone-900 dark:text-stone-100 hover:text-accent text-right break-all"
                >
                  {contactEmail}
                </a>
              </div>
            )}

            <div className="py-4 space-y-1.5">
              <p className="text-xs font-bold text-stone-500">روابط سريعة</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onNavigate('developer')}
                  className="text-stone-700 dark:text-stone-300 hover:text-accent cursor-pointer"
                >
                  عن المطور
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="text-stone-700 dark:text-stone-300 hover:text-accent cursor-pointer"
                >
                  من نحن
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="text-stone-700 dark:text-stone-300 hover:text-accent cursor-pointer"
                >
                  سياسة الخصوصية
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </InfoPageLayout>
  );
}
