import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCheck, FiMapPin, FiRefreshCw, FiX } from 'react-icons/fi';
import { getSponsors } from '../../api/sponsorApi';
import { getStudentIds, getStudents } from '../../api/studentApi';
import { assignSponsor } from '../../api/studentSponsorApi';
import { getStates, getDistricts, getMandals, getVillages, getSchools } from '../../api/locationApi';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import DataTable from '../../components/common/DataTable';
import Pagination from '../../components/common/Pagination';
import StudentPhoto from '../../components/common/StudentPhoto';
import MultiSelectFilter, { csvValues } from '../../components/common/MultiSelectFilter';
import type { FilterOption } from '../../components/common/MultiSelectFilter';
import {
  Alert,
  CellMain,
  FilterPanel,
  IconButton,
  Page,
  PageHeader,
  RecordsHeader,
  SearchInput,
  Tag,
  type Tone,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import { usePagination } from '../../hooks/usePagination';
import type { SponsorView, StudentView } from '../../types';

const contribution = (value?: string | null) => {
  if (!value) return '—';
  return /^\d+(\.\d+)?$/.test(value)
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
        Number(value),
      )
    : value;
};

const orphanStatusLabel = (value?: string | null) => {
  if (!value) return 'N/A';
  const v = value.toLowerCase();
  if (v === '3' || v === 'orphan') return 'Orphan';
  if (v === '2' || v === 'semi orphan') return 'Semi orphan';
  if (v === '1' || v === 'non-orphan') return 'Non-orphan';
  return value;
};

const orphanStatusTone = (value?: string | null): Tone => {
  const label = orphanStatusLabel(value).toLowerCase();
  if (label === 'orphan') return 'purple';
  if (label.includes('semi')) return 'blue';
  return 'gray';
};

const typeTone = (type?: string): Tone => (type === 'Organisation' ? 'purple' : 'blue');

export default function AssignSponsorPage() {
  const [allStudents, setAllStudents] = useState<StudentView[]>([]);
  const [pageStudents, setPageStudents] = useState<StudentView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sponsors, setSponsors] = useState<SponsorView[]>([]);
  const [selectedSponsor, setSelectedSponsor] = useState<SponsorView | null>(null);
  const [sponsorSearch, setSponsorSearch] = useState('');
  const [sponsorType, setSponsorType] = useState('');
  const [checkedStudents, setCheckedStudents] = useState<number[]>([]);
  const [globalSelection, setGlobalSelection] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sponsorsLoading, setSponsorsLoading] = useState(true);
  const [sponsorError, setSponsorError] = useState('');
  const [studentError, setStudentError] = useState('');
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const filtersDefault = {
    search: '',
    gender: '',
    class_id: '',
    orphan_status: '',
    st_id: '',
    dist_id: '',
    mndl_id: '',
    vil_id: '',
    sch_id: '',
  };
  const [pending, setPending] = useState(filtersDefault);
  const [applied, setApplied] = useState(filtersDefault);
  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [mandals, setMandals] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);

  const nav = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const loadSponsors = () => {
    setSponsorsLoading(true);
    setSponsorError('');
    getSponsors()
      .then(setSponsors)
      .catch(() => setSponsorError("We couldn't load sponsors. Check your connection and try again."))
      .finally(() => setSponsorsLoading(false));
  };

  const loadStudents = async (nextPage = page, nextPageSize = pageSize) => {
    setLoading(true);
    setStudentError('');
    try {
      const data = await getStudents({
        pageNumber: nextPage,
        pageSize: nextPageSize,
        filters: applied,
      });
      setPageStudents(data.students);
      setTotal(data.total);
    } catch {
      setPageStudents([]);
      setTotal(0);
      setStudentError("We couldn't load students. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSponsors();
    getStudents({ pageNumber: 1, pageSize: 10000 })
      .then((data) => setAllStudents(data.students))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStudents(page, pageSize);
  }, [page, pageSize, applied]);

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
    if (!pending.st_id) {
      setDistricts([]);
      return;
    }
    const ids = csvValues(pending.st_id).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getDistricts(id)))
      .then((results) =>
        setDistricts(Array.from(new Map(results.flat().map((d) => [d.distId ?? d.dist_id, d])).values())),
      )
      .catch(() => setDistricts([]));
  }, [pending.st_id]);

  useEffect(() => {
    if (!pending.dist_id) {
      setMandals([]);
      return;
    }
    const ids = csvValues(pending.dist_id).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getMandals(id)))
      .then((results) =>
        setMandals(Array.from(new Map(results.flat().map((m) => [m.mndlId ?? m.mndl_id, m])).values())),
      )
      .catch(() => setMandals([]));
  }, [pending.dist_id]);

  useEffect(() => {
    if (!pending.mndl_id) {
      setVillages([]);
      return;
    }
    const ids = csvValues(pending.mndl_id).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getVillages(id)))
      .then((results) => setVillages(Array.from(new Map(results.flat().map((v) => [v.vilId ?? v.vil_id, v])).values())))
      .catch(() => setVillages([]));
  }, [pending.mndl_id]);

  useEffect(() => {
    if (!pending.vil_id) {
      setSchools([]);
      return;
    }
    const ids = csvValues(pending.vil_id).map(Number).filter(Boolean);
    Promise.all(ids.map((id) => getSchools(id)))
      .then((results) => setSchools(Array.from(new Map(results.flat().map((s) => [s.schId ?? s.sch_id, s])).values())))
      .catch(() => setSchools([]));
  }, [pending.vil_id]);

  const visibleSponsors = useMemo(() => {
    const q = sponsorSearch.trim().toLowerCase();
    const selectedTypes = csvValues(sponsorType);

    return sponsors.filter((s) => {
      if (selectedTypes.length > 0 && !selectedTypes.includes(s.type)) return false;
      if (!q) return true;
      return s.sponsorName.toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q);
    });
  }, [sponsors, sponsorSearch, sponsorType]);

  const sponsorPager = usePagination(visibleSponsors, 10);
  const pageSponsors = sponsorPager.current;

  const sponsorTypeOptions: FilterOption[] = [
    { value: 'Individual', label: 'Individual' },
    { value: 'Organisation', label: 'Organisation' },
  ];
  const genderOptions: FilterOption[] = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' },
  ];

  const orphanOptions: FilterOption[] = [
    { value: 'Orphan', label: 'Orphan' },
    { value: 'Non-Orphan', label: 'Non-Orphan' },
  ];

  const classFilterOptions = useMemo<FilterOption[]>(
    () => [...new Set(allStudents.map((s) => s.class_id))].map((c) => ({ value: c, label: c })),
    [allStudents],
  );

  const stateOptions = useMemo<FilterOption[]>(
    () => states.map((s) => ({ value: String(s.stId ?? s.st_id), label: s.stName ?? s.st_name })),
    [states],
  );
  const districtOptions = useMemo<FilterOption[]>(
    () => districts.map((d) => ({ value: String(d.distId ?? d.dist_id), label: d.distName ?? d.dist_name })),
    [districts],
  );
  const mandalOptions = useMemo<FilterOption[]>(
    () => mandals.map((m) => ({ value: String(m.mndlId ?? m.mndl_id), label: m.mndlName ?? m.mndl_name })),
    [mandals],
  );
  const villageOptions = useMemo<FilterOption[]>(
    () => villages.map((v) => ({ value: String(v.vilId ?? v.vil_id), label: v.vilName ?? v.vil_name })),
    [villages],
  );
  const schoolOptions = useMemo<FilterOption[]>(
    () => schools.map((s) => ({ value: String(s.schId ?? s.sch_id), label: s.schName ?? s.sch_name })),
    [schools],
  );

  const showDistrictFilter = csvValues(pending.st_id).length > 0;
  const showMandalFilter = csvValues(pending.dist_id).length > 0;
  const showVillageFilter = csvValues(pending.mndl_id).length > 0;
  const showSchoolFilter = csvValues(pending.vil_id).length > 0;

  const pageIds = pageStudents.map((s) => s.student_id);
  const allSelected = globalSelection || checkedStudents.length >= total;
  const allPageChecked = allSelected || (pageIds.length > 0 && pageIds.every((id) => checkedStudents.includes(id)));
  const showSelectAllLink = allPageChecked && !allSelected;

  const toggleStudent = (id: number) => {
    if (globalSelection) {
      setGlobalSelection(false);
      setCheckedStudents((prev) => prev.filter((x) => x !== id));
    } else {
      setCheckedStudents((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  const togglePage = () => {
    if (allSelected) {
      setCheckedStudents([]);
      setGlobalSelection(false);
    } else if (allPageChecked) {
      setCheckedStudents((ids) => ids.filter((id) => !pageIds.includes(id)));
    } else {
      setCheckedStudents((ids) => [...new Set([...ids, ...pageIds])]);
    }
  };

  const selectAllMatchingStudents = async () => {
    try {
      const ids = await getStudentIds(applied);
      setCheckedStudents(ids);
      setGlobalSelection(true);
      toast(`All ${ids.length} students matching this search are selected.`, 'success');
    } catch {
      toast('Failed to select all students.', 'error');
    }
  };

  const selectedStudentsPreview = useMemo(() => {
    const map = new Map(allStudents.map((s) => [s.student_id, s.full_name]));
    return checkedStudents.map((id) => ({ id, name: map.get(id) ?? `Student ${id}` }));
  }, [allStudents, checkedStudents]);

  const handleSponsorSelect = (sponsor: SponsorView) => {
    setSelectedSponsor((prev) => (prev?.sponsor_id === sponsor.sponsor_id ? null : sponsor));
  };

  const isPicked = (s: SponsorView) => selectedSponsor?.sponsor_id === s.sponsor_id;
  const activeFilterCount = Object.entries(applied).filter(([key, value]) => key !== 'search' && value).length;
  const selectionCount = allSelected ? total : checkedStudents.length;
  const canAssign = !!selectedSponsor && checkedStudents.length > 0;

  const applyFilters = () => {
    setApplied({ ...pending });
    setPage(1);
    setOpenFilter(null);
  };
  const clearFilters = () => {
    setPending(filtersDefault);
    setApplied(filtersDefault);
    setOpenFilter(null);
    setPage(1);
  };
  const clearSelection = () => {
    setCheckedStudents([]);
    setGlobalSelection(false);
  };

  const filterSelect = (
    key: string,
    label: string,
    value: string,
    options: FilterOption[],
    onChange: (value: string) => void,
    disabled = false,
  ) => (
    <MultiSelectFilter
      filterKey={key}
      label={label}
      value={value}
      options={options}
      openFilter={openFilter}
      setOpenFilter={setOpenFilter}
      disabled={disabled}
      onChange={onChange}
    />
  );

  const sponsorAvatar = (s: SponsorView, size: 'sm' | 'md' = 'sm') => (
    <StudentPhoto name={s.sponsorName} src={s.image_url} size={size} />
  );

  const sponsorRows = pageSponsors.map((s) => [
    <div className="ui-checkCell">
      <input
        type="radio"
        name="assign-sponsor"
        aria-label={`Choose ${s.sponsorName}`}
        checked={isPicked(s)}
        onChange={() => handleSponsorSelect(s)}
        onClick={(e) => e.stopPropagation()}
      />
      <span>{s.sponsor_id}</span>
    </div>,
    <CellMain
      avatar={sponsorAvatar(s)}
      title={<span title={s.sponsorName}>{s.sponsorName}</span>}
      sub={s.email || null}
    />,
    <Tag tone={typeTone(s.type)}>{s.type}</Tag>,
    <span className="ui-num">{contribution(s.contrib)}</span>,
    <span className="ui-num">{s.students_count ?? 0}</span>,
  ]);

  const studentRows = pageStudents.map((s) => {
    const location = [s.vil_name, s.dist_name].filter(Boolean).join(', ');
    return [
      <div className="ui-checkCell">
        <input
          type="checkbox"
          aria-label={`Select ${s.full_name || `student ${s.student_id}`}`}
          checked={checkedStudents.includes(s.student_id)}
          onChange={() => toggleStudent(s.student_id)}
          onClick={(e) => e.stopPropagation()}
        />
        <span>{s.student_id}</span>
      </div>,
      <CellMain
        avatar={<StudentPhoto name={s.full_name} src={s.image_url} size="sm" />}
        title={<span title={s.full_name}>{s.full_name || 'Unnamed student'}</span>}
        sub={s.gender}
      />,
      <span>{s.class_id || '—'}</span>,
      <CellMain
        plain
        title={<span title={s.sch_name}>{s.sch_name || '—'}</span>}
        sub={
          location ? (
            <>
              <FiMapPin aria-hidden="true" />
              {location}
            </>
          ) : null
        }
      />,
      <Tag tone={orphanStatusTone(s.orphan_status)}>{orphanStatusLabel(s.orphan_status)}</Tag>,
      s.sponsorName ? <span title={s.sponsorName}>{s.sponsorName}</span> : <span className="ui-muted">None yet</span>,
    ];
  });

  const confirmAssign = async () => {
    if (!selectedSponsor || checkedStudents.length === 0) return;

    try {
      const createdBy = String(user?.user_id ?? 1);
      await Promise.all(checkedStudents.map((stdId) => assignSponsor(stdId, selectedSponsor.sponsor_id, createdBy)));
      toast('Sponsor assigned successfully.', 'success');
      setConfirmOpen(false);
      clearSelection();
      setSelectedSponsor(null);
      loadSponsors();
      loadStudents(page, pageSize);
    } catch {
      toast('Unable to assign sponsor.', 'error');
    }
  };

  const summary = (
    <aside className="ui-card ui-assignSummary" aria-label="Assignment summary">
      <div className="ui-assignSection">
        <h2 className="ui-assignHeading">Sponsor</h2>
        {selectedSponsor ? (
          <div className="ui-assignPicked">
            <CellMain
              avatar={sponsorAvatar(selectedSponsor, 'md')}
              title={selectedSponsor.sponsorName}
              sub={[selectedSponsor.type, selectedSponsor.nationality].filter(Boolean).join(' · ')}
            />
            <div className="ui-assignAmount">
              <span>Contribution</span>
              <strong>{contribution(selectedSponsor.contrib)}</strong>
            </div>
          </div>
        ) : (
          <p className="ui-assignHint">Pick a sponsor from step 1.</p>
        )}
      </div>

      <div className="ui-assignSection">
        <h2 className="ui-assignHeading">
          Students <span className="ui-countBadge">{selectionCount}</span>
        </h2>
        {checkedStudents.length === 0 ? (
          <p className="ui-assignHint">Tick students in step 2 to add them here.</p>
        ) : (
          <ul className="ui-assignList">
            {selectedStudentsPreview.map((s) => (
              <li key={s.id}>
                <span className="ui-assignListId">{s.id}</span>
                <span className="ui-assignListName" title={s.name}>
                  {s.name}
                </span>
                <IconButton label={`Remove ${s.name}`} onClick={() => toggleStudent(s.id)}>
                  <FiX />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="ui-assignSection">
        <Button className="ui-assignBtn" disabled={!canAssign} onClick={() => setConfirmOpen(true)}>
          Assign sponsor <FiArrowRight />
        </Button>
        <p className="ui-assignHint">The students will be linked to this sponsor. You can reassign later.</p>
      </div>
    </aside>
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Sponsors"
        title="Assign a sponsor"
        subtitle="Choose a sponsor, tick the students they will support, then assign."
        actions={
          <Button variant="secondary" onClick={() => nav(-1)}>
            <FiArrowLeft /> Back
          </Button>
        }
      />

      <div className="ui-assignLayout">
        <div className="ui-assignMain">
          <section className="ui-card">
            <RecordsHeader
              title="1 · Choose a sponsor"
              count={sponsorError ? undefined : visibleSponsors.length}
              actions={
                <div className="ui-assignTools">
                  <div className="ui-assignType">
                    {filterSelect('sponsor_type', 'All types', sponsorType, sponsorTypeOptions, setSponsorType)}
                  </div>
                  <SearchInput value={sponsorSearch} onChange={setSponsorSearch} placeholder="Search sponsors" />
                </div>
              }
            />
            {sponsorError ? (
              <div style={{ padding: '0 20px 12px' }}>
                <Alert
                  action={
                    <Button size="sm" variant="secondary" type="button" onClick={loadSponsors}>
                      <FiRefreshCw /> Retry
                    </Button>
                  }
                >
                  {sponsorError}
                </Alert>
              </div>
            ) : null}
            <div className="ui-onlyWide">
              <DataTable
                loading={sponsorsLoading && sponsors.length === 0}
                emptyText={
                  sponsorError
                    ? "Sponsors couldn't be loaded."
                    : sponsors.length
                      ? 'No sponsors match this search.'
                      : 'No sponsors yet.'
                }
                columns={[
                  { key: 'id', label: <div className="ui-checkCell isSpacer">ID</div>, width: '96px' },
                  { key: 's', label: 'Sponsor' },
                  { key: 't', label: 'Type', width: '140px' },
                  { key: 'c', label: 'Contribution', width: '140px' },
                  { key: 'st', label: 'Students', width: '100px' },
                ]}
                rows={sponsorRows}
                onRowClick={(index) => setSelectedSponsor(pageSponsors[index] ?? null)}
                rowClassName={(index) => (pageSponsors[index] && isPicked(pageSponsors[index]) ? 'isSelected' : '')}
              />
            </div>
            <ul className="ui-pickList ui-onlyNarrow">
              {!sponsorsLoading && pageSponsors.length === 0 ? (
                <li className="ui-assignHint">
                  {sponsorError
                    ? "Sponsors couldn't be loaded."
                    : sponsors.length
                      ? 'No sponsors match this search.'
                      : 'No sponsors yet.'}
                </li>
              ) : null}
              {pageSponsors.map((s) => (
                <li key={s.sponsor_id}>
                  <button
                    type="button"
                    className={`ui-pickItem${isPicked(s) ? ' isSelected' : ''}`}
                    aria-pressed={isPicked(s)}
                    onClick={() => handleSponsorSelect(s)}
                  >
                    <CellMain avatar={sponsorAvatar(s)} title={s.sponsorName} sub={contribution(s.contrib)} />
                    <Tag tone={typeTone(s.type)}>{s.type}</Tag>
                    <span className="ui-pickMark" aria-hidden="true">
                      {isPicked(s) ? <FiCheck /> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {visibleSponsors.length > 0 ? (
              <div className="ui-tableFooter">
                <Pagination
                  total={visibleSponsors.length}
                  page={sponsorPager.page}
                  pageSize={sponsorPager.pageSize}
                  onChange={sponsorPager.setPage}
                  onPageSizeChange={sponsorPager.setPageSize}
                />
              </div>
            ) : null}
          </section>

          <FilterPanel
            activeCount={activeFilterCount}
            onApply={applyFilters}
            onClear={clearFilters}
            search={
              <SearchInput
                value={pending.search}
                onChange={(value) => setPending({ ...pending, search: value })}
                onSubmit={applyFilters}
                placeholder="Search students by name or ID"
              />
            }
          >
            {filterSelect('gender', 'Gender', pending.gender, genderOptions, (value) =>
              setPending({ ...pending, gender: value }),
            )}
            {filterSelect('orphan', 'Family status', pending.orphan_status, orphanOptions, (value) =>
              setPending({ ...pending, orphan_status: value }),
            )}
            {filterSelect('class', 'Class', pending.class_id, classFilterOptions, (value) =>
              setPending({ ...pending, class_id: value }),
            )}
            {filterSelect('state', 'State', pending.st_id, stateOptions, (value) =>
              setPending({ ...pending, st_id: value, dist_id: '', mndl_id: '', vil_id: '', sch_id: '' }),
            )}
            {filterSelect(
              'district',
              'District',
              pending.dist_id,
              districtOptions,
              (value) => setPending({ ...pending, dist_id: value, mndl_id: '', vil_id: '', sch_id: '' }),
              !showDistrictFilter,
            )}
            {filterSelect(
              'mandal',
              'Mandal',
              pending.mndl_id,
              mandalOptions,
              (value) => setPending({ ...pending, mndl_id: value, vil_id: '', sch_id: '' }),
              !showMandalFilter,
            )}
            {filterSelect(
              'village',
              'Village',
              pending.vil_id,
              villageOptions,
              (value) => setPending({ ...pending, vil_id: value, sch_id: '' }),
              !showVillageFilter,
            )}
            {filterSelect(
              'school',
              'School',
              pending.sch_id,
              schoolOptions,
              (value) => setPending({ ...pending, sch_id: value }),
              !showSchoolFilter,
            )}
          </FilterPanel>

          <section className="ui-card">
            <RecordsHeader
              title="2 · Choose students"
              count={studentError ? undefined : total}
              busy={loading && pageStudents.length > 0}
            />

            {checkedStudents.length > 0 || globalSelection ? (
              <div className="ui-bulkBar" role="region" aria-label="Selection">
                <div className="ui-bulkInfo">
                  <strong>
                    {allSelected ? `All ${total} matching students selected` : `${checkedStudents.length} selected`}
                  </strong>
                  {showSelectAllLink ? (
                    <button type="button" className="ui-textBtn" onClick={selectAllMatchingStudents}>
                      Select all {total} matching students
                    </button>
                  ) : null}
                  <button type="button" className="ui-textBtn" onClick={clearSelection}>
                    Clear selection
                  </button>
                </div>
              </div>
            ) : null}

            {studentError ? (
              <div style={{ padding: '0 20px 12px' }}>
                <Alert
                  action={
                    <Button size="sm" variant="secondary" type="button" onClick={() => loadStudents()}>
                      <FiRefreshCw /> Retry
                    </Button>
                  }
                >
                  {studentError}
                </Alert>
              </div>
            ) : null}
            <div className="ui-onlyWide">
              <DataTable
                loading={loading}
                loadingRowCount={Math.min(pageSize, 10)}
                emptyText={
                  studentError
                    ? "Students couldn't be loaded."
                    : activeFilterCount || applied.search
                      ? 'No students match these filters.'
                      : 'No students yet.'
                }
                emptyAction={
                  !studentError && (activeFilterCount || applied.search) ? (
                    <Button size="sm" variant="secondary" type="button" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
                columns={[
                  {
                    key: 'id',
                    label: (
                      <div className="ui-checkCell">
                        <input
                          type="checkbox"
                          aria-label="Select all on this page"
                          checked={allPageChecked && pageIds.length > 0}
                          onChange={togglePage}
                        />
                        <span>ID</span>
                      </div>
                    ),
                    width: '96px',
                  },
                  { key: 's', label: 'Student', width: '230px' },
                  { key: 'class', label: 'Class', width: '80px' },
                  { key: 'sch', label: 'School', width: '240px' },
                  { key: 'orphan', label: 'Family status', width: '140px' },
                  { key: 'cur', label: 'Current sponsor', width: '160px' },
                ]}
                rows={studentRows}
                onRowClick={(index) => pageStudents[index] && toggleStudent(pageStudents[index].student_id)}
                rowClassName={(index) =>
                  pageStudents[index] && checkedStudents.includes(pageStudents[index].student_id) ? 'isSelected' : ''
                }
              />
            </div>
            <ul className="ui-pickList ui-onlyNarrow">
              {!loading && pageStudents.length === 0 ? (
                <li className="ui-assignHint">
                  {studentError
                    ? "Students couldn't be loaded."
                    : activeFilterCount || applied.search
                      ? 'No students match these filters.'
                      : 'No students yet.'}
                </li>
              ) : null}
              {pageStudents.map((s) => {
                const picked = checkedStudents.includes(s.student_id);
                return (
                  <li key={s.student_id}>
                    <button
                      type="button"
                      className={`ui-pickItem${picked ? ' isSelected' : ''}`}
                      aria-pressed={picked}
                      onClick={() => toggleStudent(s.student_id)}
                    >
                      <CellMain
                        avatar={<StudentPhoto name={s.full_name} src={s.image_url} size="sm" />}
                        title={s.full_name || 'Unnamed student'}
                        sub={[s.class_id ? `Class ${s.class_id}` : null, s.sch_name].filter(Boolean).join(' · ')}
                      />
                      <Tag tone={orphanStatusTone(s.orphan_status)}>{orphanStatusLabel(s.orphan_status)}</Tag>
                      <span className="ui-pickMark is-box" aria-hidden="true">
                        {picked ? <FiCheck /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {total > 0 ? (
              <div className="ui-tableFooter">
                <Pagination
                  total={total}
                  page={page}
                  pageSize={pageSize}
                  onChange={setPage}
                  onPageSizeChange={(nextPageSize: number) => {
                    setPageSize(nextPageSize);
                    setPage(1);
                  }}
                />
              </div>
            ) : null}
          </section>
        </div>

        {summary}
      </div>

      <div className="ui-saveBar ui-assignBar" role="region" aria-label="Assign sponsor">
        <div className="ui-saveBarText">
          <b>{selectedSponsor ? selectedSponsor.sponsorName : 'No sponsor chosen'}</b>
          <span>
            {selectionCount} student{selectionCount === 1 ? '' : 's'} selected
          </span>
        </div>
        <Button disabled={!canAssign} onClick={() => setConfirmOpen(true)}>
          Assign <FiArrowRight />
        </Button>
      </div>

      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmAssign}
        title="Assign sponsor?"
        icon="Assign"
        confirmLabel="Yes, assign"
        danger={false}
        cancelDanger={true}
        message={`Link ${selectionCount} student${selectionCount === 1 ? '' : 's'} to ${selectedSponsor?.sponsorName}?`}
      />
    </Page>
  );
}
