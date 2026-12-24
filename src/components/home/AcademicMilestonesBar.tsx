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
    <section className="bg-navy text-white rounded-xl border border-white/10 overflow-hidden shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-3 px-4 py-3 bg-navy-light border-b md:border-b-0 md:border-l border-white/10 flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-gold/20 text-gold flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-xs font-extrabold text-white">أبرز المواعيد الدراسية</p>
            <p className="text-[11px] text-slate-300">خريطة العام 2026 / 2027</p>
          </div>
        </div>
        <div className="md:col-span-9 grid grid-cols-2 lg:grid-cols-4 divide-x divide-x-reverse divide-white/10">
          {upcoming.slice(0, 4).map((item) => (
            <div key={item.label} className="px-4 py-3 flex flex-col justify-center gap-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-bold text-gold tabular-nums">
                  {item.diffDays === 0 ? 'اليوم' : `بعد ${item.diffDays} يوم`}
                </span>
                <span className="text-[10px] text-slate-400">{item.note}</span>
              </div>
              <p className="text-xs font-bold text-white truncate">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
