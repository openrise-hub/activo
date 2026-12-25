"use client";

import type { DailySalesPoint } from "@/lib/domain/dashboard";
import { formatMoneyCents } from "@/lib/domain/money";

interface SalesMarginChartProps {
  readonly series: readonly DailySalesPoint[];
  readonly currency: string;
}

export function SalesMarginChart({ series, currency }: SalesMarginChartProps) {
  const maxCents = Math.max(
    100,
    ...series.map((point) => Math.max(point.salesCents, point.cogsCents))
  );
  const totalSales = series.reduce((sum, p) => sum + p.salesCents, 0);
  const totalCogs = series.reduce((sum, p) => sum + p.cogsCents, 0);

  return (
    <section aria-labelledby="sales-chart-heading" className="activo-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="sales-chart-heading" className="text-sm font-semibold">
            7-Day Sales &amp; FIFO COGS
          </h2>
          <p className="mt-0.5 flex flex-wrap gap-x-3 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
            <span>Sales {formatMoneyCents(totalSales, currency)}</span>
            <span>COGS {formatMoneyCents(totalCogs, currency)}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-xs bg-[var(--accent-primary)]"
            />
            Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-xs bg-[var(--border-strong)]"
            />
            FIFO COGS
          </span>
        </div>
      </div>

      <svg
        role="img"
        aria-label="7-day bar chart comparing daily sales and FIFO cost of goods sold"
        viewBox="0 0 420 150"
        className="mt-4 h-38 w-full"
      >
        <line
          x1="8"
          y1="122"
          x2="412"
          y2="122"
          stroke="var(--border-subtle)"
          strokeWidth="1"
        />
        {series.map((point, index) => {
          const groupX = 16 + index * 56;
          const salesH = Math.max(2, Math.round((point.salesCents / maxCents) * 102));
          const cogsH = Math.max(2, Math.round((point.cogsCents / maxCents) * 102));
          return (
            <g key={point.dayKey}>
              <rect
                x={groupX}
                y={122 - salesH}
                width="16"
                height={salesH}
                rx="3"
                fill="var(--accent-primary)"
              />
              <rect
                x={groupX + 20}
                y={122 - cogsH}
                width="16"
                height={cogsH}
                rx="3"
                fill="var(--border-strong)"
              />
              <text
                x={groupX + 18}
                y="140"
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="10"
                fontFamily="var(--ui-font-mono)"
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
