import { CalendarClock } from 'lucide-react';

interface Milestone {
  label: string;
  target: string;
  note: string;
}

const MILESTONES: Milestone[] = [
  { label: 'امتحانات الشهادة الإعدادية', target: '2027-01-14T08:00:00+02:00', note: '14 يناير' },
  { label: 'إجازة نصف العام الدراسي', target: '2027-01-23T08:00:00+02:00', note: '23 يناير' },
  { label: 'بداية الفصل الدراسي الثاني', target: '2027-02-06T08:00:00+02:00', note: '6 فبراير' },
  { label: 'امتحانات الثانوية العامة', target: '2027-06-12T08:00:00+02:00', note: 'يونيو 2027' },
];

export function AcademicMilestonesBar() {
  const now = Date.now();
  const upcoming = MILESTONES.map((m) => {
    const diffDays = Math.ceil((new Date(m.target).getTime() - now) / (1000 * 60 * 60 * 24));
    return { ...m, diffDays };
  }).filter((m) => m.diffDays >= 0);

  if (upcoming.length === 0) return null;

  return (
    <section className="border-y border-stone-300 dark:border-stone-800 py-3.5">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-3 flex items-center gap-2.5">
          <CalendarClock className="w-4 h-4 text-accent shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-xs font-extrabold text-stone-900 dark:text-stone-100">أبرز المواعيد الدراسية</p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">خريطة العام 2026 / 2027</p>
          </div>
        </div>
        <div className="md:col-span-9 grid grid-cols-2 lg:grid-cols-4 gap-4 md:divide-x md:divide-x-reverse md:divide-stone-200 dark:md:divide-stone-800">
          {upcoming.slice(0, 4).map((item) => (
            <div key={item.label} className="md:pr-4 first:pr-0 flex flex-col justify-center gap-0.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-bold text-accent tabular-nums">
                  {item.diffDays === 0 ? 'اليوم' : `بعد ${item.diffDays} يوم`}
                </span>
                <span className="text-stone-500 dark:text-stone-400">{item.note}</span>
              </div>
              <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
