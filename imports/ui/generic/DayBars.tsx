import React, { useState } from 'react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

import { styled } from '/stitches.config';

export interface DayCount {
  // YYYY-MM-DD; the first day when the bar is a week
  day: string;
  views: number;
  visitors: number;
}

const Plot = styled('div', {
  alignItems: 'flex-end',
  borderBottom: '1px solid var(--cocoso-linje)',
  display: 'flex',
  gap: '2px',
  height: '96px',
});

// The whole column is the hover target, not only the bar in it
const Column = styled('div', {
  alignItems: 'flex-end',
  display: 'flex',
  flex: '1 1 0',
  height: '100%',
  minWidth: 0,
  '&:hover > div, &:focus-visible > div': { opacity: 1 },
  '&:focus-visible': {
    outline: '2px solid var(--cocoso-colors-theme-700)',
    outlineOffset: '1px',
  },
});

const Bar = styled('div', {
  backgroundColor: 'var(--cocoso-colors-theme-700)',
  borderRadius: '4px 4px 0 0',
  opacity: 0.75,
  width: '100%',
});

const Line = styled('div', {
  color: 'var(--cocoso-mylla-soft)',
  display: 'flex',
  fontSize: '0.8rem',
  justifyContent: 'space-between',
  marginTop: '0.35rem',
});

const Readout = styled('p', {
  fontSize: '0.875rem',
  margin: '0 0 0.5rem',
  minHeight: '1.3em',
});

// Days added up week by week, for periods too long for a bar a day
export function byWeek(rows: DayCount[]): DayCount[] {
  const weeks: DayCount[] = [];
  rows.forEach((row, index) => {
    if (index % 7 === 0) {
      weeks.push({ ...row });
    } else {
      const week = weeks[weeks.length - 1];
      week.views += row.views;
      week.visitors += row.visitors;
    }
  });
  return weeks;
}

interface DayBarsProps {
  rows: DayCount[];
  // Each bar is a week starting on its day
  weekly?: boolean;
}

// Views over time, a bar a day (or week): point at a bar, or tab to it, to
// read its numbers above the chart.
export default function DayBars({ rows, weekly }: DayBarsProps) {
  const [t, i18n] = useTranslation('common');
  const [chosen, setChosen] = useState<number | null>(null);
  const top = Math.max(...rows.map((row) => row.views), 1);
  const date = (day: string, format: string) =>
    dayjs(day).locale(i18n.language).format(format);
  const describe = (row: DayCount) =>
    `${t(weekly ? 'stats.weekOf' : 'stats.day', {
      date: date(row.day, weekly ? 'D MMM' : 'dddd D MMM'),
    })}: ${t('stats.viewsBy', { views: row.views, visitors: row.visitors })}`;
  const row = chosen === null ? null : rows[chosen];

  return (
    <div>
      <Readout aria-live="polite">
        {row ? describe(row) : t('stats.peak', { count: top })}
      </Readout>
      <Plot onMouseLeave={() => setChosen(null)}>
        {rows.map((each, index) => (
          <Column
            key={each.day}
            aria-label={describe(each)}
            role="img"
            tabIndex={0}
            onBlur={() => setChosen(null)}
            onFocus={() => setChosen(index)}
            onMouseEnter={() => setChosen(index)}
          >
            <Bar
              style={{
                height: each.views
                  ? `max(2px, ${(each.views / top) * 100}%)`
                  : 0,
              }}
            />
          </Column>
        ))}
      </Plot>
      {rows.length > 1 && (
        <Line>
          <span>{date(rows[0].day, 'D MMM')}</span>
          <span>{date(rows[rows.length - 1].day, 'D MMM')}</span>
        </Line>
      )}
    </div>
  );
}
