import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAtomValue } from 'jotai';

import { styled } from '/stitches.config';
import { Alert, Box, Flex, Heading, Loader, Text } from '/imports/ui/core';
import DayBars, { byWeek, type DayCount } from '/imports/ui/generic/DayBars';
import SegmentedToggle from '/imports/ui/generic/SegmentedToggle';
import { roleAtom } from '/imports/state';
import { call } from '/imports/api/_utils/shared';
import { sitePath } from '/imports/api/_utils/paths';

import Boxling from './Boxling';

interface Counts {
  views: number;
  visitors: number;
}

interface EventRow extends Counts {
  activityId: string;
  title: string;
  share: number;
  calendar: number;
  link: number;
  signedUp: number;
  followers: number;
}

interface SiteStats extends Counts {
  days: number;
  daily: DayCount[];
  sections: (Counts & { section: string })[];
  pages: (Counts & { path: string; section: string; title?: string })[];
  events: EventRow[];
  sources: { source: string; visits: number }[];
  landings: { path: string; title?: string; visits: number }[];
}

const PERIODS = ['7', '30', '90', '365'] as const;
type Period = (typeof PERIODS)[number];

const Scroll = styled('div', { overflowX: 'auto' });

const Table = styled('table', {
  borderCollapse: 'collapse',
  fontSize: '0.875rem',
  width: '100%',
  '& th, & td': {
    borderBottom: '1px solid var(--cocoso-linje)',
    padding: '0.45rem 0.75rem 0.45rem 0',
    textAlign: 'right',
    verticalAlign: 'top',
    whiteSpace: 'nowrap',
  },
  '& th:first-child, & td:first-child': {
    textAlign: 'left',
    whiteSpace: 'normal',
    width: '100%',
  },
  '& th': { color: 'var(--cocoso-mylla-soft)', fontWeight: 600 },
  '& td': { fontVariantNumeric: 'tabular-nums' },
  '& a': { textDecoration: 'underline' },
});

const Tile = styled('div', {
  backgroundColor: 'var(--cocoso-papper)',
  borderRadius: 'var(--cocoso-radius-falt)',
  boxShadow: 'var(--cocoso-skugga)',
  flex: '1 1 140px',
  padding: '0.625rem 0.75rem',
});

const Figure = styled('span', {
  color: 'var(--cocoso-mylla)',
  display: 'block',
  fontFamily: 'var(--cocoso-font-display)',
  fontSize: '1.5rem',
  fontVariationSettings: '"SOFT" 60',
  fontWeight: 700,
  lineHeight: 1.1,
});

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Boxling mb="6">
      <Heading css={{ marginBottom: '0.75rem' }} size="sm">
        {title}
      </Heading>
      {children}
    </Boxling>
  );
}

export default function AdminStats() {
  const [t, i18n] = useTranslation('admin');
  const role = useAtomValue(roleAtom);
  const [period, setPeriod] = useState<Period>('30');
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (role !== 'admin') {
      return undefined;
    }
    let isCurrent = true;
    setError(false);
    call('getSiteStats', Number(period))
      .then((result) => isCurrent && setStats(result as SiteStats))
      .catch(() => isCurrent && setError(true));
    return () => {
      isCurrent = false;
    };
  }, [period, role]);

  const number = (value?: number) => (value || 0).toLocaleString(i18n.language);
  const percent = (part: number, whole: number) =>
    whole > 0 ? `${Math.round((part / whole) * 100)} %` : '';
  // An address as it reads in the browser: /foreningar, not /f%C3%B6reningar
  const readable = (path: string) => {
    try {
      return decodeURI(path);
    } catch {
      return path;
    }
  };

  const isLoading = !stats || stats.days !== Number(period);

  return (
    <Box>
      <Text css={{ display: 'block', marginBottom: '1rem' }}>
        {t('stats.intro')}
      </Text>
      <Box mb="6">
        <SegmentedToggle
          choices={PERIODS.map((value) => ({
            value,
            label: t(`stats.periods.${value}`),
          }))}
          label={t('stats.period')}
          value={period}
          onChange={setPeriod}
        />
      </Box>

      {error && <Alert type="error">{t('stats.error')}</Alert>}
      {!error && isLoading && <Loader />}

      {!error && stats && !isLoading && (
        <>
          <Flex gap="2" mb="6" wrap="wrap">
            <Tile>
              <Figure>{number(stats.views)}</Figure>
              <Text fontSize="sm">{t('stats.views')}</Text>
            </Tile>
            <Tile>
              <Figure>{number(stats.visitors)}</Figure>
              <Text fontSize="sm">{t('stats.visitors')}</Text>
            </Tile>
            <Tile>
              <Figure>
                {number(
                  stats.events.reduce((sum, event) => sum + event.views, 0)
                )}
              </Figure>
              <Text fontSize="sm">{t('stats.eventViews')}</Text>
            </Tile>
          </Flex>

          <Section
            title={t(
              stats.days > 90 ? 'stats.daily.titleWeekly' : 'stats.daily.title'
            )}
          >
            <DayBars
              rows={stats.days > 90 ? byWeek(stats.daily) : stats.daily}
              weekly={stats.days > 90}
            />
          </Section>

          <Section title={t('stats.events.title')}>
            {stats.events.length === 0 ? (
              <Text>{t('stats.empty')}</Text>
            ) : (
              <>
                <Scroll>
                  <Table>
                    <thead>
                      <tr>
                        <th scope="col">{t('stats.events.event')}</th>
                        <th scope="col">{t('stats.columns.views')}</th>
                        <th scope="col">{t('stats.columns.visitors')}</th>
                        <th scope="col">{t('stats.events.signedUp')}</th>
                        <th scope="col">{t('stats.events.followers')}</th>
                        <th scope="col">{t('stats.events.share')}</th>
                        <th scope="col">{t('stats.events.calendar')}</th>
                        <th scope="col">{t('stats.events.link')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.events.map((event) => (
                        <tr key={event.activityId}>
                          <td>
                            <Link to={sitePath('activities', event.activityId)}>
                              {event.title}
                            </Link>
                          </td>
                          <td>{number(event.views)}</td>
                          <td>{number(event.visitors)}</td>
                          <td>{number(event.signedUp)}</td>
                          <td>{number(event.followers)}</td>
                          <td>{number(event.share)}</td>
                          <td>{number(event.calendar)}</td>
                          <td>{number(event.link)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Scroll>
                <Text
                  css={{ display: 'block', marginTop: '0.75rem' }}
                  fontSize="sm"
                >
                  {t('stats.events.note')}
                </Text>
              </>
            )}
          </Section>

          <Section title={t('stats.sections.title')}>
            {stats.sections.length === 0 ? (
              <Text>{t('stats.empty')}</Text>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th scope="col">{t('stats.sections.section')}</th>
                    <th scope="col">{t('stats.columns.views')}</th>
                    <th scope="col">{t('stats.columns.share')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.sections.map((row) => (
                    <tr key={row.section}>
                      <td>
                        {t(`stats.sections.names.${row.section}`, {
                          defaultValue: row.section,
                        })}
                      </td>
                      <td>{number(row.views)}</td>
                      <td>{percent(row.views, stats.views)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Section>

          <Section title={t('stats.sources.title')}>
            {stats.sources.length === 0 ? (
              <Text>{t('stats.empty')}</Text>
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <th scope="col">{t('stats.sources.source')}</th>
                      <th scope="col">{t('stats.columns.visits')}</th>
                      <th scope="col">{t('stats.columns.share')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.sources.map((row) => (
                      <tr key={row.source}>
                        <td>
                          {row.source === 'direct'
                            ? t('stats.sources.direct')
                            : row.source}
                        </td>
                        <td>{number(row.visits)}</td>
                        <td>
                          {percent(
                            row.visits,
                            stats.sources.reduce(
                              (sum, each) => sum + each.visits,
                              0
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <Text
                  css={{ display: 'block', marginTop: '0.75rem' }}
                  fontSize="sm"
                >
                  {t('stats.sources.note')}
                </Text>
              </>
            )}
          </Section>

          <Section title={t('stats.landings.title')}>
            {stats.landings.length === 0 ? (
              <Text>{t('stats.empty')}</Text>
            ) : (
              <Scroll>
                <Table>
                  <thead>
                    <tr>
                      <th scope="col">{t('stats.pages.page')}</th>
                      <th scope="col">{t('stats.columns.visits')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.landings.map((page) => (
                      <tr key={page.path}>
                        <td>
                          <Link to={page.path}>
                            {page.title ||
                              (page.path === '/'
                                ? t('stats.sections.names.home')
                                : readable(page.path))}
                          </Link>
                        </td>
                        <td>{number(page.visits)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Scroll>
            )}
          </Section>

          <Section title={t('stats.pages.title')}>
            {stats.pages.length === 0 ? (
              <Text>{t('stats.empty')}</Text>
            ) : (
              <Scroll>
                <Table>
                  <thead>
                    <tr>
                      <th scope="col">{t('stats.pages.page')}</th>
                      <th scope="col">{t('stats.columns.views')}</th>
                      <th scope="col">{t('stats.columns.visitors')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.pages.map((page) => (
                      <tr key={page.path}>
                        <td>
                          <Link to={page.path}>
                            {page.title ||
                              (page.path === '/'
                                ? t('stats.sections.names.home')
                                : readable(page.path))}
                          </Link>
                        </td>
                        <td>{number(page.views)}</td>
                        <td>{number(page.visitors)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Scroll>
            )}
          </Section>

          <Text css={{ display: 'block' }} fontSize="sm">
            {t('stats.how')}
          </Text>
        </>
      )}
    </Box>
  );
}
