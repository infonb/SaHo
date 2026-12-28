import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiAlertCircle,
  FiArrowRight,
  FiCalendar,
  FiChevronRight,
  FiClock,
  FiHeart,
  FiMapPin,
  FiPlus,
  FiRefreshCw,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';
import { getDashboardStats } from '../../api/dashboardApi';
import type { ReminderDto } from '../../api/remindersApi';
import { getSponsors } from '../../api/sponsorApi';
import { getStudents } from '../../api/studentApi';
import StudentPhoto from '../../components/common/StudentPhoto';
import Avatar from '../../components/common/Avatar';
import Button from '../../components/common/Button';
import { Alert, Card, EmptyState, Page, SegmentedControl, Skeleton, StatCard, StatGrid } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { DashboardData, SponsorView, StudentView } from '../../types';
import StudentDetailModal from '../Students/StudentDetailModal';
import { BarList, YearChart, formatNumber, formatPercent, type BarListItem } from './DashboardCharts';
import { LuSprout } from 'react-icons/lu';
import '../../styles/dashboard.css';

/* ---------- Data helpers ---------- */

function normalize(data?: Partial<DashboardData> | null): DashboardData {
  const studentsByLocation = data?.studentsByLocation ?? [];
  return {
    studentSummary: {
      totalStudents: data?.studentSummary?.totalStudents ?? 0,
      boysCount: data?.studentSummary?.boysCount ?? 0,
      girlsCount: data?.studentSummary?.girlsCount ?? 0,
    },
    locationSummary: {
      totalSchools: data?.locationSummary?.totalSchools ?? 0,
      totalMandals: data?.locationSummary?.totalMandals ?? studentsByLocation.length,
      totalDistricts: data?.locationSummary?.totalDistricts ?? 0,
    },
    studentCategory: {
      orphanCount: data?.studentCategory?.orphanCount ?? 0,
      semiOrphanCount: data?.studentCategory?.semiOrphanCount ?? 0,
    },
    upcomingEvents: data?.upcomingEvents ?? [],
    ageDistribution: {
      age10To11: data?.ageDistribution?.age10To11 ?? 0,
      age12To13: data?.ageDistribution?.age12To13 ?? 0,
      age14To15: data?.ageDistribution?.age14To15 ?? 0,
      age16Plus: data?.ageDistribution?.age16Plus ?? 0,
    },
    studentsByLocation,
    yearlyStudentData: [...(data?.yearlyStudentData ?? [])].sort((a, b) => a.year - b.year),
  };
}

/** Parses "YYYY-MM-DD" as a local date so it never shifts a day across time zones. */
function parseDate(value?: string | null) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysFromToday(date: Date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function relativeDay(days: number) {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 0) return `${Math.abs(days)} days ago`;
  if (days < 7) return `In ${days} days`;
  if (days < 60) return `In ${Math.round(days / 7)} weeks`;
  return `In ${Math.round(days / 30)} months`;
}

function formatTime(value?: string | null) {
  const match = value?.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value?.trim() || '';
  const hours = +match[1];
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function displayName(username?: string) {
  const base = username?.split('@')[0]?.trim();
  if (!base) return 'Admin';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/* ---------- Small building blocks ---------- */

/** Decorative sprout for the hero band. Every shape sits inside the viewBox, so nothing is ever clipped. */
function HeroArt() {
  const leaf = 'M0 0C14-16 44-20 66-6 48 10 18 12 0 0Z';
  return (
    <svg className="db-heroArt" viewBox="0 0 200 206" aria-hidden="true" focusable="false">
      <circle cx="100" cy="112" r="86" className="db-heroHalo" />
      <ellipse cx="100" cy="196" rx="44" ry="7" className="db-heroSoil" />
      <path d="M100 194C98 150 96 104 101 58" className="db-heroStem" />
      <path d={leaf} className="db-heroLeaf" transform="translate(100 152) rotate(-160)" />
      <path d={leaf} className="db-heroLeaf" transform="translate(100 130) rotate(-24)" />
      <path d={leaf} className="db-heroLeaf isBright" transform="translate(99 102) rotate(-150) scale(0.9)" />
      <path d={leaf} className="db-heroLeaf isBright" transform="translate(100 82) rotate(-34) scale(0.9)" />
      <path d={leaf} className="db-heroLeaf isBright" transform="translate(101 60) rotate(-96) scale(0.7)" />
    </svg>
  );
}

function ViewAll({ onClick, label = 'View all' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="ui-textBtn" onClick={onClick}>
      {label} <FiArrowRight />
    </button>
  );
}

const AGE_GROUPS: Array<{ key: keyof DashboardData['ageDistribution']; label: string }> = [
  { key: 'age10To11', label: '10–11 years' },
  { key: 'age12To13', label: '12–13 years' },
  { key: 'age14To15', label: '14–15 years' },
  { key: 'age16Plus', label: '16+ years' },
];

const RANGE_OPTIONS = [
  { value: 3, label: '3Y' },
  { value: 5, label: '5Y' },
  { value: 0, label: 'All' },
];

const MAX_LOCATIONS = 6;

/* ---------- Page ---------- */

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState<DashboardData>(() => normalize());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [recentStudents, setRecentStudents] = useState<StudentView[]>([]);
  const [recentSponsors, setRecentSponsors] = useState<SponsorView[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentErrors, setRecentErrors] = useState({ students: false, sponsors: false });

  const [yearRange, setYearRange] = useState(5);
  const [selectedStudent, setSelectedStudent] = useState<StudentView | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getDashboardStats()
      .then((data) => active && setDashboard(normalize(data)))
      .catch(() => active && setError("We couldn't load the dashboard figures. Check your connection and try again."))
      .finally(() => active && setLoading(false));

    setRecentLoading(true);
    Promise.allSettled([
      getStudents({ pageNumber: 1, pageSize: 5, sortColumn: 'student_id', sortDirection: 'DESC' }),
      getSponsors(undefined, { pageNumber: 1, pageSize: 5, sortColumn: 'sponsor_id', sortDirection: 'DESC' }),
    ]).then(([students, sponsors]) => {
      if (!active) return;
      setRecentStudents(students.status === 'fulfilled' ? students.value.students.slice(0, 5) : []);
      setRecentSponsors(sponsors.status === 'fulfilled' ? sponsors.value.slice(0, 5) : []);
      setRecentErrors({ students: students.status === 'rejected', sponsors: sponsors.status === 'rejected' });
      setRecentLoading(false);
    });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);
  const unavailable = !loading && !!error;
  const unavailableState = (
    <EmptyState
      icon={<FiAlertCircle />}
      text="Couldn't load this section."
      action={
        <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={retry}>
          <FiRefreshCw /> Retry
        </button>
      }
    />
  );

  /* Derived values */
  const { studentSummary, locationSummary, studentCategory, ageDistribution } = dashboard;
  const total = studentSummary.totalStudents;
  const supportedCount = studentCategory.orphanCount + studentCategory.semiOrphanCount;

  const events = useMemo(
    () =>
      dashboard.upcomingEvents
        .map((event) => {
          const date = parseDate(event.eventDate);
          return { ...event, date, days: date ? daysFromToday(date) : null };
        })
        // "Upcoming" means today or later; events that already happened are not listed or counted.
        .filter((event) => event.days === null || event.days >= 0)
        .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity)),
    [dashboard.upcomingEvents],
  );
  const nextEvent = events.find((event) => event.days !== null && event.days >= 0) ?? null;
  const openEvent = (event: (typeof events)[number]) => {
    const eventSnapshot: ReminderDto = {
      remId: event.remId,
      title: event.title,
      description: event.description ?? null,
      eventDate: event.eventDate,
      venue: event.venue,
      stIdCsv: null,
      distIdsCsv: null,
      mndlIdsCsv: null,
      vilIdsCsv: null,
      schIdsCsv: null,
      classIdsCsv: null,
    };
    navigate(`/reminders/view/${event.remId}`, { state: { eventSnapshot } });
  };

  const years = dashboard.yearlyStudentData;
  const visibleYears = yearRange ? years.slice(-yearRange) : years;
  const rangeOptions = RANGE_OPTIONS.filter((option) => option.value === 0 || option.value < years.length);

  const ageItems: BarListItem[] = AGE_GROUPS.map((group) => ({
    label: group.label,
    value: ageDistribution[group.key],
  }));
  const ageTotal = ageItems.reduce((sum, item) => sum + item.value, 0);

  const locationItems = useMemo<BarListItem[]>(() => {
    const sorted = dashboard.studentsByLocation
      .map((item) => ({ label: item.mandalName?.trim() || 'Unassigned', value: item.studentCount ?? 0 }))
      .sort((a, b) => b.value - a.value);
    if (sorted.length <= MAX_LOCATIONS) return sorted;
    const rest = sorted.slice(MAX_LOCATIONS - 1);
    return [
      ...sorted.slice(0, MAX_LOCATIONS - 1),
      { label: `${rest.length} other mandals`, value: rest.reduce((sum, item) => sum + item.value, 0) },
    ];
  }, [dashboard.studentsByLocation]);
  const locationTotal = locationItems.reduce((sum, item) => sum + item.value, 0);

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Page>
      {error ? (
        <Alert
          action={
            <Button size="sm" variant="secondary" type="button" onClick={retry}>
              <FiRefreshCw /> Retry
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      <section className="db-hero" aria-labelledby="db-hero-title">
        <div className="db-heroBody">
          <p className="db-heroEyebrow">
            <LuSprout aria-hidden="true" /> {todayLabel}
          </p>
          <h1 id="db-hero-title" className="db-heroTitle">
            {greeting()}, {displayName(user?.username)}
          </h1>
          <p className="db-heroText">
            {loading ? (
              "Gathering today's figures…"
            ) : unavailable ? (
              "Here's where SaHo stands today."
            ) : (
              <>
                Together we're supporting <b>{formatNumber(total)} students</b> across{' '}
                <b>{formatNumber(locationSummary.totalMandals)} mandals</b>.
                {nextEvent ? (
                  <>
                    {' '}
                    Next up: <b>{nextEvent.title || 'an event'}</b> {relativeDay(nextEvent.days ?? 0).toLowerCase()}.
                  </>
                ) : null}
              </>
            )}
          </p>
          <div className="db-heroActions">
            <button
              type="button"
              className="ui-btn ui-btn--md db-heroBtn isPrimary"
              onClick={() => navigate('/students/add')}
            >
              <FiUserPlus /> Add student
            </button>
            <button type="button" className="ui-btn ui-btn--md db-heroBtn" onClick={() => navigate('/sponsors/add')}>
              <FiHeart /> Add sponsor
            </button>
            <button
              type="button"
              className="ui-btn ui-btn--md db-heroBtn"
              onClick={() => navigate('/reminders/create')}
            >
              <FiCalendar /> New event
            </button>
          </div>
        </div>
        <HeroArt />
      </section>

      {/* KPI tiles overlap the hero */}
      <div className="db-kpis">
        <StatGrid label="Key figures">
          <StatCard
            icon={<FiUsers />}
            label="Total students"
            loading={loading}
            unavailable={unavailable}
            onClick={() => navigate('/students')}
            actionLabel={`Total students: ${total}. Open students list`}
            value={formatNumber(total)}
            note={
              <div className="db-split">
                <div className="db-splitBar" aria-hidden="true">
                  <span className="boys" style={{ flexGrow: studentSummary.boysCount || 0 }} />
                  <span className="girls" style={{ flexGrow: studentSummary.girlsCount || 0 }} />
                </div>
                <div className="db-splitLegend">
                  <span>
                    <i className="db-dot boys" />
                    {formatNumber(studentSummary.boysCount)} boys
                  </span>
                  <span>
                    <i className="db-dot girls" />
                    {formatNumber(studentSummary.girlsCount)} girls
                  </span>
                </div>
              </div>
            }
          />
          <StatCard
            icon={<FiMapPin />}
            tone="earth"
            label="Mandals covered"
            loading={loading}
            unavailable={unavailable}
            onClick={() => navigate('/masters/mandal')}
            actionLabel={`Mandals covered: ${locationSummary.totalMandals}. Open mandals`}
            value={formatNumber(locationSummary.totalMandals)}
            note={
              <span>
                Across <b>{formatNumber(locationSummary.totalMandals)}</b> mandals in{' '}
                <b>{formatNumber(locationSummary.totalDistricts)}</b> districts
              </span>
            }
          />
          <StatCard
            icon={<FiHeart />}
            label="Orphans & semi-orphans"
            loading={loading}
            unavailable={unavailable}
            value={
              <>
                {formatNumber(supportedCount)}
                <span className="ui-statUnit">{formatPercent(supportedCount, total)} of students</span>
              </>
            }
            note={
              <span>
                <b>{formatNumber(studentCategory.orphanCount)}</b> orphans ·{' '}
                <b>{formatNumber(studentCategory.semiOrphanCount)}</b> semi-orphans
              </span>
            }
          />
          <StatCard
            icon={<FiCalendar />}
            tone="earth"
            label="Next event"
            loading={loading}
            unavailable={unavailable}
            onClick={() => (nextEvent ? openEvent(nextEvent) : navigate('/reminders'))}
            actionLabel={nextEvent ? `Next event: ${nextEvent.title}. Open event` : 'No upcoming events. Open events'}
            value={
              nextEvent ? (
                <span className="db-statText">{relativeDay(nextEvent.days ?? 0)}</span>
              ) : (
                <span className="db-statText ui-muted">None scheduled</span>
              )
            }
            note={
              nextEvent ? (
                <span className="db-ellipsis" title={nextEvent.title}>
                  <b>{nextEvent.title || 'Untitled event'}</b> ·{' '}
                  {nextEvent.date?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </span>
              ) : (
                <span>Plan one from the events page</span>
              )
            }
          />
        </StatGrid>
      </div>

      {/* Trend + events */}
      <div className="ui-split">
        <Card
          title="Students by year"
          subtitle="Boys and girls enrolled each academic year"
          actions={
            rangeOptions.length > 1 ? (
              <SegmentedControl
                label="Year range"
                value={yearRange}
                onChange={setYearRange}
                options={rangeOptions.map((option) => ({ value: option.value, label: option.label }))}
              />
            ) : null
          }
        >
          {loading ? (
            <Skeleton height={260} />
          ) : unavailable ? (
            unavailableState
          ) : visibleYears.length ? (
            <>
              <div className="db-legend">
                <span>
                  <i className="db-dot boys" />
                  Boys
                </span>
                <span>
                  <i className="db-dot girls" />
                  Girls
                </span>
              </div>
              <YearChart data={visibleYears} />
            </>
          ) : (
            <EmptyState icon={<FiUsers />} text="Year-wise numbers will appear once students are enrolled." />
          )}
        </Card>

        <Card
          title="Upcoming events"
          subtitle={!loading && events.length ? `${events.length} scheduled` : undefined}
          actions={<ViewAll onClick={() => navigate('/reminders')} />}
        >
          {loading ? (
            <div className="ui-list">
              {[0, 1, 2].map((i) => (
                <div key={i} className="ui-listRow" style={{ cursor: 'default' }}>
                  <Skeleton width={48} height={52} />
                  <div className="ui-cellText" style={{ flex: 1, gap: 6 }}>
                    <Skeleton width="60%" />
                    <Skeleton width="40%" height={12} />
                  </div>
                </div>
              ))}
            </div>
          ) : unavailable ? (
            unavailableState
          ) : events.length ? (
            <ul className="ui-list">
              {events.slice(0, 5).map((event, index) => (
                <li key={event.remId ?? index}>
                  <button
                    type="button"
                    className="ui-listRow"
                    onClick={() => openEvent(event)}
                  >
                    <span className="ui-dateTile">
                      <small>{event.date?.toLocaleString('en-US', { month: 'short' }) ?? '—'}</small>
                      <strong>{event.date ? String(event.date.getDate()).padStart(2, '0') : '—'}</strong>
                    </span>
                    <span className="ui-cellText" style={{ flex: 1 }}>
                      <span className="ui-cellTitle">{event.title || 'Untitled event'}</span>
                      <span className="ui-cellSub db-eventSub">
                        {event.venue ? (
                          <>
                            <FiMapPin /> {event.venue}
                          </>
                        ) : (
                          'Venue not set'
                        )}
                        {formatTime(event.eventTime) ? (
                          <>
                            <FiClock /> {formatTime(event.eventTime)}
                          </>
                        ) : null}
                      </span>
                    </span>
                    {event.days !== null ? (
                      <span className={`db-chip ${event.days <= 7 ? 'soon' : ''}`}>{relativeDay(event.days)}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<FiCalendar />}
              text="No upcoming events."
              action={
                <button
                  type="button"
                  className="ui-btn ui-btn--secondary ui-btn--sm"
                  onClick={() => navigate('/reminders/create')}
                >
                  <FiPlus /> Create event
                </button>
              }
            />
          )}
        </Card>
      </div>

      {/* Distributions */}
      <div className="ui-halves">
        <Card title="Age groups" subtitle="Current age of enrolled students">
          {loading ? (
            <Skeleton height={180} />
          ) : unavailable ? (
            unavailableState
          ) : ageTotal ? (
            <BarList items={ageItems} total={ageTotal} />
          ) : (
            <EmptyState
              icon={<FiUsers />}
              text="Age groups will appear once students have a date of birth on record."
            />
          )}
        </Card>
        <Card
          title="Students by mandal"
          subtitle={
            !loading && !unavailable ? `${formatNumber(dashboard.studentsByLocation.length)} mandals` : undefined
          }
        >
          {loading ? (
            <Skeleton height={180} />
          ) : unavailable ? (
            unavailableState
          ) : locationItems.length ? (
            <BarList items={locationItems} total={locationTotal} />
          ) : (
            <EmptyState icon={<FiMapPin />} text="No students have a mandal assigned yet." />
          )}
        </Card>
      </div>

      {/* Recent records */}
      <div className="ui-halves">
        <Card title="Recently added students" actions={<ViewAll onClick={() => navigate('/students')} />}>
          <RecentList
            loading={recentLoading}
            failed={recentErrors.students}
            onRetry={retry}
            emptyText="No students yet."
            items={recentStudents.map((student, index) => {
              const name = student.studentName?.trim() || student.full_name?.trim() || 'Unnamed student';
              return {
                key: student.student_id ?? `student-${index}`,
                avatar: <StudentPhoto name={name} src={student.image_url} size="sm" />,
                title: name,
                meta: [student.sch_name, student.vil_name].filter(Boolean).join(' · ') || 'No school recorded',
                badge: student.student_id ? `#${student.student_id}` : '',
                onClick: () => setSelectedStudent(student),
              };
            })}
          />
        </Card>
        <Card title="Recently added sponsors" actions={<ViewAll onClick={() => navigate('/sponsors')} />}>
          <RecentList
            loading={recentLoading}
            failed={recentErrors.sponsors}
            onRetry={retry}
            emptyText="No sponsors yet."
            items={recentSponsors.map((sponsor, index) => ({
              key: sponsor.sponsor_id ?? `sponsor-${index}`,
              avatar: <Avatar name={sponsor.sponsorName} size="sm" />,
              title: sponsor.sponsorName || 'Unnamed sponsor',
              meta: [sponsor.type, sponsor.nationality].filter(Boolean).join(' · ') || '—',
              badge: sponsor.sponsor_id ? `#${sponsor.sponsor_id}` : '',
              onClick: () => navigate(`/sponsors/view/${sponsor.sponsor_id}`),
            }))}
          />
        </Card>
      </div>

      <StudentDetailModal student={selectedStudent} onClose={() => setSelectedStudent(null)} />
    </Page>
  );
}

function RecentList({
  loading,
  failed,
  onRetry,
  emptyText,
  items,
}: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  emptyText: string;
  items: Array<{
    key: number | string;
    avatar: ReactNode;
    title: string;
    meta: string;
    badge: string;
    onClick: () => void;
  }>;
}) {
  if (loading) {
    return (
      <div className="ui-list">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="ui-listRow" style={{ cursor: 'default' }}>
            <Skeleton width={36} height={36} />
            <div className="ui-cellText" style={{ flex: 1, gap: 6 }}>
              <Skeleton width="55%" />
              <Skeleton width="35%" height={12} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (failed) {
    return (
      <EmptyState
        icon={<FiAlertCircle />}
        text="Couldn't load this list."
        action={
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={onRetry}>
            <FiRefreshCw /> Retry
          </button>
        }
      />
    );
  }
  if (!items.length) return <EmptyState icon={<FiUsers />} text={emptyText} />;

  return (
    <ul className="ui-list">
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" className="ui-listRow" onClick={item.onClick}>
            {item.avatar}
            <span className="ui-cellText" style={{ flex: 1 }}>
              <span className="ui-cellTitle">{item.title}</span>
              <span className="ui-cellSub">{item.meta}</span>
            </span>
            {item.badge ? <span className="db-idBadge">{item.badge}</span> : null}
            <FiChevronRight className="ui-statArrow" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
