export type AppPage = 'home' | 'explore' | 'notifications' | 'saved' | 'admin';

export const CATEGORY_META: Record<string, { color: string; desc: string }> = {
  'امتحانات': {
    color: '#d6202b',
    desc: 'جداول الامتحانات، الضوابط، اللجان، والنتائج الرسمية',
  },
  'البكالوريا والثانوية': {
    color: '#6d28d9',
    desc: 'أخبار البكالوريا المصرية والثانوية العامة والشهادة الإعدادية',
  },
  'المعلمون والوظائف': {
    color: '#0b6b4f',
    desc: 'مسابقات التعيين، الترقيات، التدريب، وحقوق المعلمين',
  },
  'قرارات وبيانات': {
    color: '#0f4c81',
    desc: 'القرارات الوزارية والبيانات الرسمية الصادرة عن الوزارة',
  },
  'مدارس ومصروفات': {
    color: '#b45309',
    desc: 'ضوابط المدارس الخاصة والدولية والكتب والمصروفات الدراسية',
  },
  'أنشطة وفعاليات': {
    color: '#a3316b',
    desc: 'المسابقات الطلابية، التكريمات، والفعاليات التربوية',
  },
  'أخبار الوزارة': {
    color: '#334155',
    desc: 'متابعات يومية شاملة لوزارة التربية والتعليم والتعليم الفني',
  },
};

export function getCategoryColor(cat: string): string {
  return CATEGORY_META[cat]?.color || '#d6202b';
}

export function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export const QUICK_TOPICS = [
  'الثانوية العامة',
  'البكالوريا',
  'المعلمين',
  'امتحانات',
  'المدارس الخاصة',
  'STEM',
  'رياض الأطفال',
];
