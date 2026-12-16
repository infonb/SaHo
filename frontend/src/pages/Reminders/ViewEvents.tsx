import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Pagination from '../../components/common/Pagination';
import ConfirmModal from '../../components/common/ConfirmModal';
import MultiSelectFilter from '../../components/common/MultiSelectFilter';
import {
  Alert,
  CellMain,
  EmptyState,
  FilterPanel,
  IconButton,
  Page,
  PageHeader,
  RecordsHeader,
  SearchInput,
  SegmentedControl,
  Skeleton,
  StatCard,
  StatGrid,
  Tag,
  type Tone,
} from '../../components/ui';
import { getDistricts, getMandals, getSchools, getStates, getVillages } from '../../api/locationApi';
import { cancelReminder, getReminders, type ReminderDto } from '../../api/remindersApi';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { resolveImageUrl } from '../../utils/imageUrl';
import {
  FiCalendar,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiEdit2,
  FiGrid,
  FiList,
  FiMapPin,
  FiPlus,
  FiSlash,
  FiXCircle,
} from 'react-icons/fi';

// Event status type
type EventStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
type ReminderPanelFilter = EventStatus | 'all';
type FilterOption = { value: string; label: string };

const csvValues = (value?: string | null) =>
  (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_META: Record<EventStatus, { label: string; tone: Tone }> = {
  upcoming: { label: 'Upcoming', tone: 'blue' },
  ongoing: { label: 'Today', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};

/** Parses "YYYY-MM-DD" as a local date so it never shifts a day across time zones. */
const parseEventDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  const date = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatEventDate = (value: string) =>
  parseEventDate(value)?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—';

const uniqueCsvValues = (values: Array<string | null | undefined>) =>
  Array.from(new Set(values.flatMap((value) => csvValues(value))));

// Event data type
interface EventData {
  id: number;
  title: string;
  description: string;
  date: string;
  venue: string;
  state: string;
  district: string;
  mandal: string;
  village: string;
  school: string;
  status: EventStatus;
  imageUrl?: string | null;
  bannerImage?: string | null;
}

const inferStatus = (eventDate: string): EventStatus => {
  const today = new Date();
  const d = parseEventDate(eventDate) ?? new Date(eventDate);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (d0.getTime() === t0.getTime()) return 'ongoing';
  if (d0.getTime() > t0.getTime()) return 'upcoming';
  return 'completed';
};

const getReminderStatus = (reminder: ReminderDto): EventStatus =>
  reminder.status === false ? 'cancelled' : inferStatus(reminder.eventDate);

const reminderMatchesStatusFilter = (reminder: ReminderDto, statusFilter?: string) => {
  const selectedStatuses = csvValues(statusFilter);
  return selectedStatuses.length === 0 || selectedStatuses.includes(getReminderStatus(reminder));
};

// Filter state interface
interface EventFilters {
  search: string;
  stateId: string;
  districtId?: string;
  mandalId?: string;
  villageId?: string;
  schId?: string;
  status?: string;
}

function StatusTag({ status }: { status: EventStatus }) {
  return (
    <Tag tone={STATUS_META[status].tone} dot>
      {STATUS_META[status].label}
    </Tag>
  );
}

function ActionButtons({
  event,
  onEdit,
  onDelete,
}: {
  event: EventData;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="ui-rowActions" onClick={(clickEvent) => clickEvent.stopPropagation()}>
      <IconButton label={`Edit ${event.title}`} onClick={() => onEdit(event.id)}>
        <FiEdit2 />
      </IconButton>
      {event.status !== 'cancelled' ? (
        <IconButton label={`Cancel ${event.title}`} tone="danger" onClick={() => onDelete(event.id)}>
          <FiSlash />
        </IconButton>
      ) : null}
    </div>
  );
}

function DateTile({ value }: { value: string }) {
  const date = parseEventDate(value);
  return (
    <span className="ui-dateTile" aria-hidden="true">
      <small>{date?.toLocaleString('en-US', { month: 'short' }) ?? '—'}</small>
      <strong>{date ? String(date.getDate()).padStart(2, '0') : '—'}</strong>
    </span>
  );
}

const initialFilters: EventFilters = {
  search: '',
  stateId: '',
  districtId: '',
  mandalId: '',
  villageId: '',
  schId: '',
  status: '',
};

export default function ViewEvents() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [pending, setPending] = useState<EventFilters>(initialFilters);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reminders, setReminders] = useState<ReminderDto[]>([]);
  // Phones open in Cards view: the table needs more width than a phone has. Either view can still be chosen.
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches ? 'cards' : 'table',
  );
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [statusView, setStatusView] = useState<ReminderPanelFilter>('all');
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [mandals, setMandals] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [displayDistricts, setDisplayDistricts] = useState<any[]>([]);
  const [displayMandals, setDisplayMandals] = useState<any[]>([]);
  const [displayVillages, setDisplayVillages] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    getStates()
      .then((data) => {
        if (mounted) setStates(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!pending.stateId) {
      setDistricts([]);
      return;
    }
    const ids = csvValues(pending.stateId).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getDistricts(id)))
      .then((results) =>
        setDistricts(Array.from(new Map(results.flat().map((d) => [d.distId ?? d.dist_id, d])).values())),
      )
      .catch(() => setDistricts([]));
  }, [pending.stateId]);

  useEffect(() => {
    if (!pending.districtId) {
      setMandals([]);
      return;
    }
    const ids = csvValues(pending.districtId).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getMandals(id)))
      .then((results) =>
        setMandals(Array.from(new Map(results.flat().map((m) => [m.mndlId ?? m.mndl_id, m])).values())),
      )
      .catch(() => setMandals([]));
  }, [pending.districtId]);

  useEffect(() => {
    if (!pending.mandalId) {
      setVillages([]);
      return;
    }
    const ids = csvValues(pending.mandalId).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getVillages(id)))
      .then((results) => setVillages(Array.from(new Map(results.flat().map((v) => [v.vilId ?? v.vil_id, v])).values())))
      .catch(() => setVillages([]));
  }, [pending.mandalId]);

  useEffect(() => {
    if (!pending.villageId) {
      setSchools([]);
      return;
    }
    const ids = csvValues(pending.villageId).map(Number).filter(Boolean);
    if (!ids.length) {
      setSchools([]);
      return;
    }
    let cancelled = false;
    Promise.all(ids.map((id) => getSchools(id)))
      .then((results) => {
        if (cancelled) return;
        setSchools(Array.from(new Map(results.flat().map((s) => [s.schId ?? s.sch_id, s])).values()));
      })
      .catch(() => {
        if (!cancelled) setSchools([]);
      });
    return () => {
      cancelled = true;
    };
  }, [pending.villageId]);

  const load = async (apiFilters?: import('../../api/remindersApi').ReminderFilterParams, statusFilter?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getReminders(apiFilters);
      setReminders(data.filter((reminder) => reminderMatchesStatusFilter(reminder, statusFilter)));
    } catch {
      setError("We couldn't load events. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadDisplayLocations = async () => {
      const stateIds = uniqueCsvValues(reminders.map((reminder) => reminder.stIdCsv));
      const districtIds = uniqueCsvValues(reminders.map((reminder) => reminder.distIdsCsv));
      const mandalIds = uniqueCsvValues(reminders.map((reminder) => reminder.mndlIdsCsv));

      try {
        const districtLists = await Promise.all(stateIds.map((id) => getDistricts(Number(id))));
        const mandalLists = await Promise.all(districtIds.map((id) => getMandals(Number(id))));
        const villageLists = await Promise.all(mandalIds.map((id) => getVillages(Number(id))));

        if (!mounted) return;
        setDisplayDistricts(districtLists.flat());
        setDisplayMandals(mandalLists.flat());
        setDisplayVillages(villageLists.flat());
      } catch {
        if (!mounted) return;
        setDisplayDistricts([]);
        setDisplayMandals([]);
        setDisplayVillages([]);
      }
    };

    if (reminders.length) {
      loadDisplayLocations();
    } else {
      setDisplayDistricts([]);
      setDisplayMandals([]);
      setDisplayVillages([]);
    }

    return () => {
      mounted = false;
    };
  }, [reminders]);

  const handleEdit = (id: number) => {
    const eventSnapshot = reminders.find((reminder) => reminder.remId === id) ?? null;
    navigate(`/reminders/create?remId=${id}`, { state: { eventSnapshot } });
  };

  const handleView = (id: number) => {
    const eventSnapshot = reminders.find((reminder) => reminder.remId === id) ?? null;
    navigate(`/reminders/view/${id}`, { state: { eventSnapshot } });
  };

  const handleDelete = async (id: number) => {
    setDeleteTarget(id);
  };

  const confirmDelete = async () => {
    if (deleteTarget === null) return;
    const id = deleteTarget;
    setDeleteTarget(null);
    try {
      await cancelReminder(id);
      toast('Event cancelled successfully', 'success');
      await load();
    } catch (e) {
      toast('Failed to cancel event. Please try again.', 'error');
    }
  };

  const events = useMemo(
    () =>
      reminders.map((r) => ({
        id: r.remId,
        title: r.title,
        description: r.description ?? '',
        date: r.eventDate,
        venue: r.venue,
        state: r.stIdCsv ?? '',
        district: r.distIdsCsv ?? '',
        mandal: r.mndlIdsCsv ?? '',
        village: r.vilIdsCsv ?? '',
        school: r.schIdsCsv ?? '',
        status: r.status === false ? 'cancelled' : inferStatus(r.eventDate),
        imageUrl: r.imageUrl ?? r.bannerImage ?? null,
        bannerImage: r.bannerImage ?? r.imageUrl ?? null,
      })),
    [reminders],
  );
  const filteredEvents = useMemo(() => events, [events]);
  const statusEvents = useMemo(
    () => (statusView === 'all' ? filteredEvents : filteredEvents.filter((event) => event.status === statusView)),
    [filteredEvents, statusView],
  );
  /** Newest first, so upcoming events sit at the top and history follows. */
  const sortedEvents = useMemo(
    () =>
      [...statusEvents].sort(
        (a, b) => (parseEventDate(b.date)?.getTime() ?? 0) - (parseEventDate(a.date)?.getTime() ?? 0) || b.id - a.id,
      ),
    [statusEvents],
  );
  const pager = usePagination(sortedEvents, 10);
  /** Side list: what's coming up next, soonest first; falls back to most recent. */
  const agenda = useMemo(() => {
    const ascending = [...statusEvents].sort(
      (a, b) => (parseEventDate(a.date)?.getTime() ?? 0) - (parseEventDate(b.date)?.getTime() ?? 0),
    );
    if (statusView !== 'all')
      return statusView === 'completed' || statusView === 'cancelled' ? ascending.reverse() : ascending;
    const ahead = ascending.filter((event) => event.status === 'upcoming' || event.status === 'ongoing');
    return ahead.length ? ahead : ascending.reverse();
  }, [statusEvents, statusView]);

  const handleFilterChange = (key: keyof EventFilters, value: string) => {
    setPending((f) => {
      const newFilters = { ...f, [key]: value };
      if (key === 'search') return newFilters;
      if (key === 'stateId') {
        newFilters.districtId = '';
        newFilters.mandalId = '';
        newFilters.villageId = '';
        newFilters.schId = '';
      } else if (key === 'districtId') {
        newFilters.mandalId = '';
        newFilters.villageId = '';
        newFilters.schId = '';
      } else if (key === 'mandalId') {
        newFilters.villageId = '';
        newFilters.schId = '';
      } else if (key === 'villageId') {
        newFilters.schId = '';
      }
      return newFilters;
    });
  };

  const applyFilters = () => {
    setOpenFilter(null);
    const apiFilters: import('../../api/remindersApi').ReminderFilterParams = {};
    if (pending.search) apiFilters.search = pending.search;
    if (pending.schId) {
      apiFilters.schIdsCsv = pending.schId;
    } else if (pending.villageId) {
      apiFilters.vilIdsCsv = pending.villageId;
    } else if (pending.districtId) {
      apiFilters.distIdsCsv = pending.districtId;
    } else if (pending.stateId) {
      apiFilters.stateIdsCsv = pending.stateId;
    }
    apiFilters.pageSize = 10000;
    load(apiFilters, pending.status);
  };

  const handleClearFilters = () => {
    setPending(initialFilters);
    setOpenFilter(null);
    load();
  };

  const upcomingCount = filteredEvents.filter((event) => event.status === 'upcoming').length;
  const ongoingCount = filteredEvents.filter((event) => event.status === 'ongoing').length;
  const completedCount = filteredEvents.filter((event) => event.status === 'completed').length;
  const cancelledCount = filteredEvents.filter((event) => event.status === 'cancelled').length;
  const stateOptions: FilterOption[] = states.map((state: any) => ({
    value: String(state.stId ?? state.st_id),
    label: state.stName ?? state.st_name,
  }));
  const districtOptions: FilterOption[] = districts.map((district: any) => ({
    value: String(district.distId ?? district.dist_id),
    label: district.distName ?? district.dist_name,
  }));
  const mandalOptions: FilterOption[] = mandals.map((mandal: any) => ({
    value: String(mandal.mndlId ?? mandal.mndl_id),
    label: mandal.mndlName ?? mandal.mndl_name,
  }));
  const villageOptions: FilterOption[] = villages.map((village: any) => ({
    value: String(village.vilId ?? village.vil_id),
    label: village.vilName ?? village.vil_name,
  }));
  const schoolOptions: FilterOption[] = schools.map((school: any) => ({
    value: String(school.schId ?? school.sch_id),
    label: school.schName ?? school.sch_name,
  }));
  const statusOptions: FilterOption[] = [
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];
  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();
  const eventsByDate = filteredEvents.reduce<Record<string, EventData[]>>((acc, event) => {
    if (event.status === 'cancelled') return acc;
    const eventDate = parseEventDate(event.date);
    if (!eventDate || eventDate.getFullYear() !== calendarYear || eventDate.getMonth() !== calendarMonthIndex) {
      return acc;
    }
    const key = [
      eventDate.getFullYear(),
      String(eventDate.getMonth() + 1).padStart(2, '0'),
      String(eventDate.getDate()).padStart(2, '0'),
    ].join('-');
    acc[key] = [...(acc[key] ?? []), event];
    return acc;
  }, {});
  const firstCalendarDate = new Date(calendarYear, calendarMonthIndex, 1);
  const daysInCalendarMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const monthDayOffset = firstCalendarDate.getDay();
  const calendarWeekCount = Math.ceil((monthDayOffset + daysInCalendarMonth) / 7);
  const calendarCellCount = calendarWeekCount * 7;
  const calendarDays = Array.from({ length: calendarCellCount }, (_, index) => {
    const monthDay = index - monthDayOffset + 1;
    if (monthDay < 1 || monthDay > daysInCalendarMonth) {
      return {
        dateKey: `blank-${calendarYear}-${calendarMonthIndex}-${index}`,
        day: null,
      };
    }

    const date = new Date(calendarYear, calendarMonthIndex, monthDay);
    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    return {
      dateKey,
      day: date.getDate(),
    };
  });
  const calendarTitle = calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const goCalendarMonth = (offset: number) => {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };
  const eventRows = pager.current.map((event) => [
    <CellMain
      avatar={<DateTile value={event.date} />}
      title={formatEventDate(event.date)}
      sub={parseEventDate(event.date)?.toLocaleDateString('en-IN', { weekday: 'long' }) ?? null}
    />,
    <CellMain
      title={<span title={event.title}>{event.title || 'Untitled event'}</span>}
      sub={event.description ? <span title={event.description}>{event.description}</span> : null}
    />,
    <StatusTag status={event.status} />,
    event.venue ? (
      <span className="ui-cellSub" style={{ color: 'var(--ui-ink-2)', fontSize: 14 }} title={event.venue}>
        <FiMapPin aria-hidden="true" /> {event.venue}
      </span>
    ) : (
      <span className="ui-muted">Not set</span>
    ),
    <ActionButtons event={event} onEdit={handleEdit} onDelete={handleDelete} />,
  ]);
  const todayKey = (() => {
    const t = new Date();
    return [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
  })();
  const activeFilterCount = [
    pending.stateId,
    pending.districtId,
    pending.mandalId,
    pending.villageId,
    pending.schId,
    pending.status,
  ].filter(Boolean).length;
  const statusLabel = statusView === 'all' ? null : STATUS_META[statusView].label;
  const toggleStatusView = (status: EventStatus) => setStatusView((current) => (current === status ? 'all' : status));
  const eventLocationOptions = useMemo(
    () => ({
      states,
      districts: displayDistricts.length ? displayDistricts : districts,
      mandals: displayMandals.length ? displayMandals : mandals,
      villages: displayVillages.length ? displayVillages : villages,
      schools,
    }),
    [states, displayDistricts, districts, displayMandals, mandals, displayVillages, villages, schools],
  );

  return (
    <Page>
      <PageHeader
        title="Events"
        subtitle="Plan community events and keep track of what's coming up."
        actions={
          <Button type="button" onClick={() => navigate('/reminders/create')}>
            <FiPlus /> Create event
          </Button>
        }
      />

      <StatGrid label="Event summary" compact>
        <StatCard
          icon={<FiCalendar />}
          label="All events"
          value={filteredEvents.length}
          note="Matching current filters"
          loading={loading}
          unavailable={Boolean(error)}
          onClick={() => setStatusView('all')}

          actionLabel="Show all events"
        />
        <StatCard
          icon={<FiClock />}
          label="Upcoming"
          value={upcomingCount}
          note="Scheduled ahead"
          loading={loading}
          unavailable={Boolean(error)}
          onClick={() => toggleStatusView('upcoming')}
          actionLabel="Show upcoming events"
        />
        <StatCard
          icon={<FiCalendar />}
          label="Today"
          value={ongoingCount}
          note="Happening today"
          loading={loading}
          unavailable={Boolean(error)}
          onClick={() => toggleStatusView('ongoing')}
          actionLabel="Show today's events"
        />
        <StatCard
          icon={<FiCheckCircle />}
          label="Completed"
          value={completedCount}
          note="Already held"
          loading={loading}
          unavailable={Boolean(error)}
          onClick={() => toggleStatusView('completed')}
          actionLabel="Show completed events"
        />
        <StatCard
          icon={<FiXCircle />}
          label="Cancelled"
          value={cancelledCount}
          note="Called off"
          loading={loading}
          unavailable={Boolean(error)}
          onClick={() => toggleStatusView('cancelled')}
          actionLabel="Show cancelled events"
        />
      </StatGrid>

      <FilterPanel
        activeCount={activeFilterCount}
        onApply={applyFilters}
        onClear={handleClearFilters}
        search={
          <SearchInput
            value={pending.search}
            onChange={(value) => handleFilterChange('search', value)}
            onSubmit={applyFilters}
            placeholder="Search events by name or venue"
          />
        }
      >
        <MultiSelectFilter
          filterKey="status"
          label="Status"
          value={pending.status ?? ''}
          options={statusOptions}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          onChange={(value) => handleFilterChange('status', value)}
        />
        <MultiSelectFilter
          filterKey="state"
          label="State"
          value={pending.stateId}
          options={stateOptions}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          onChange={(value) => handleFilterChange('stateId', value)}
        />
        {pending.stateId ? (
          <MultiSelectFilter
            filterKey="district"
            label="District"
            value={pending.districtId ?? ''}
            options={districtOptions}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            onChange={(value) => handleFilterChange('districtId', value)}
          />
        ) : null}
        {pending.districtId ? (
          <MultiSelectFilter
            filterKey="mandal"
            label="Mandal"
            value={pending.mandalId ?? ''}
            options={mandalOptions}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            onChange={(value) => handleFilterChange('mandalId', value)}
          />
        ) : null}
        {pending.mandalId ? (
          <MultiSelectFilter
            filterKey="village"
            label="Village"
            value={pending.villageId ?? ''}
            options={villageOptions}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            onChange={(value) => handleFilterChange('villageId', value)}
          />
        ) : null}
        {pending.villageId ? (
          <MultiSelectFilter
            filterKey="school"
            label="School"
            value={pending.schId ?? ''}
            options={schoolOptions}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            onChange={(value) => handleFilterChange('schId', value)}
          />
        ) : null}
      </FilterPanel>

      <div className="ui-split">
        <section className="ui-card">
          <header className="ui-calendarHead">
            <div className="ui-calendarNav">
              <button
                type="button"
                className="ui-iconBtn"
                aria-label="Previous month"
                onClick={() => goCalendarMonth(-1)}
              >
                <FiChevronLeft />
              </button>
              <h2>{calendarTitle}</h2>
              <button type="button" className="ui-iconBtn" aria-label="Next month" onClick={() => goCalendarMonth(1)}>
                <FiChevronRight />
              </button>
              <Button
                size="sm"
                variant="secondary"
                type="button"
                onClick={() => {
                  const t = new Date();
                  setCalendarMonth(new Date(t.getFullYear(), t.getMonth(), 1));
                }}
              >
                Today
              </Button>
            </div>
            <div className="ui-calendarLegend" aria-label="Status legend">
              {(['upcoming', 'ongoing', 'completed'] as EventStatus[]).map((status) => (
                <span key={status} className={`is-${status}`}>
                  <i aria-hidden="true" />
                  {STATUS_META[status].label}
                </span>
              ))}
            </div>
          </header>
          <div className="ui-calendar">
            <div className="ui-calendarWeekdays" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="ui-calendarGrid">
              {calendarDays.map(({ dateKey, day }) => {
                const dayEvents = eventsByDate[dateKey] ?? [];
                return (
                  <div
                    key={dateKey}
                    className={`ui-calendarDay${day === null ? ' isBlank' : ''}${dateKey === todayKey ? ' isToday' : ''}${dayEvents.length ? ' hasEvents' : ''}`}
                    aria-hidden={day === null}
                  >
                    {day !== null ? (
                      <>
                        <span className="ui-calendarNum">{day}</span>
                        {dayEvents.slice(0, 2).map((event) => (
                          <button
                            key={event.id}
                            type="button"
                            className={`ui-calendarEvent is-${event.status}`}
                            onClick={() => handleView(event.id)}
                            title={event.title}
                            aria-label={`${event.title || 'Untitled event'}, ${STATUS_META[event.status].label}`}
                          >
                            <span className="ui-calendarEventText">{event.title}</span>
                          </button>
                        ))}
                        {dayEvents.length > 2 ? (
                          <span className="ui-calendarMore">+{dayEvents.length - 2} more</span>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="ui-card">
          <header className="ui-cardHead">
            <div className="ui-cardTitle">
              <h2>{statusLabel ? `${statusLabel} events` : 'Coming up'}</h2>
              <p>
                {loading
                  ? 'Loading…'
                  : error
                    ? 'Not available right now'
                    : `${agenda.length} event${agenda.length === 1 ? '' : 's'}`}
              </p>
            </div>
            {statusView !== 'all' ? (
              <button type="button" className="ui-textBtn" onClick={() => setStatusView('all')}>
                Show all
              </button>
            ) : null}
          </header>
          <div className="ui-cardBody ui-agenda">
            {loading ? (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} />)
            ) : agenda.length ? (
              <ul className="ui-list">
                {agenda.slice(0, 8).map((event) => (
                  <li key={event.id}>
                    <button type="button" className="ui-listRow" onClick={() => handleView(event.id)}>
                      <DateTile value={event.date} />
                      <CellMain
                        title={event.title || 'Untitled event'}
                        sub={
                          event.venue ? (
                            <>
                              <FiMapPin aria-hidden="true" />
                              {event.venue}
                            </>
                          ) : (
                            'Venue not set'
                          )
                        }
                      />
                      <StatusTag status={event.status} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<FiCalendar />}
                text={
                  error
                    ? "Events couldn't be loaded."
                    : statusLabel
                      ? `No ${statusLabel.toLowerCase()} events.`
                      : 'Nothing scheduled yet.'
                }
                action={
                  error ? null : (
                    <Button size="sm" variant="secondary" type="button" onClick={() => navigate('/reminders/create')}>
                      <FiPlus /> Create event
                    </Button>
                  )
                }
              />
            )}
          </div>
        </section>
      </div>

      <section className="ui-card">
        <RecordsHeader
          title={statusLabel ? `${statusLabel} events` : 'All events'}
          count={error ? undefined : sortedEvents.length}
          actions={
            <SegmentedControl
              label="View as"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'table', label: 'Table', icon: <FiList /> },
                { value: 'cards', label: 'Cards', icon: <FiGrid /> },
              ]}
            />
          }
        />

        {error ? (
          <div style={{ padding: '0 20px 12px' }}>
            <Alert
              action={
                <Button size="sm" variant="secondary" type="button" onClick={() => load()}>
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
          </div>
        ) : null}

        {viewMode === 'cards' ? (
          loading ? (
            <div className="ui-cardGrid">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height={160} />
              ))}
            </div>
          ) : sortedEvents.length === 0 ? (
            <EmptyState
              icon={<FiCalendar />}
              text={error ? "Events couldn't be loaded." : 'No events match these filters.'}
            />
          ) : (
            <>
              <div className="ui-cardGrid">
                {pager.current.map((event) => {
                  const image = resolveImageUrl(event.imageUrl ?? event.bannerImage);
                  return (
                    <article
                      key={event.id}
                      className="ui-recordCard"
                      role="button"
                      tabIndex={0}
                      onClick={() => handleView(event.id)}
                      onKeyDown={(keyEvent) => {
                        if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                          keyEvent.preventDefault();
                          handleView(event.id);
                        }
                      }}
                    >
                      {image ? <img className="ui-recordCardImage" src={image} alt="" /> : null}
                      <CellMain
                        avatar={<DateTile value={event.date} />}
                        title={event.title || 'Untitled event'}
                        sub={formatEventDate(event.date)}
                      />
                      <div className="ui-recordCardFoot">
                        <span className="ui-cellSub">
                          <FiMapPin aria-hidden="true" />
                          {event.venue || 'Venue not set'}
                        </span>
                        <StatusTag status={event.status} />
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="ui-tableFooter">
                <Pagination
                  total={sortedEvents.length}
                  page={pager.page}
                  pageSize={pager.pageSize}
                  onChange={pager.setPage}
                  onPageSizeChange={pager.setPageSize}
                />
              </div>
            </>
          )
        ) : (
          <DataTable
            loading={loading}
            emptyText={
              error
                ? "Events couldn't be loaded."
                : statusLabel
                  ? `No ${statusLabel.toLowerCase()} events.`
                  : 'No events match these filters.'
            }
            emptyAction={
              error ? null : (
                <Button size="sm" variant="secondary" type="button" onClick={() => navigate('/reminders/create')}>
                  <FiPlus /> Create event
                </Button>
              )
            }
            columns={[
              { key: 'date', label: 'Date', width: '200px' },
              { key: 'event', label: 'Event', width: '320px' },
              { key: 'status', label: 'Status', width: '130px' },
              { key: 'venue', label: 'Venue', width: '220px' },
              { key: 'actions', label: <span className="ui-srOnly">Actions</span>, width: '88px', align: 'right' },
            ]}
            rows={eventRows}
            onRowClick={(index) => {
              const event = pager.current[index];
              if (event) handleView(event.id);
            }}
            footer={
              sortedEvents.length > 0 ? (
                <Pagination
                  total={sortedEvents.length}
                  page={pager.page}
                  pageSize={pager.pageSize}
                  onChange={pager.setPage}
                  onPageSizeChange={pager.setPageSize}
                />
              ) : null
            }
          />
        )}
      </section>

      <ConfirmModal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Cancel this event?"
        message="The event will be marked as cancelled and removed from the calendar."
        confirmLabel="Cancel event"
        danger
      />
    </Page>
  );
}
