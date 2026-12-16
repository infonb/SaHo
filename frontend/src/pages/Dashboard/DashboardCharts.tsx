import { useEffect, useMemo, useRef, useState } from 'react';
import type { DashboardData } from '../../types';

export const formatNumber = (value: number) => new Intl.NumberFormat('en-IN').format(value);

export const formatPercent = (value: number, total: number) =>
  total > 0 ? `${Math.round((value / total) * 100)}%` : '0%';

/* ---------- Year-wise grouped bar chart ---------- */

type YearRow = DashboardData['yearlyStudentData'][number];

const CHART_HEIGHT = 260;
const MARGIN = { top: 28, right: 8, bottom: 30, left: 40 };

function niceStep(rough: number) {
  const exponent = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * exponent;
}

function topRoundedBar(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return '';
  const radius = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + w - radius}Q${x + w},${y} ${x + w},${y + radius}V${y + h}Z`;
}

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function YearChart({ data }: { data: YearRow[] }) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const { ticks, top } = useMemo(() => {
    const max = Math.max(1, ...data.flatMap((row) => [row.boysCount ?? 0, row.girlsCount ?? 0]));
    const step = niceStep(Math.max(1, max / 4));
    const ceiling = Math.ceil(max / step) * step;
    return {
      top: ceiling,
      ticks: Array.from({ length: Math.round(ceiling / step) + 1 }, (_, i) => i * step),
    };
  }, [data]);

  const plotW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotH = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const groupW = data.length ? plotW / data.length : 0;
  const barW = Math.max(6, Math.min(32, groupW * 0.26));
  const barGap = 3;
  const yOf = (value: number) => MARGIN.top + plotH - (value / top) * plotH;
  const showTotals = data.length <= 10;

  const activeRow = active !== null ? data[active] : null;
  const activeCenter = active !== null ? MARGIN.left + groupW * active + groupW / 2 : 0;

  // Highlight hugs the bar pair (plus its total label) instead of the whole slot.
  const bandW = Math.min(Math.max(0, groupW - 8), barW * 2 + barGap + 36);

  // Tooltip sits beside the bars, on whichever side has room, so it never covers them.
  const TOOLTIP_W = 150;
  const TOOLTIP_GAP = 14;
  const tooltipPos = (() => {
    if (!activeRow) return { left: 0, top: 0 };
    const half = bandW / 2;
    const rightSide = activeCenter + half + TOOLTIP_GAP;
    const left =
      rightSide + TOOLTIP_W <= width ? rightSide : Math.max(0, activeCenter - half - TOOLTIP_GAP - TOOLTIP_W);
    const barsTop = Math.min(yOf(activeRow.boysCount ?? 0), yOf(activeRow.girlsCount ?? 0));
    const top = Math.min(Math.max(4, barsTop - 24), CHART_HEIGHT - MARGIN.bottom - 110);
    return { left, top };
  })();

  return (
    <div className="db-yearChart" ref={wrapRef} onMouseLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={CHART_HEIGHT} role="img" aria-label="Students enrolled per year, by gender">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                className={tick === 0 ? 'db-axisBase' : 'db-gridLine'}
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={yOf(tick)}
                y2={yOf(tick)}
              />
              <text className="db-axisText" x={MARGIN.left - 10} y={yOf(tick) + 4} textAnchor="end">
                {formatNumber(tick)}
              </text>
            </g>
          ))}

          {data.map((row, index) => {
            const boys = row.boysCount ?? 0;
            const girls = row.girlsCount ?? 0;
            const total = row.totalStudents ?? boys + girls;
            const center = MARGIN.left + groupW * index + groupW / 2;
            const boysX = center - barW - barGap / 2;
            const girlsX = center + barGap / 2;
            const groupTop = Math.min(yOf(boys), yOf(girls));
            return (
              <g key={row.year}>
                {active === index && (
                  <rect
                    className="db-hoverBand"
                    x={center - bandW / 2}
                    y={showTotals ? groupTop - 28 : groupTop - 8}
                    width={bandW}
                    height={yOf(0) - (showTotals ? groupTop - 28 : groupTop - 8)}
                    rx={8}
                  />
                )}
                <path className="db-bar boys" d={topRoundedBar(boysX, yOf(boys), barW, yOf(0) - yOf(boys))} />
                <path className="db-bar girls" d={topRoundedBar(girlsX, yOf(girls), barW, yOf(0) - yOf(girls))} />
                {showTotals && (
                  <text className="db-barTotal" x={center} y={groupTop - 8} textAnchor="middle">
                    {formatNumber(total)}
                  </text>
                )}
                <text className="db-axisText" x={center} y={CHART_HEIGHT - 8} textAnchor="middle">
                  {row.year}
                </text>
                <rect
                  className="db-hitArea"
                  x={MARGIN.left + groupW * index}
                  y={0}
                  width={groupW}
                  height={CHART_HEIGHT}
                  tabIndex={0}
                  aria-label={`${row.year}: ${boys} boys, ${girls} girls, ${total} total`}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                />
              </g>
            );
          })}
        </svg>
      )}

      {activeRow && (
        <div
          className="db-tooltip"
          style={{ left: tooltipPos.left, top: tooltipPos.top, width: TOOLTIP_W }}
          role="status"
        >
          <strong>{activeRow.year}</strong>
          <span>
            <i className="db-dot boys" />
            Boys<b>{formatNumber(activeRow.boysCount ?? 0)}</b>
          </span>
          <span>
            <i className="db-dot girls" />
            Girls<b>{formatNumber(activeRow.girlsCount ?? 0)}</b>
          </span>
          <span className="db-tooltipTotal">
            Total<b>{formatNumber(activeRow.totalStudents ?? 0)}</b>
          </span>
        </div>
      )}

      {/* Hidden on a wrapper: tables ignore the 1px box and would widen the page on phones. */}
      <div className="ui-srOnly">
        <table>
          <caption>Students per year</caption>
          <thead>
            <tr>
              <th>Year</th>
              <th>Boys</th>
              <th>Girls</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.year}>
                <td>{row.year}</td>
                <td>{row.boysCount}</td>
                <td>{row.girlsCount}</td>
                <td>{row.totalStudents}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Horizontal bar list (single series) ---------- */

export interface BarListItem {
  label: string;
  value: number;
}

export function BarList({ items, total }: { items: BarListItem[]; total: number }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="db-barList">
      {items.map((item) => (
        <li key={item.label} title={`${item.label}: ${formatNumber(item.value)} students`}>
          <div className="db-barListHead">
            <span className="db-barListLabel">{item.label}</span>
            <span className="db-barListValue">
              {formatNumber(item.value)}
              <small>{formatPercent(item.value, total)}</small>
            </span>
          </div>
          <div className="db-barTrack" aria-hidden="true">
            <div className="db-barFill" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
