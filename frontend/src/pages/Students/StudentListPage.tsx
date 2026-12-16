import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { deactivateStudents, exportStudentsCsv, getStudentIds, getStudents } from '../../api/studentApi';
import { getClasses } from '../../api/masterApi';
import { getStates, getDistricts, getMandals, getVillages, getSchools } from '../../api/locationApi';
import { getParentOccupations, getAcademicYears } from '../../api/studentService';
import { getSponsorById } from '../../api/sponsorApi';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import DataTable from '../../components/common/DataTable';
import Pagination from '../../components/common/Pagination';
import StudentPhoto from '../../components/common/StudentPhoto';
import SponsorDetailsModal from '../../components/common/SponsorDetailsModal';
import ImportModal from '../../components/common/ImportModal';
import MultiSelectFilter, { csvValues } from '../../components/common/MultiSelectFilter';
import type { FilterOption } from '../../components/common/MultiSelectFilter';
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
  Skeleton,
  SortHeader,
  StatCard,
  StatGrid,
  Tag,
  type Tone,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import type { StudentFilters, StudentView, SponsorView } from '../../types';
import StudentDetailModal from './StudentDetailModal';
import {
  FiDownload,
  FiEdit2,
  FiHeart,
  FiInbox,
  FiMapPin,
  FiPlus,
  FiTrash2,
  FiUpload,
  FiUser,
  FiUsers,
} from 'react-icons/fi';
import { FaMars, FaVenus } from 'react-icons/fa';

const formatCount = (value: number) => new Intl.NumberFormat('en-IN').format(value);
const percentOf = (value: number, total: number) => (total ? `${Math.round((value / total) * 100)}%` : '0%');
const defaults: StudentFilters = {
  search: '',
  gender: '',
  class_id: '',
  academic_year_id: '',
  dist_id: '',
  st_id: '',
  mndl_id: '',
  vil_id: '',
  sch_id: '',
  orphan_status: '',
  parent_type: '',
  parent_occupation: '',
  sponsor_status: '',
  is_active: '',
};
/* Search, filters, page, page size and sort live in the URL, so Back, reload and shared links keep them. */
const PAGE_SIZES = [5, 10, 25, 50, 100]; // same options as the Pagination control
const readFilters = (params: URLSearchParams): StudentFilters => {
  const next = { ...defaults };
  (Object.keys(defaults) as (keyof StudentFilters)[]).forEach((key) => {
    const value = params.get(key);
    if (value) (next as Record<keyof StudentFilters, string>)[key] = value;
  });
  if (!['', 'assigned', 'unassigned'].includes(next.sponsor_status)) next.sponsor_status = '';
  return next;
};
const readPage = (params: URLSearchParams) => Math.max(1, Number(params.get('page')) || 1);
const readPageSize = (params: URLSearchParams) => {
  const size = Number(params.get('size'));
  return PAGE_SIZES.includes(size) ? size : 10;
};
const readSortDirection = (params: URLSearchParams): 'ASC' | 'DESC' | null => {
  const dir = params.get('dir');
  return dir === 'ASC' || dir === 'DESC' ? dir : null;
};

const orphanStatusLabel = (value?: string | null) =>
  value === '3' ? 'Orphan' : value === '2' ? 'Semi Orphan' : value || 'N/A';
const orphanStatusTone = (value?: string | null): Tone => {
  const label = orphanStatusLabel(value).toLowerCase();
  if (label.includes('orphan') && !label.includes('semi')) return 'purple';
  if (label.includes('semi') || label.includes('single')) return 'blue';
  return 'gray';
};
const getSponsorDisplayName = (student: StudentView) => student.sponsorName ?? null;
const academicStatusLabel = (value?: string | null) =>
  value === '1'
    ? 'Active'
    : value === '2'
      ? 'Completed'
      : value === '3'
        ? 'Transferred'
        : value === '4'
          ? 'Dropped'
          : value || 'N/A';
const academicStatusTone = (value?: string | null): Tone =>
  value === '3' ? 'amber' : value === '4' ? 'red' : value === '2' ? 'blue' : 'green';

export default function StudentListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState<StudentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(() => readPage(searchParams));
  const [pageSize, setPageSize] = useState(() => readPageSize(searchParams));
  const [total, setTotal] = useState(0);
  const [boysCount, setBoysCount] = useState(0);
  const [girlsCount, setGirlsCount] = useState(0);
  const [sponsoredCount, setSponsoredCount] = useState(0);
  const [orphansCount, setOrphansCount] = useState(0);
  const [pending, setPending] = useState(() => readFilters(searchParams));
  const [applied, setApplied] = useState(() => readFilters(searchParams));
  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [mandals, setMandals] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);
  const [schools, setSchools] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [parentOccupationOptions, setParentOccupationOptions] = useState<FilterOption[]>([]);
  const [selected, setSelected] = useState<StudentView | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [globalSelection, setGlobalSelection] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [singleDelete, setSingleDelete] = useState<number | null>(null);
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [sponsorDetails, setSponsorDetails] = useState<SponsorView | null>(null);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<string | null>(() =>
    readSortDirection(searchParams) ? searchParams.get('sort') : null,
  );
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC' | null>(() => readSortDirection(searchParams));
  const [showImport, setShowImport] = useState(false);
  const nav = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const totalStudents = total;
  const totalBoys = boysCount;
  const totalGirls = girlsCount;
  const totalSponsored = sponsoredCount;
  const totalOrphans = orphansCount;
  // When the request fails the counts are unknown, not zero: show a dash instead of claiming "0 students".
  const unavailable = Boolean(error);
  const statValue = (value: number) => (unavailable ? '—' : formatCount(value));
  const statNote = (note: string) => (unavailable ? 'Not available right now' : note);

  const load = async (nextPage = page, nextPageSize = pageSize) => {
    const scrollY = window.scrollY;
    const hasRows = students.length > 0;
    setLoading(!hasRows);
    setFetching(hasRows);
    setError(null);
    try {
      const data = await getStudents({
        pageNumber: nextPage,
        pageSize: nextPageSize,
        filters: applied,
        sortColumn: sortColumn ?? undefined,
        sortDirection: sortDirection ?? undefined,
      });
      setStudents(data.students);
      setTotal(data.total);
      setBoysCount(data.boysCount);
      setGirlsCount(data.girlsCount);
      setSponsoredCount(data.sponsoredCount);
      setOrphansCount(data.orphansCount);
    } catch {
      setStudents([]);
      setTotal(0);
      setBoysCount(0);
      setGirlsCount(0);
      setSponsoredCount(0);
      setOrphansCount(0);
      setChecked([]);
      setGlobalSelection(false);
      setError("Couldn't load students. Check your connection and try again.");
    } finally {
      setLoading(false);
      setFetching(false);
      requestAnimationFrame(() => {
        window.scrollTo({ top: scrollY, behavior: 'auto' });
      });
    }
  };

  useEffect(() => {
    load(page, pageSize);
  }, [page, pageSize, applied, sortColumn, sortDirection]);

  // Mirror the list state into the URL (replace, so paging does not flood the history).
  useEffect(() => {
    const next = new URLSearchParams();
    (Object.keys(applied) as (keyof StudentFilters)[]).forEach((key) => {
      if (applied[key]) next.set(key, applied[key]);
    });
    if (page > 1) next.set('page', String(page));
    if (pageSize !== 10) next.set('size', String(pageSize));
    if (sortColumn && sortDirection) {
      next.set('sort', sortColumn);
      next.set('dir', sortDirection);
    }
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [applied, page, pageSize, sortColumn, sortDirection]);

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

  useEffect(() => {
    let mounted = true;
    getClasses()
      .then((data) => {
        if (mounted) setClasses(data);
      })
      .catch(() => {
        if (mounted) setClasses([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    getAcademicYears()
      .then((data) => {
        if (mounted) setAcademicYears(data);
      })
      .catch(() => {
        if (mounted) setAcademicYears([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    getParentOccupations()
      .then((data) => {
        if (mounted) setParentOccupationOptions(data.map((o) => ({ value: o.value, label: o.label })));
      })
      .catch(() => {
        if (mounted) setParentOccupationOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const districtDisabled = csvValues(pending.st_id).length === 0;
  const mandalDisabled = csvValues(pending.dist_id).length === 0;
  const villageDisabled = csvValues(pending.mndl_id).length === 0;
  const schoolDisabled = csvValues(pending.vil_id).length === 0;
  const parentOccupationDisabled = pending.parent_type === '' || pending.parent_type === 'orphan';
  const stateHasSelection = csvValues(pending.st_id).length > 0;
  const districtHasSelection = csvValues(pending.dist_id).length > 0;
  const mandalHasSelection = csvValues(pending.mndl_id).length > 0;
  const villageHasSelection = csvValues(pending.vil_id).length > 0;
  const parentTypeHasSelection = csvValues(pending.parent_type).length > 0;
  const showParentOccupation = parentTypeHasSelection && !csvValues(pending.parent_type).includes('orphan');
  const filteredStates = states;
  const stateOptions = filteredStates.map((s) => ({
    value: String(s.stId ?? s.st_id),
    label: s.stName ?? s.st_name,
  }));
  const districtOptions = districts.map((d) => ({
    value: String(d.distId ?? d.dist_id),
    label: d.distName ?? d.dist_name,
  }));
  const mandalOptions = mandals.map((m) => ({
    value: String(m.mndlId ?? m.mndl_id),
    label: m.mndlName ?? m.mndl_name,
  }));
  const villageOptions = villages.map((v) => ({
    value: String(v.vilId ?? v.vil_id),
    label: v.vilName ?? v.vil_name,
  }));
  const schoolOptions = schools.map((s) => ({
    value: String(s.schId ?? s.sch_id),
    label: s.schName ?? s.sch_name,
  }));
  const classOptions = classes.map((c) => ({
    value: String(c.classId ?? c.class_id),
    label: c.className ?? c.class_name,
  }));
  const academicYearOptions = academicYears.map((y) => ({
    value: String(y.academicYearId ?? y.academic_year_id),
    label: y.academicYearName ?? y.academic_year_name,
  }));
  const genderOptions = [
    { value: '1', label: 'Male' },
    { value: '2', label: 'Female' },
    { value: '3', label: 'Other' },
  ];
  const orphanOptions = [
    { value: '1', label: 'Both Parents' },
    { value: '3', label: 'Orphan' },
    { value: '2', label: 'Single Parent' },
  ];
  const parentTypeOptions = [
    { value: 'single_mother', label: 'Single Mother' },
    { value: 'single_father', label: 'Single Father' },
    { value: 'both_alive', label: 'Both Parents Alive' },
    { value: 'orphan', label: 'Orphan' },
  ];
  const pageIds = students.map((s) => s.student_id);
  const allSelected = globalSelection || checked.length >= total;
  const hasSelection = globalSelection || checked.length > 0;
  const allPageChecked = allSelected || (pageIds.length > 0 && pageIds.every((id) => checked.includes(id)));
  const showSelectAllLink = allPageChecked && !allSelected;

  const toggle = (id: number) => {
    if (globalSelection) {
      setGlobalSelection(false);
      getStudentIds(applied)
        .then((allIds) => {
          setChecked(allIds.filter((x) => x !== id));
        })
        .catch(() => setChecked([]));
    } else {
      setChecked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    }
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

  const selectAllMatchingStudents = async () => {
    try {
      const ids = await getStudentIds(applied);
      setChecked(ids);
      setGlobalSelection(true);
      toast(`All ${ids.length} students matching this search are selected.`, 'success');
    } catch {
      toast('Failed to select all students.', 'error');
    }
  };

  const confirmBulkDelete = async () => {
    let ids = checked;
    if (globalSelection && ids.length === 0) {
      ids = await getStudentIds(applied);
    }
    await deactivateStudents(ids, user?.username ?? 'admin');
    const removedCount = ids.length;
    setChecked([]);
    setGlobalSelection(false);
    setBulkOpen(false);
    toast(`${removedCount} students removed.`, 'success');
    load(page, pageSize);
  };

  const confirmSingleDelete = async () => {
    if (!singleDelete) return;
    await deactivateStudents([singleDelete], user?.username ?? 'admin');
    setSingleDelete(null);
    toast('Student removed.', 'success');
    load(page, pageSize);
  };

  const openSponsor = async (id: number) => {
    setSponsorDetails(null);
    const sp = await getSponsorById(id);
    if (sp) setSponsorDetails(sp);
    setSponsorOpen(true);
  };

  const handleSort = (column: string) => {
    setPage(1);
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
    setPage(1);
  };

  const handleExportCsv = async () => {
    const blob = await exportStudentsCsv({
      filters: applied,
      sortColumn: sortColumn ?? undefined,
      sortDirection: sortDirection ?? undefined,
      studentIds: allSelected ? undefined : checked.length ? checked : undefined,
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'students.xlsx';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const sortHeader = (label: string, column: string) => (
    <SortHeader
      label={label}
      active={sortColumn === column}
      direction={sortDirection}
      onSort={() => handleSort(column)}
    />
  );

  const clearFilters = () => {
    setPending(defaults);
    setApplied(defaults);
    setPage(1);
    setOpenFilter(null);
  };
  const applyFilters = () => {
    setApplied({ ...pending });
    setPage(1);
    setOpenFilter(null);
  };
  const activeFilterCount = (Object.keys(defaults) as Array<keyof StudentFilters>).filter(
    (key) => key !== 'search' && Boolean(applied[key]),
  ).length;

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

  const rows = students.map((s) => {
    const dob = new Date(s.dob);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const hasBirthdayPassed =
      today.getMonth() > dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
    if (!hasBirthdayPassed) age -= 1;
    const location = [s.vil_name, s.dist_name].filter(Boolean).join(', ');
    const sponsorName = getSponsorDisplayName(s);
    return [
      <div className="ui-checkCell">
        <input
          aria-label={`Select ${s.full_name}`}
          type="checkbox"
          checked={checked.includes(s.student_id)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle(s.student_id)}
        />
        <span>{s.student_id}</span>
      </div>,
      <CellMain
        avatar={<StudentPhoto name={s.full_name} src={s.image_url} size="sm" />}
        title={<span title={s.full_name}>{s.full_name || 'Unnamed student'}</span>}
        sub={s.gender}
        onTitleClick={() => setSelected(s)}
      />,
      <span>{Number.isFinite(age) ? age : '—'}</span>,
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
      <CellMain
        plain
        title={<span title={s.guardian_full_name}>{s.guardian_full_name || '—'}</span>}
        sub={s.guardian_relation_name || null}
      />,
      <Tag tone={orphanStatusTone(s.orphan_status)}>{orphanStatusLabel(s.orphan_status)}</Tag>,
      <Tag tone={academicStatusTone(s.status)} dot>
        {academicStatusLabel(s.status)}
      </Tag>,
      s.annualResult ? (
        <Tag tone={s.annualResult === 'PASS' ? 'green' : 'red'}>{s.annualResult === 'PASS' ? 'Pass' : 'Fail'}</Tag>
      ) : (
        <span className="ui-muted">—</span>
      ),
      s.sponsor_id ? (
        <button
          type="button"
          className="ui-cellLink"
          onClick={(e) => {
            e.stopPropagation();
            openSponsor(s.sponsor_id!);
          }}
          title={sponsorName ?? 'View sponsor'}
        >
          {sponsorName ?? 'View sponsor'}
        </button>
      ) : (
        <span className="ui-muted">Not assigned</span>
      ),
      <div className="ui-rowActions" onClick={(e) => e.stopPropagation()}>
        <IconButton label={`Edit ${s.full_name}`} onClick={() => nav(`/students/edit/${s.student_id}`)}>
          <FiEdit2 />
        </IconButton>
        <IconButton label={`Remove ${s.full_name}`} tone="danger" onClick={() => setSingleDelete(s.student_id)}>
          <FiTrash2 />
        </IconButton>
      </div>,
    ];
  });

  return (
    <Page>
      <PageHeader
        title="Students"
        subtitle="Everyone enrolled in the programme, with their school, guardian and sponsor."
        actions={
          <>
            <Button variant="secondary" type="button" onClick={() => setShowImport(true)}>
              <FiUpload /> Import
            </Button>
            <Button type="button" onClick={() => nav('/students/add')}>
              <FiPlus /> Add student
            </Button>
          </>
        }
      />

      <StatGrid label="Student summary" compact>
        <StatCard
          icon={<FiUsers />}
          label="Total students"
          value={statValue(totalStudents)}
          note={statNote('Matching current filters')}
          loading={loading}
        />
        <StatCard
          icon={<FaMars />}
          label="Boys"
          value={statValue(totalBoys)}
          note={statNote(`${percentOf(totalBoys, totalStudents)} of students`)}
          loading={loading}
        />
        <StatCard
          icon={<FaVenus />}
          label="Girls"
          value={statValue(totalGirls)}
          note={statNote(`${percentOf(totalGirls, totalStudents)} of students`)}
          loading={loading}
        />
        <StatCard
          icon={<FiHeart />}
          label="Sponsored"
          value={statValue(totalSponsored)}
          note={statNote(`${formatCount(Math.max(0, totalStudents - totalSponsored))} still need a sponsor`)}
          loading={loading}
        />
        <StatCard
          icon={<FiUser />}
          label="Orphans"
          value={statValue(totalOrphans)}
          note={statNote('Lost both parents')}
          loading={loading}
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
            placeholder="Search by name or student ID"
          />
        }
      >
        {filterSelect('gender', 'Gender', pending.gender, genderOptions, (value) =>
          setPending({ ...pending, gender: value }),
        )}
        {filterSelect('orphan', 'Family status', pending.orphan_status, orphanOptions, (value) =>
          setPending({ ...pending, orphan_status: value }),
        )}
        {filterSelect('academicYear', 'Academic year', pending.academic_year_id, academicYearOptions, (value) =>
          setPending({ ...pending, academic_year_id: value }),
        )}
        {filterSelect('class', 'Class', pending.class_id, classOptions, (value) =>
          setPending({ ...pending, class_id: value }),
        )}
        {filterSelect('parentType', 'Parent type', pending.parent_type, parentTypeOptions, (value) =>
          setPending({
            ...pending,
            parent_type: value,
            parent_occupation: value === '' || value === 'orphan' ? '' : pending.parent_occupation,
          }),
        )}
        {showParentOccupation
          ? filterSelect(
              'parentOccupation',
              'Parent occupation',
              pending.parent_occupation,
              parentOccupationOptions,
              (value) => setPending({ ...pending, parent_occupation: value }),
              parentOccupationDisabled,
            )
          : null}
        {filterSelect('state', 'State', pending.st_id, stateOptions, (value) =>
          setPending({ ...pending, st_id: value, dist_id: '', mndl_id: '', vil_id: '', sch_id: '' }),
        )}
        {stateHasSelection
          ? filterSelect(
              'district',
              'District',
              pending.dist_id,
              districtOptions,
              (value) => setPending({ ...pending, dist_id: value, mndl_id: '', vil_id: '', sch_id: '' }),
              districtDisabled,
            )
          : null}
        {districtHasSelection
          ? filterSelect(
              'mandal',
              'Mandal',
              pending.mndl_id,
              mandalOptions,
              (value) => setPending({ ...pending, mndl_id: value, vil_id: '', sch_id: '' }),
              mandalDisabled,
            )
          : null}
        {mandalHasSelection
          ? filterSelect(
              'village',
              'Village',
              pending.vil_id,
              villageOptions,
              (value) => setPending({ ...pending, vil_id: value, sch_id: '' }),
              villageDisabled,
            )
          : null}
        {villageHasSelection
          ? filterSelect(
              'school',
              'School',
              pending.sch_id,
              schoolOptions,
              (value) => setPending({ ...pending, sch_id: value }),
              schoolDisabled,
            )
          : null}
      </FilterPanel>

      <section className="ui-card">
        <RecordsHeader title="Student records" count={unavailable ? undefined : total} busy={fetching} />

        {error ? (
          <div style={{ padding: '0 20px 12px' }}>
            <Alert
              action={
                <Button size="sm" variant="secondary" type="button" onClick={() => load(page, pageSize)}>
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
                  ? `All ${formatCount(total)} students selected`
                  : `${formatCount(checked.length)} selected`}
              </strong>
              {showSelectAllLink ? (
                <button type="button" className="ui-textBtn" onClick={selectAllMatchingStudents}>
                  Select all {formatCount(total)} matching students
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
              <Button size="sm" variant="secondary" type="button" onClick={handleExportCsv}>
                <FiDownload /> Export
              </Button>
              <Button size="sm" variant="danger" type="button" onClick={() => setBulkOpen(true)}>
                <FiTrash2 /> Remove
              </Button>
            </div>
          </div>
        ) : null}

        <div className="ui-onlyWide">
          <DataTable
            loading={loading}
            loadingRowCount={Math.min(pageSize, 10)}
            emptyText={
              unavailable
                ? "Student records couldn't be loaded."
                : activeFilterCount || applied.search
                  ? 'No students match these filters.'
                  : 'No students yet. Add your first student to get started.'
            }
            emptyAction={
              unavailable ? null : activeFilterCount || applied.search ? (
                <Button size="sm" variant="secondary" type="button" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" type="button" onClick={() => nav('/students/add')}>
                  <FiPlus /> Add student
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
                    {sortHeader('ID', 'student_id')}
                  </div>
                ),
                width: '96px',
              },
              { key: 'student', label: sortHeader('Student', 'student_name'), width: '230px' },
              { key: 'age', label: sortHeader('Age', 'age'), width: '76px' },
              { key: 'grade', label: sortHeader('Class', 'class_name'), width: '84px' },
              { key: 'school', label: 'School', width: '220px' },
              { key: 'guardian', label: 'Guardian', width: '180px' },
              { key: 'orphan', label: 'Family status', width: '140px' },
              { key: 'acadStatus', label: 'Academic status', width: '150px' },
              { key: 'result', label: 'Result', width: '90px' },
              { key: 'sponsor', label: 'Sponsor', width: '150px' },
              { key: 'actions', label: <span className="ui-srOnly">Actions</span>, width: '88px', align: 'right' },
            ]}
            rows={rows}
            onRowClick={(index) => setSelected(students[index] ?? null)}
            rowClassName={(index) => {
              const student = students[index];
              return student && checked.includes(student.student_id) ? 'isSelected' : '';
            }}
            footer={
              total > 0 ? (
                <Pagination
                  total={total}
                  page={page}
                  pageSize={pageSize}
                  onChange={setPage}
                  onPageSizeChange={(nextPageSize) => {
                    setPageSize(nextPageSize);
                    setPage(1);
                  }}
                />
              ) : null
            }
          />
        </div>

        {/* Phones: one row per student with the fields people scan for, instead of a sideways-scrolling table */}
        <ul className="ui-recordList ui-onlyNarrow" aria-label="Student records">
          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <li className="ui-recordItem" key={`sk-${i}`} aria-hidden="true">
                  <div className="ui-recordMain">
                    <Skeleton width="60%" height={14} />
                    <Skeleton width="85%" height={12} />
                  </div>
                </li>
              ))
            : students.map((s) => {
                const isChecked = checked.includes(s.student_id);
                const sponsorName = getSponsorDisplayName(s);
                return (
                  <li className={`ui-recordItem${isChecked ? ' isSelected' : ''}`} key={s.student_id}>
                    <input
                      aria-label={`Select ${s.full_name}`}
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggle(s.student_id)}
                    />
                    <div className="ui-recordMain">
                      <CellMain
                        avatar={<StudentPhoto name={s.full_name} src={s.image_url} size="sm" />}
                        title={s.full_name || 'Unnamed student'}
                        sub={[`#${s.student_id}`, s.class_id ? `Class ${s.class_id}` : null, s.sch_name]
                          .filter(Boolean)
                          .join(' · ')}
                        onTitleClick={() => setSelected(s)}
                      />
                      <div className="ui-recordTags">
                        <Tag tone={academicStatusTone(s.status)} dot>
                          {academicStatusLabel(s.status)}
                        </Tag>
                        {s.annualResult ? (
                          <Tag tone={s.annualResult === 'PASS' ? 'green' : 'red'}>
                            {s.annualResult === 'PASS' ? 'Pass' : 'Fail'}
                          </Tag>
                        ) : null}
                        {s.sponsor_id ? (
                          <button type="button" className="ui-cellLink" onClick={() => openSponsor(s.sponsor_id!)}>
                            {sponsorName ?? 'View sponsor'}
                          </button>
                        ) : (
                          <span className="ui-muted">No sponsor</span>
                        )}
                      </div>
                    </div>
                    <div className="ui-rowActions">
                      <IconButton label={`Edit ${s.full_name}`} onClick={() => nav(`/students/edit/${s.student_id}`)}>
                        <FiEdit2 />
                      </IconButton>
                      <IconButton
                        label={`Remove ${s.full_name}`}
                        tone="danger"
                        onClick={() => setSingleDelete(s.student_id)}
                      >
                        <FiTrash2 />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
        </ul>
        {!loading && !students.length ? (
          <div className="ui-onlyNarrow" style={{ justifyContent: 'center' }}>
            <EmptyState
              icon={<FiInbox />}
              text={
                unavailable
                  ? "Student records couldn't be loaded."
                  : activeFilterCount || applied.search
                    ? 'No students match these filters.'
                    : 'No students yet.'
              }
            />
          </div>
        ) : null}
        {total > 0 ? (
          <div className="ui-tableFooter ui-onlyNarrow">
            <Pagination
              total={total}
              page={page}
              pageSize={pageSize}
              onChange={setPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </section>

      <StudentDetailModal student={selected} onClose={() => setSelected(null)} />
      <SponsorDetailsModal open={sponsorOpen} sponsor={sponsorDetails} onClose={() => setSponsorOpen(false)} />
      <ImportModal
        open={showImport}
        onClose={() => {
          setShowImport(false);
          load(page, pageSize);
        }}
      />

      <ConfirmModal
        open={singleDelete !== null}
        onClose={() => setSingleDelete(null)}
        onConfirm={confirmSingleDelete}
        title="Remove student?"
        message="This student will be removed from the active list."
        confirmLabel="Remove student"
      />
      <ConfirmModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onConfirm={confirmBulkDelete}
        title={`Remove ${formatCount(allSelected ? total : checked.length)} students?`}
        message="The selected students will be removed from the active list."
        confirmLabel="Remove students"
      />
    </Page>
  );
}
