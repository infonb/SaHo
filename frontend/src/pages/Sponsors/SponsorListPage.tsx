import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deactivateSponsors, getSponsors } from '../../api/sponsorApi';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import DataTable from '../../components/common/DataTable';
import Pagination from '../../components/common/Pagination';
import SponsorDetailsModal from '../../components/common/SponsorDetailsModal';
import StudentPhoto from '../../components/common/StudentPhoto';
import SponsorSelectFilter from '../../components/common/SponsorSelectFilter';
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
  SortHeader,
  StatCard,
  StatGrid,
  Tag,
} from '../../components/ui';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import type { SponsorFilters, SponsorView } from '../../types';
import {
  FiDownload,
  FiEdit2,
  FiGrid,
  FiHeart,
  FiList,
  FiPlus,
  FiTrash2,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';

const defaults: SponsorFilters = {
  search: '',
  type: '',
  nationality: '',
  is_active: '',
  studentCount: '',
  studentCountMin: '',
  studentCountMax: '',
};
const contribution = (value?: string | null, nationality?: string) => {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '-';
  if (/^[\u20b9\u0024\u20ac\u00a3\u00a5]/.test(trimmed) || /^[A-Z]{3}\s?\d/.test(trimmed)) return trimmed;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const currency = nationality?.toLowerCase() === 'indian' ? 'INR' : 'USD';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(trimmed));
  }
  return trimmed;
};
const formatCount = (value: number) => new Intl.NumberFormat('en-IN').format(value);

export default function SponsorListPage() {
  const [items, setItems] = useState<SponsorView[]>([]);
  const [pending, setPending] = useState(defaults);
  const [applied, setApplied] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SponsorView | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [globalSelection, setGlobalSelection] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [singleDelete, setSingleDelete] = useState<number | null>(null);
  // Phones open in Cards view: the table needs more width than a phone has. Either view can still be chosen.
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches ? 'cards' : 'table',
  );
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC' | null>(null);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const nav = useNavigate();
  const { toast } = useToast();
  const filteredItems = useMemo(() => {
    const sc = applied.studentCount;
    if (!sc) return items;
    let result = [...items];
    if (sc === '0') {
      result = result.filter((s) => Number(s.students_count) === 0);
    } else if (sc === 'gt10') {
      result = result.filter((s) => Number(s.students_count) > 10);
    } else if (sc === 'custom') {
      const min = Number(applied.studentCountMin);
      const max = Number(applied.studentCountMax);
      if (!isNaN(min)) {
        result = result.filter((s) => Number(s.students_count) >= min);
      }
      if (!isNaN(max)) {
        result = result.filter((s) => Number(s.students_count) <= max);
      }
    }
    return result;
  }, [items, applied.studentCount, applied.studentCountMin, applied.studentCountMax]);
  const sortedItems = useMemo(() => {
    const next = [...filteredItems];
    if (!sortColumn || !sortDirection) return next;

    const direction = sortDirection === 'ASC' ? 1 : -1;
    next.sort((left, right) => {
      if (sortColumn === 'sponsor_id') {
        return ((left.sponsor_id ?? 0) - (right.sponsor_id ?? 0)) * direction;
      }

      if (sortColumn === 'sponsor_name') {
        return (left.sponsorName ?? '').localeCompare(right.sponsorName ?? '') * direction;
      }

      return 0;
    });

    return next;
  }, [filteredItems, sortColumn, sortDirection]);
  const pager = usePagination(sortedItems, 10);
  const load = () => {
    setLoading(true);
    setError(null);
    getSponsors(applied, {
      pageNumber: 1,
      pageSize: 100,
    })
      .then((data) => {
        setItems(data);
      })
      .catch(() => setError("We couldn't load sponsors. Check your connection and try again."))
      .finally(() => setLoading(false));
  };
  useEffect(load, [applied]);
  const nationalities = [...new Set(items.map((s) => s.nationality))];
  const totalSponsors = filteredItems.length;
  const totalStudentsSponsored = filteredItems.reduce((sum, s) => sum + Number(s.students_count), 0);
  const activeSponsors = filteredItems.filter((s) => s.is_active).length;
  const pageIds = pager.current.map((s) => s.sponsor_id);
  const allSelected = globalSelection || checked.length >= totalSponsors;
  const hasSelection = globalSelection || checked.length > 0;
  const allPageChecked = allSelected || (pageIds.length > 0 && pageIds.every((id) => checked.includes(id)));
  const showSelectAllLink = allPageChecked && !allSelected;
  const selectedSponsors = useMemo(
    () => filteredItems.filter((s) => checked.includes(s.sponsor_id)),
    [checked, filteredItems],
  );
  const toggle = (id: number) => {
    if (globalSelection) {
      setGlobalSelection(false);
      const allIds = filteredItems.map((s) => s.sponsor_id);
      setChecked(allIds.filter((x) => x !== id));
      return;
    }
    setChecked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };
  const togglePage = () => {
    if (globalSelection) {
      setChecked([]);
      setGlobalSelection(false);
    } else if (allPageChecked) {
      setChecked((ids) => ids.filter((id) => !pageIds.includes(id)));
    } else {
      setChecked((ids) => [...new Set([...ids, ...pageIds])]);
    }
  };
  const selectAllMatchingSponsors = async () => {
    const ids = filteredItems.map((s) => s.sponsor_id);
    setChecked(ids);
    setGlobalSelection(true);
    toast(`All ${ids.length} sponsors matching this search are selected.`, 'success');
  };
  const confirmBulkDelete = async () => {
    let ids = checked;
    if (globalSelection && ids.length === 0) {
      ids = filteredItems.map((s) => s.sponsor_id);
    }
    await deactivateSponsors(ids);
    setChecked([]);
    setGlobalSelection(false);
    setBulkOpen(false);
    toast(`${ids.length} sponsors removed.`, 'success');
    load();
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      if (sortDirection === null) {
        setSortDirection('ASC');
      } else if (sortDirection === 'ASC') {
        setSortDirection('DESC');
      } else {
        setSortColumn(null);
        setSortDirection(null);
      }
    } else {
      setSortColumn(column);
      setSortDirection('ASC');
    }
  };

  const sortHeader = (label: string, column: string) => (
    <SortHeader
      label={label}
      active={sortColumn === column}
      direction={sortDirection}
      onSort={() => handleSort(column)}
    />
  );

  const confirmSingleDelete = async () => {
    if (!singleDelete) return;
    await deactivateSponsors([singleDelete]);
    setSingleDelete(null);
    toast('Sponsor removed.', 'success');
    load();
  };

  const exportSponsorsCsv = () => {
    const exportRows = hasSelection ? (allSelected ? items : selectedSponsors) : items;
    const headers = [
      'Sponsor ID',
      'Name',
      'Email',
      'Phone',
      'Type',
      'Nationality',
      'Contribution',
      'Students Sponsored',
      'Location',
    ];
    const csvRows = exportRows.map((s) => [
      s.sponsor_id,
      s.sponsorName,
      s.email,
      s.ph_no,
      s.type,
      s.nationality,
      s.contrib,
      s.students_count,
      s.loc ?? '',
    ]);
    const escapeCsvValue = (value: string | number | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [headers, ...csvRows].map((row) => row.map(escapeCsvValue).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = hasSelection
      ? `selected-sponsors-${allSelected ? totalSponsors : checked.length}.csv`
      : 'sponsors.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const applyFilters = () => {
    setApplied({ ...pending });
    pager.setPage(1);
    setOpenFilter(null);
  };
  const clearFilters = () => {
    setPending(defaults);
    setApplied(defaults);
    pager.setPage(1);
    setOpenFilter(null);
  };
  const activeFilterCount = [applied.type, applied.nationality, applied.studentCount].filter(Boolean).length;
  const typeTone = (type?: string) => (type === 'Organisation' ? 'purple' : 'blue');

  const rowActions = (s: SponsorView) => (
    <div className="ui-rowActions" onClick={(e) => e.stopPropagation()}>
      <IconButton label={`Edit ${s.sponsorName}`} onClick={() => nav(`/sponsors/edit/${s.sponsor_id}`)}>
        <FiEdit2 />
      </IconButton>
      <IconButton label={`Remove ${s.sponsorName}`} tone="danger" onClick={() => setSingleDelete(s.sponsor_id)}>
        <FiTrash2 />
      </IconButton>
    </div>
  );

  const rows = pager.current.map((s) => [
    <div className="ui-checkCell">
      <input
        aria-label={`Select ${s.sponsorName}`}
        type="checkbox"
        checked={checked.includes(s.sponsor_id)}
        onClick={(e) => e.stopPropagation()}
        onChange={() => toggle(s.sponsor_id)}
      />
      <span>{s.sponsor_id}</span>
    </div>,
    <CellMain
      avatar={<StudentPhoto name={s.sponsorName} src={s.image_url} size="sm" />}
      title={<span title={s.sponsorName}>{s.sponsorName}</span>}
      sub={s.email || null}
      onTitleClick={() => setSelected(s)}
    />,
    <Tag tone={typeTone(s.type)}>{s.type}</Tag>,
    s.nationality || '—',
    s.ph_no || '—',
    <span className="ui-num">{contribution(s.contrib, s.nationality)}</span>,
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Number(s.students_count) || 0}</span>,
    rowActions(s),
  ]);

  return (
    <Page>
      <PageHeader
        title="Sponsors"
        subtitle="Individuals and organisations supporting students."
        actions={
          <>
            <Button variant="secondary" type="button" onClick={() => nav('/sponsors/assign')}>
              <FiUserPlus /> Assign to students
            </Button>
            <Button type="button" onClick={() => nav('/sponsors/add')}>
              <FiPlus /> Add sponsor
            </Button>
          </>
        }
      />

      <StatGrid label="Sponsor summary" compact>
        <StatCard
          icon={<FiUsers />}
          label="Total sponsors"
          value={formatCount(totalSponsors)}
          note="Matching current filters"
          loading={loading}
          unavailable={Boolean(error)}
        />
        <StatCard
          icon={<FiUserCheck />}
          label="Active"
          value={formatCount(activeSponsors)}
          note={`${formatCount(Math.max(0, totalSponsors - activeSponsors))} inactive`}
          loading={loading}
          unavailable={Boolean(error)}
        />
        <StatCard
          icon={<FiHeart />}
          label="Students sponsored"
          value={formatCount(totalStudentsSponsored)}
          note="Across all sponsors"
          loading={loading}
          unavailable={Boolean(error)}
        />
      </StatGrid>

      <FilterPanel
        activeCount={activeFilterCount}
        onApply={applyFilters}
        onClear={clearFilters}
        search={
          <SearchInput
            value={pending.search}
            onChange={(value) => setPending({ ...pending, search: value })}
            onSubmit={applyFilters}
            placeholder="Search by name, email or phone"
          />
        }
      >
        <SponsorSelectFilter
          filterKey="nationality"
          label="Nationality"
          value={pending.nationality}
          options={[
            { value: '', label: 'Any nationality' },
            ...nationalities.filter(Boolean).map((n) => ({ value: n, label: n })),
          ]}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          onChange={(nationality) => setPending({ ...pending, nationality })}
        />
        <SponsorSelectFilter
          filterKey="type"
          label="Sponsor type"
          value={pending.type}
          options={[
            { value: '', label: 'Any type' },
            { value: 'Individual', label: 'Individual' },
            { value: 'Organisation', label: 'Organisation' },
          ]}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          onChange={(type) => setPending({ ...pending, type })}
        />
        <SponsorSelectFilter
          filterKey="studentCount"
          label="Students sponsored"
          value={pending.studentCount}
          options={[
            { value: '', label: 'Any number' },
            { value: '0', label: 'None yet' },
            { value: 'gt10', label: 'More than 10' },
            { value: 'custom', label: 'Custom range' },
          ]}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          onChange={(studentCount) =>
            setPending({ ...pending, studentCount, studentCountMin: '', studentCountMax: '' })
          }
        />
        {pending.studentCount === 'custom' ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="number"
              min="0"
              className="ui-input"
              placeholder="Min"
              aria-label="Minimum students"
              value={pending.studentCountMin}
              onChange={(e) => setPending({ ...pending, studentCountMin: e.target.value })}
            />
            <input
              type="number"
              min="0"
              className="ui-input"
              placeholder="Max"
              aria-label="Maximum students"
              value={pending.studentCountMax}
              onChange={(e) => setPending({ ...pending, studentCountMax: e.target.value })}
            />
          </div>
        ) : null}
      </FilterPanel>

      <section className="ui-card">
        <RecordsHeader
          title="Sponsor records"
          count={error ? undefined : totalSponsors}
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
                <Button size="sm" variant="secondary" type="button" onClick={load}>
                  Retry
                </Button>
              }
            >
              {error}
            </Alert>
          </div>
        ) : null}

        {hasSelection ? (
          <div className="ui-bulkBar" role="region" aria-label="Bulk actions">
            <div className="ui-bulkInfo">
              <strong>
                {allSelected
                  ? `All ${formatCount(totalSponsors)} sponsors selected`
                  : `${formatCount(checked.length)} selected`}
              </strong>
              {showSelectAllLink ? (
                <button type="button" className="ui-textBtn" onClick={selectAllMatchingSponsors}>
                  Select all {formatCount(totalSponsors)} matching sponsors
                </button>
              ) : null}
              <button
                type="button"
                className="ui-textBtn"
                onClick={() => {
                  setChecked([]);
                  setGlobalSelection(false);
                }}
              >
                Clear selection
              </button>
            </div>
            <div className="ui-cardActions">
              <Button size="sm" variant="secondary" type="button" onClick={exportSponsorsCsv}>
                <FiDownload /> Export
              </Button>
              <Button size="sm" variant="danger" type="button" onClick={() => setBulkOpen(true)}>
                <FiTrash2 /> Remove
              </Button>
            </div>
          </div>
        ) : null}

        {viewMode === 'cards' ? (
          loading ? (
            <div className="ui-cardGrid">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height={150} />
              ))}
            </div>
          ) : sortedItems.length === 0 ? (
            <EmptyState
              icon={<FiUsers />}
              text={
                error
                  ? "Sponsor records couldn't be loaded."
                  : activeFilterCount || applied.search
                    ? 'No sponsors match these filters.'
                    : 'No sponsors yet.'
              }
            />
          ) : (
            <>
              <div className="ui-cardGrid">
                {pager.current.map((s) => (
                  <article
                    key={s.sponsor_id}
                    className="ui-recordCard"
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelected(s)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelected(s);
                      }
                    }}
                  >
                    <CellMain
                      avatar={<StudentPhoto name={s.sponsorName} src={s.image_url} size="md" />}
                      title={s.sponsorName}
                      sub={s.ph_no || s.email || null}
                    />
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Tag tone={typeTone(s.type)}>{s.type}</Tag>
                      {s.nationality ? <Tag>{s.nationality}</Tag> : null}
                    </div>
                    <div className="ui-recordCardFoot">
                      <span>
                        <strong style={{ color: 'var(--ui-ink)' }}>{contribution(s.contrib, s.nationality)}</strong>
                        {' · '}
                        {Number(s.students_count) || 0} students
                      </span>
                      {rowActions(s)}
                    </div>
                  </article>
                ))}
              </div>
              <div className="ui-tableFooter">
                <Pagination
                  total={sortedItems.length}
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
                ? "Sponsor records couldn't be loaded."
                : activeFilterCount || applied.search
                  ? 'No sponsors match these filters.'
                  : 'No sponsors yet. Add your first sponsor to get started.'
            }
            emptyAction={
              error ? null : activeFilterCount || applied.search ? (
                <Button size="sm" variant="secondary" type="button" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" type="button" onClick={() => nav('/sponsors/add')}>
                  <FiPlus /> Add sponsor
                </Button>
              )
            }
            columns={[
              {
                key: 'id',
                label: (
                  <div className="ui-checkCell">
                    <input
                      aria-label="Select all on this page"
                      type="checkbox"
                      checked={allPageChecked && pageIds.length > 0}
                      onChange={togglePage}
                    />
                    {sortHeader('ID', 'sponsor_id')}
                  </div>
                ),
                width: '96px',
              },
              { key: 's', label: sortHeader('Sponsor', 'sponsor_name'), width: '260px' },
              { key: 't', label: 'Type', width: '130px' },
              { key: 'n', label: 'Nationality', width: '120px' },
              { key: 'p', label: 'Phone', width: '130px' },
              { key: 'c', label: 'Contribution', width: '130px', align: 'right' },
              { key: 'st', label: 'Students', width: '96px', align: 'right' },
              { key: 'actions', label: <span className="ui-srOnly">Actions</span>, width: '88px', align: 'right' },
            ]}
            rows={rows}
            onRowClick={(index) => setSelected(pager.current[index] ?? null)}
            rowClassName={(index) => {
              const sponsor = pager.current[index];
              return sponsor && checked.includes(sponsor.sponsor_id) ? 'isSelected' : '';
            }}
            footer={
              sortedItems.length > 0 ? (
                <Pagination
                  total={sortedItems.length}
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

      <SponsorDetailsModal open={!!selected} sponsor={selected} onClose={() => setSelected(null)} />
      <ConfirmModal
        open={singleDelete !== null}
        onClose={() => setSingleDelete(null)}
        onConfirm={confirmSingleDelete}
        title="Remove sponsor?"
        message="This sponsor will be removed from the active list."
        confirmLabel="Remove sponsor"
      />
      <ConfirmModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onConfirm={confirmBulkDelete}
        title={`Remove ${formatCount(allSelected ? totalSponsors : checked.length)} sponsors?`}
        message="The selected sponsors will be removed from the active list."
        confirmLabel="Remove sponsors"
      />
    </Page>
  );
}
