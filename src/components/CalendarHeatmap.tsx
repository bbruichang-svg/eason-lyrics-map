'use client';

function getDayId(date: Date) { return date.toISOString().slice(0, 10); }

interface CalendarHeatmapProps {
  checkins: { createdAt: string }[];
}

export default function CalendarHeatmap({ checkins }: CalendarHeatmapProps) {
  const checkedDays = new Set(checkins.map((c) => c.createdAt.slice(0, 10)));

  // 生成最近 16 周的数据（7×16 = 112 格）
  const today = new Date();
  const weeks: { date: Date; checked: boolean }[][] = [];
  let currentWeek: { date: Date; checked: boolean }[] = [];

  // 从今天往前推 111 天
  for (let i = 111; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    currentWeek.push({ date: d, checked: checkedDays.has(getDayId(d)) });
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  const monthLabels: { label: string; weekIndex: number }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, i) => {
    const m = week[0]?.date.getMonth();
    if (m !== undefined && m !== lastMonth) {
      monthLabels.push({ label: `${m + 1}月`, weekIndex: i });
      lastMonth = m;
    }
  });

  const total = checkedDays.size;

  return (
    <div className="rounded-2xl p-4" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
      <div className="flex items-center gap-2 mb-3">
        <span style={{ color: 'var(--primary)' }} className="text-xs font-display">📅 打卡月历</span>
        <span className="text-[10px] ml-auto" style={{ color: 'var(--text-muted)' }}>
          {total} 天有记录
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="flex gap-1" style={{ minWidth: weeks.length * 14 }}>
          {/* Month labels */}
          <div className="flex gap-1 mb-1" style={{ paddingLeft: 28 }}>
            {monthLabels.map((ml) => (
              <span key={ml.weekIndex} className="text-[8px]" style={{ color: 'var(--text-muted)', width: (weeks.length - ml.weekIndex) > 3 ? 42 : 14 * 4 }}>
                {ml.label}
              </span>
            ))}
          </div>

          <div className="flex gap-0.5">
            {/* Day labels column */}
            <div className="flex flex-col gap-0.5 mr-1" style={{ width: 24 }}>
              {['一', '', '三', '', '五', '', ''].map((d, i) => (
                <span key={i} className="text-[8px] leading-[14px]" style={{ color: 'var(--text-muted)', height: 14 }}>{d}</span>
              ))}
            </div>

            {/* Grid */}
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-0.5">
                {week.map((day, di) => (
                  <div
                    key={di}
                    className="rounded-sm transition-all"
                    style={{
                      width: 12,
                      height: 12,
                      background: day.checked ? '#d4b886' : 'var(--border)',
                      opacity: day.checked ? 1 : 0.4,
                    }}
                    title={day.date.toLocaleDateString('zh-CN')}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}