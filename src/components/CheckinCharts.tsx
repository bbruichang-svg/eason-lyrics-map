'use client';

interface CheckinChartsProps {
  checkins: { createdAt: string; checkType: string }[];
  locations: { city: string; country: string }[];
}

/** 月度打卡趋势折线图（Canvas 绘制） */
function TrendChart({ checkins, startMonth }: { checkins: { createdAt: string }[]; startMonth: Date }) {
  // 按月份分组
  const months: { label: string; count: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(startMonth);
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${d.getMonth() + 1}月`;
    const count = checkins.filter((c) => c.createdAt.startsWith(key)).length;
    months.push({ label, count });
  }

  const maxCount = Math.max(...months.map((m) => m.count), 1);
  const W = 280, H = 100, PAD = 20;
  const stepX = (W - PAD * 2) / (months.length - 1 || 1);

  const points = months.map((m, i) => ({
    x: PAD + i * stepX,
    y: H - 10 - ((m.count / maxCount) * (H - 30)),
    label: m.label,
    count: m.count,
  }));

  const pathD = points.map((p, i) =>
    i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`
  ).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 100 }}>
      {/* Grid lines */}
      {[0, 0.5, 1].map((ratio) => {
        const y = H - 10 - ratio * (H - 30);
        return (
          <g key={ratio}>
            <line x1={PAD} y1={y} x2={W - PAD} y2={y} stroke="rgba(236,227,211,0.06)" strokeWidth="1" />
            <text x={PAD - 4} y={y + 2.5} textAnchor="end" fill="#7a7166" fontSize="7">{Math.round(maxCount * ratio)}</text>
          </g>
        );
      })}
      {/* Line */}
      <path d={pathD} fill="none" stroke="#d4b886" strokeWidth="1.5" strokeLinejoin="round" opacity="0.7" />
      {/* Dots */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="3" fill="#d4b886" opacity="0.9" />
          <text x={p.x} y={H - 2} textAnchor="middle" fill="#7a7166" fontSize="7">{p.label}</text>
          {p.count > 0 && (
            <text x={p.x} y={p.y - 6} textAnchor="middle" fill="#ece3d3" fontSize="7" fontWeight="600">{p.count}</text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** 地区分布饼图（Canvas 绘制） */
function PieChart({ locations }: { locations: { country: string }[] }) {
  const counts = new Map<string, number>();
  locations.forEach((l) => counts.set(l.country, (counts.get(l.country) || 0) + 1));
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, [, c]) => s + c, 0);
  if (total === 0) return null;

  const COLORS = ['#d4b886', '#5b8fa8', '#b5788e', '#b54b4b', '#6b9e7a', '#c4a86a', '#8B6F4E', '#7a7166'];
  const R = 45, CX = 60, CY = 60;

  const slices = sorted.map(([name, count], i) => {
    const angle = (count / total) * Math.PI * 2;
    // 计算累计角度：前 i 项的总和
    const cumulative = sorted.slice(0, i).reduce((sum, [, c]) => sum + (c / total) * Math.PI * 2, 0);
    const startAngle = -Math.PI / 2 + cumulative;
    const endAngle = startAngle + angle;

    const x1 = CX + R * Math.cos(startAngle);
    const y1 = CY + R * Math.sin(startAngle);
    const x2 = CX + R * Math.cos(endAngle);
    const y2 = CY + R * Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;

    const path = count === total
      ? `M${CX},${CY - R}A${R},${R} 0 1,1 ${CX - 0.01},${CY - R}Z`
      : `M${CX},${CY}L${x1},${y1}A${R},${R} 0 ${largeArc},1 ${x2},${y2}Z`;

    return { name, count, color: COLORS[i % COLORS.length], path, percent: Math.round((count / total) * 100) };
  });

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
        {slices.map((s, i) => (
          <path key={i} d={s.path} fill={s.color} opacity="0.85" stroke="var(--bg-base)" strokeWidth="1" />
        ))}
      </svg>
      <div className="flex-1 min-w-0 space-y-1">
        {slices.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-[10px]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="truncate" style={{ color: 'var(--text-secondary)' }}>{s.name}</span>
            <span className="ml-auto" style={{ color: 'var(--text-muted)' }}>{s.percent}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CheckinCharts({ checkins, locations }: CheckinChartsProps) {
  const startMonth = new Date();
  startMonth.setMonth(startMonth.getMonth() - 5);

  return (
    <div className="space-y-3">
      {/* 月度趋势 */}
      <div className="rounded-2xl p-4" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
        <div className="flex items-center gap-2 mb-2">
          <span style={{ color: 'var(--primary)' }} className="text-xs font-display">📈 月度趋势</span>
          <span className="text-[10px] ml-auto" style={{ color: 'var(--text-muted)' }}>近6个月</span>
        </div>
        <TrendChart checkins={checkins} startMonth={startMonth} />
      </div>

      {/* 地区分布 */}
      <div className="rounded-2xl p-4" style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
        <div className="flex items-center gap-2 mb-2">
          <span style={{ color: 'var(--primary)' }} className="text-xs font-display">🌍 地区分布</span>
        </div>
        {locations.length === 0 ? (
          <p className="text-xs text-center py-4" style={{ color: 'var(--text-muted)' }}>暂无数据</p>
        ) : (
          <PieChart locations={locations} />
        )}
      </div>
    </div>
  );
}