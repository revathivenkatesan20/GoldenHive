import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '../../api';

export type SalesPeriod = 'daily' | 'weekly' | 'monthly';

interface DataPoint {
  label: string;
  revenue: number;
  orders: number;
}

interface SalesPerformanceChartProps {
  period: SalesPeriod;
  onPeriodChange: (period: SalesPeriod) => void;
  data: DataPoint[];
}

interface TooltipPayloadItem {
  payload?: DataPoint;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#F3EBDD]/15 bg-[#013230] px-3.5 py-2.5 text-[#F3EBDD] shadow-xl">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF6A1F]">
        {pt.label}
      </p>
      <p className="mt-1 font-mono text-base font-bold tabular-nums">
        {formatINR(pt.revenue)}
      </p>
      <p className="mt-0.5 text-[11px] text-[#F3EBDD]/78">
        {pt.orders} {pt.orders === 1 ? 'order' : 'orders'}
      </p>
    </div>
  );
}

function formatAxisINR(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return `₹${value}`;
}

export function SalesPerformanceChart({
  period,
  onPeriodChange,
  data,
}: SalesPerformanceChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const periodRevenue = data.reduce((sum, pt) => sum + pt.revenue, 0);
  const periodOrders = data.reduce((sum, pt) => sum + pt.orders, 0);

  return (
    <section
      aria-label="Sales performance"
      className="rounded-2xl border border-[#013230]/12 bg-[#FAF6EE] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#013230] sm:text-2xl">
            Sales Performance
          </h2>
          <p className="mt-0.5 text-xs text-[#013230]/65">
            {period.charAt(0).toUpperCase() + period.slice(1)} revenue:{' '}
            <span className="font-mono font-semibold text-[#013230] tabular-nums">
              {formatINR(periodRevenue)}
            </span>{' '}
            ·{' '}
            <span className="font-mono font-semibold text-[#FF6A1F] tabular-nums">
              {periodOrders} {periodOrders === 1 ? 'order' : 'orders'}
            </span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sales timeframe"
          className="no-print inline-flex gap-1 rounded-xl bg-[#EAE0CE] p-1"
        >
          {(['daily', 'weekly', 'monthly'] as SalesPeriod[]).map((p) => {
            const active = period === p;
            return (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setHoveredIndex(null);
                  onPeriodChange(p);
                }}
                className={`h-8 rounded-lg px-3 text-xs font-semibold capitalize transition-colors ${
                  active
                    ? 'bg-[#013230] text-[#F3EBDD] shadow-sm'
                    : 'text-[#013230]/75 hover:text-[#013230]'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 h-[270px] w-full sm:h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            key={period}
            data={data}
            margin={{ top: 10, right: 8, left: -12, bottom: 2 }}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              <linearGradient id="ghTealBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#013230" stopOpacity={1} />
                <stop offset="100%" stopColor="#05423F" stopOpacity={0.82} />
              </linearGradient>
              <linearGradient id="ghOrangeBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF6A1F" stopOpacity={1} />
                <stop offset="100%" stopColor="#E25711" stopOpacity={0.88} />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="#013230"
              strokeOpacity={0.1}
              strokeDasharray="4 4"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#013230', fontSize: 11, fontWeight: 500 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={formatAxisINR}
              tick={{ fill: '#013230', fontSize: 11, opacity: 0.65 }}
              width={62}
            />
            <Tooltip
              cursor={{ fill: '#013230', fillOpacity: 0.05, radius: 8 }}
              content={<CustomTooltip />}
            />
            <Bar
              dataKey="revenue"
              radius={[8, 8, 2, 2]}
              maxBarSize={48}
              isAnimationActive
              animationDuration={620}
              animationEasing="ease-out"
              onMouseEnter={(_, idx) => setHoveredIndex(idx)}
            >
              {data.map((entry, idx) => (
                <Cell
                  key={`${entry.label}-${idx}`}
                  fill={hoveredIndex === idx ? 'url(#ghOrangeBar)' : 'url(#ghTealBar)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
