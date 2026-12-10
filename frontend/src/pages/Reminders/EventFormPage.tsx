import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import axios from 'axios';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCheck } from 'react-icons/fi';
import { LuCalendarDays, LuImage, LuMapPin } from 'react-icons/lu';
import Button from '../../components/common/Button';
import {
  FormField,
  FormSection,
  FormShell,
  MultiSelectMenu,
  Stepper,
  inputClass,
  type FieldState,
} from '../../components/form';
import { PhotoPicker } from '../../components/form/PhotoPicker';
import { Tag } from '../../components/ui';
import { getDistricts, getMandals, getSchools, getStates, getVillages } from '../../api/locationApi';
import { getClasses } from '../../api/masterApi';
import { createReminder, getReminderById, getReminders, updateReminder, type ReminderDto } from '../../api/remindersApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';

interface EventFormState {
  title: string;
  eventDate: string;
  venue: string;
  description: string;
  bannerImage: string;
  stIdCsv: string;
  distIdsCsv: string;
  mndlIdsCsv: string;
  vilIdsCsv: string;
  schIdsCsv: string;
  classIdsCsv: string;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

type EventFormErrors = Partial<Record<keyof EventFormState, string>>;
type EventLocationOptions = {
  states?: any[];
  districts?: any[];
  mandals?: any[];
  villages?: any[];
  schools?: any[];
  classes?: any[];
};

const init: EventFormState = {
  title: '',
  eventDate: '',
  venue: '',
  description: '',
  bannerImage: '',
  stIdCsv: '',
  distIdsCsv: '',
  mndlIdsCsv: '',
  vilIdsCsv: '',
  schIdsCsv: '',
  classIdsCsv: '',
  status: '',
  createdBy: '',
  createdAt: '',
  updatedAt: '',
};

const steps = [
  { key: 'event', label: 'Event details' },
  { key: 'location', label: 'Who is invited' },
] as const;

type EventFormStep = (typeof steps)[number]['key'];

const eventRequiredFields: (keyof EventFormState)[] = ['title', 'eventDate', 'venue'];

const locationRequiredFields: (keyof EventFormState)[] = ['stIdCsv'];

const requiredFieldLabels: Partial<Record<keyof EventFormState, string>> = {
  title: 'Event Name',
  eventDate: 'Event Date',
  venue: 'Venue',
  stIdCsv: 'State',
};

const requiredMessages: Partial<Record<keyof EventFormState, string>> = {
  title: 'Enter the event name.',
  eventDate: 'Choose the event date.',
  venue: 'Enter the venue.',
  stIdCsv: 'Choose at least one state.',
};

const formatEventStatus = (status?: boolean | null) => {
  if (status === false) return 'Cancelled';
  if (status === true) return 'Active';
  return '';
};

const formatDateTime = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const mapLocationOption = (item: any, idKeys: string[], nameKeys: string[]) => {
  const id = idKeys.map((key) => item?.[key]).find((value) => value !== undefined && value !== null && value !== '');
  const name = nameKeys
    .map((key) => item?.[key])
    .find((value) => value !== undefined && value !== null && String(value).trim() !== '');
  return id && name ? { id: Number(id), name: String(name) } : null;
};

const uniqueOptions = (options: { id: number; name: string }[]) =>
  Array.from(
    new Map(options.filter((option) => option.id && option.name).map((option) => [option.id, option])).values(),
  );

const csvFromIds = (ids: number[]) => Array.from(new Set(ids.filter(Boolean))).join(',');

const reminderToForm = (r: ReminderDto): EventFormState => ({
  ...init,
  title: r.title ?? '',
  eventDate: r.eventDate ?? '',
  venue: r.venue ?? '',
  description: r.description ?? '',
  bannerImage: String((r as any).bannerImage ?? ''),
  stIdCsv: r.stIdCsv ?? '',
  distIdsCsv: r.distIdsCsv ?? '',
  mndlIdsCsv: r.mndlIdsCsv ?? '',
  vilIdsCsv: r.vilIdsCsv ?? '',
  schIdsCsv: r.schIdsCsv ?? '',
  classIdsCsv: r.classIdsCsv ?? '',
  status: formatEventStatus(r.status),
  createdBy: r.createdBy ? String(r.createdBy) : '',
  createdAt: formatDateTime(r.createdAt),
  updatedAt: formatDateTime(r.updatedAt),
});

const stepRequiredFields: Record<EventFormStep, (keyof EventFormState)[]> = {
  event: eventRequiredFields,
  location: locationRequiredFields,
};

const fieldStepMap = steps.reduce(
  (map, step) => {
    stepRequiredFields[step.key].forEach((field) => {
      map[field] = step.key;
    });
    return map;
  },
  {} as Partial<Record<keyof EventFormState, EventFormStep>>,
);

function formatEventName(value: string) {
  return value
    .replace(/[^A-Za-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[A-Za-z]+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

type LocationKey = 'stIdCsv' | 'distIdsCsv' | 'mndlIdsCsv' | 'vilIdsCsv' | 'schIdsCsv' | 'classIdsCsv';
type Option = { id: number; name: string };

const isoDate = (date: Date) => {
  const local = new Date(date);
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
  return local.toISOString().slice(0, 10);
};

function Detail({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'isWide' : undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function EventFormPage({
  embedded = false,
  mode,
  eventId,
  eventSnapshot,
  onCancel,
  locationOptions,
}: {
  embedded?: boolean;
  mode?: 'create' | 'edit' | 'view';
  eventId?: number;
  eventSnapshot?: ReminderDto | null;
  onCancel?: () => void;
  locationOptions?: EventLocationOptions;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const remIdParam = searchParams.get('remId');
  const routeRemId = id ? Number(id) : null;
  const editingRemId = eventId ?? (remIdParam ? Number(remIdParam) : routeRemId);
  const isView = mode === 'view';
  const isEdit = !isView && !!editingRemId;
  const [form, setForm] = useState<EventFormState>(init);
  const [activeStep, setActiveStep] = useState<EventFormStep>('event');
  const [loading, setLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(true);
  const [states, setStates] = useState<{ id: number; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: number; name: string }[]>([]);
  const [mandals, setMandals] = useState<{ id: number; name: string }[]>([]);
  const [villages, setVillages] = useState<{ id: number; name: string }[]>([]);
  const [schools, setSchools] = useState<{ id: number; name: string }[]>([]);
  const [classes, setClassesState] = useState<{ id: number; name: string }[]>([]);
  const [selectedBannerFile, setSelectedBannerFile] = useState<File | Blob | null>(null);
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [validatedFields, setValidatedFields] = useState<Set<keyof EventFormState>>(() => new Set());
  const [touchedFields, setTouchedFields] = useState<Set<keyof EventFormState>>(() => new Set());
  const pendingFocusField = useRef<keyof EventFormState | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const submitAttempted = useRef(false);
  const locationResolveKey = useRef('');

  const activeStepIndex = steps.findIndex((step) => step.key === activeStep);
  const { user } = useAuth();
  const { toast } = useToast();
  const routeEventSnapshot = (location.state as { eventSnapshot?: ReminderDto } | null)?.eventSnapshot;
  const effectiveEventSnapshot = eventSnapshot ?? routeEventSnapshot ?? null;

  const setField = (key: keyof EventFormState, value: string) => {
    if (isView) return;
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setForm((current) => ({ ...current, [key]: value }));
  };

  const setMultiField = (key: LocationKey, ids: number[]) => {
    if (isView) return;
    const csv = ids.join(',');
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setForm((current) => {
      if (key === 'stIdCsv') {
        return { ...current, stIdCsv: csv, distIdsCsv: '', mndlIdsCsv: '', vilIdsCsv: '', schIdsCsv: '' };
      }
      if (key === 'distIdsCsv') {
        return { ...current, distIdsCsv: csv, mndlIdsCsv: '', vilIdsCsv: '', schIdsCsv: '' };
      }
      if (key === 'mndlIdsCsv') {
        return { ...current, mndlIdsCsv: csv, vilIdsCsv: '', schIdsCsv: '' };
      }
      if (key === 'vilIdsCsv') {
        return { ...current, vilIdsCsv: csv, schIdsCsv: '' };
      }
      return { ...current, [key]: csv };
    });
  };

  const touchField = (key: keyof EventFormState) => {
    if (isView) return;
    setTouchedFields((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const focusField = (field: keyof EventFormState) => {
    window.requestAnimationFrame(() => {
      const control = formRef.current?.querySelector<HTMLElement>(`[data-field="${field}"]`);
      if (!control) return;
      control.scrollIntoView({ behavior: 'smooth', block: 'center' });
      control.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    if (!pendingFocusField.current) return;
    const field = pendingFocusField.current;
    pendingFocusField.current = null;
    focusField(field);
  }, [activeStep]);

  useEffect(() => {
    const loadMasterData = async () => {
      setMetaLoading(true);
      try {
        const statesResponse: any[] = await getStates();
        const classesResponse = await getClasses();

        const stateEntries = statesResponse
          .map((item: any) => ({ id: item.stId ?? item.st_id, name: item.stName ?? item.st_name }))
          .filter((s) => !!s.id && !!s.name);
        setStates(stateEntries);

        const classEntries = classesResponse
          .map((item: any) => ({ id: item.classId ?? item.class_id, name: item.className ?? item.class_name }))
          .filter((c) => !!c.id && !!c.name);
        setClassesState(classEntries);

      } catch (error) {
        const errorLabel = error instanceof Error ? error.message : 'Unknown';
        toast(`Unable to load form data. Failed: ${errorLabel}.`, 'error');
      } finally {
        setMetaLoading(false);
      }
    };

    loadMasterData();
  }, [toast]);

  useEffect(() => {
    if (effectiveEventSnapshot) setForm(reminderToForm(effectiveEventSnapshot));
    else if (editingRemId) setForm(init);
    if (isView && (!Number.isInteger(editingRemId) || Number(editingRemId) <= 0)) {
      setForm(init);
      toast('Event not found.', 'error');
      return;
    }
    if (!editingRemId) return;

    let active = true;
    const loadSelectedReminder = async () => {
      setLoading(true);
      try {
        let reminder = await getReminderById(editingRemId);
        if (!active) return;
        if (!reminder) {
          const reminders = await getReminders();
          if (!active) return;
          reminder = reminders.find((item) => item.remId === editingRemId);
        }
        if (!reminder) {
          toast('Event not found.', 'error');
          return;
        }
        setForm(reminderToForm(reminder));
      } catch {
        if (!active) return;
        try {
          const reminders = await getReminders();
          if (!active) return;
          const reminder = reminders.find((item) => item.remId === editingRemId);
          if (reminder) setForm(reminderToForm(reminder));
          else toast('Unable to load event details.', 'error');
        } catch {
          if (active) toast(isView ? 'Unable to load event details.' : 'Unable to load event details for editing.', 'error');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSelectedReminder();
    return () => {
      active = false;
    };
  }, [editingRemId, effectiveEventSnapshot, isView, toast]);

  useEffect(() => {
    if (!isView || !locationOptions) return;

    const nextStates = uniqueOptions([
      ...states,
      ...((locationOptions.states ?? [])
        .map((item) => mapLocationOption(item, ['id', 'stId', 'st_id'], ['name', 'stName', 'st_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);
    const nextDistricts = uniqueOptions([
      ...districts,
      ...((locationOptions.districts ?? [])
        .map((item) => mapLocationOption(item, ['id', 'distId', 'dist_id'], ['name', 'distName', 'dist_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);
    const nextMandals = uniqueOptions([
      ...mandals,
      ...((locationOptions.mandals ?? [])
        .map((item) => mapLocationOption(item, ['id', 'mndlId', 'mndl_id'], ['name', 'mndlName', 'mndl_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);
    const nextVillages = uniqueOptions([
      ...villages,
      ...((locationOptions.villages ?? [])
        .map((item) => mapLocationOption(item, ['id', 'vilId', 'vil_id'], ['name', 'vilName', 'vil_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);
    const nextSchools = uniqueOptions([
      ...schools,
      ...((locationOptions.schools ?? [])
        .map((item) => mapLocationOption(item, ['id', 'schId', 'sch_id'], ['name', 'schName', 'sch_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);
    const nextClasses = uniqueOptions([
      ...classes,
      ...((locationOptions.classes ?? [])
        .map((item) => mapLocationOption(item, ['id', 'classId', 'class_id'], ['name', 'className', 'class_name']))
        .filter(Boolean) as { id: number; name: string }[]),
    ]);

    setStates(nextStates);
    setDistricts(nextDistricts);
    setMandals(nextMandals);
    setVillages(nextVillages);
    setSchools(nextSchools);
    setClassesState(nextClasses);
  }, [isView, locationOptions]);

  const parseCsv = (csv?: string | null) =>
    (csv ?? '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

  const loadDistrictsFn = async (stateIds: number[]) => {
    setDistricts([]);
    setMandals([]);
    setVillages([]);
    setSchools([]);
    if (!stateIds.length) return;
    try {
      const results = await Promise.all(stateIds.map((id) => getDistricts(id)));
      const map = new Map<number, string>();
      results.flat().forEach((item: any) => {
        const id = item.distId ?? item.dist_id;
        const name = item.distName ?? item.dist_name;
        if (id && name) map.set(id, name);
      });
      setDistricts(Array.from(map, ([id, name]) => ({ id, name })));
    } catch {
      toast('Unable to load districts.', 'error');
    }
  };

  const loadMandalsFn = async (districtIds: number[]) => {
    setMandals([]);
    setVillages([]);
    setSchools([]);
    if (!districtIds.length) return;
    try {
      const results = await Promise.all(districtIds.map((id) => getMandals(id)));
      const map = new Map<number, string>();
      results.flat().forEach((item: any) => {
        const id = item.mndlId ?? item.mndl_id;
        const name = item.mndlName ?? item.mndl_name;
        if (id && name) map.set(id, name);
      });
      setMandals(Array.from(map, ([id, name]) => ({ id, name })));
    } catch {
      toast('Unable to load mandals.', 'error');
    }
  };

  const loadVillagesFn = async (mandalIds: number[]) => {
    setVillages([]);
    setSchools([]);
    if (!mandalIds.length) return;
    try {
      const results = await Promise.all(mandalIds.map((id) => getVillages(id)));
      const map = new Map<number, string>();
      results.flat().forEach((item: any) => {
        const id = item.vilId ?? item.vil_id;
        const name = item.vilName ?? item.vil_name;
        if (id && name) map.set(id, name);
      });
      setVillages(Array.from(map, ([id, name]) => ({ id, name })));
    } catch {
      toast('Unable to load villages.', 'error');
    }
  };

  const loadSchoolsFn = async (villageIds: number[]) => {
    setSchools([]);
    if (!villageIds.length) return;
    try {
      const results = await Promise.all(villageIds.map((id) => getSchools(id)));
      const map = new Map<number, string>();
      results.flat().forEach((item: any) => {
        const id = item.schId ?? item.sch_id;
        const name = item.schName ?? item.sch_name;
        if (id && name) map.set(id, name);
      });
      setSchools(Array.from(map, ([id, name]) => ({ id, name })));
    } catch {
      toast('Unable to load schools.', 'error');
    }
  };

  const stIdArray = parseCsv(form.stIdCsv);
  const distIdArray = parseCsv(form.distIdsCsv);
  const mndlIdArray = parseCsv(form.mndlIdsCsv);
  const vilIdArray = parseCsv(form.vilIdsCsv);

  useEffect(() => {
    if ((isView || isEdit) && !stIdArray.length) return;
    void loadDistrictsFn(stIdArray);
  }, [form.stIdCsv, isView, isEdit]);

  useEffect(() => {
    if ((isView || isEdit) && !distIdArray.length) return;
    void loadMandalsFn(distIdArray);
  }, [form.distIdsCsv, isView, isEdit]);

  useEffect(() => {
    if ((isView || isEdit) && !mndlIdArray.length) return;
    void loadVillagesFn(mndlIdArray);
  }, [form.mndlIdsCsv, isView, isEdit]);

  useEffect(() => {
    if ((isView || isEdit) && !vilIdArray.length) return;
    void loadSchoolsFn(vilIdArray);
  }, [form.vilIdsCsv, isView, isEdit]);

  useEffect(() => {
    if ((!isView && !isEdit) || metaLoading || loading) return;

    const resolveKey = [
      form.stIdCsv,
      form.distIdsCsv,
      form.mndlIdsCsv,
      form.vilIdsCsv,
      form.schIdsCsv,
      states.map((item) => item.id).join(','),
    ].join('|');
    if (locationResolveKey.current === resolveKey) return;
    locationResolveKey.current = resolveKey;

    const hasMissing = (ids: number[], options: { id: number; name: string }[]) =>
      ids.some((id) => !options.some((option) => option.id === id));

    const resolveLocationNames = async () => {
      try {
        const wantedStates = parseCsv(form.stIdCsv);
        const wantedDistricts = parseCsv(form.distIdsCsv);
        const wantedMandals = parseCsv(form.mndlIdsCsv);
        const wantedVillages = parseCsv(form.vilIdsCsv);
        const wantedSchools = parseCsv(form.schIdsCsv);

        const districtToState = new Map<number, number>();
        const mandalToDistrict = new Map<number, number>();
        const villageToMandal = new Map<number, number>();
        const schoolToVillage = new Map<number, number>();

        let nextDistricts = districts;
        const needsDistricts = Boolean(
          states.length &&
          (!nextDistricts.length ||
            hasMissing(wantedDistricts, nextDistricts) ||
            wantedMandals.length ||
            wantedVillages.length ||
            wantedSchools.length),
        );
        if (needsDistricts) {
          const districtResults = await Promise.all(states.map((state) => getDistricts(state.id)));
          districtResults.flat().forEach((item: any) => {
            const districtId = Number(item?.distId ?? item?.dist_id);
            const stateId = Number(item?.stId ?? item?.st_id);
            if (districtId && stateId) districtToState.set(districtId, stateId);
          });
          nextDistricts = uniqueOptions([
            ...nextDistricts,
            ...(districtResults
              .flat()
              .map((item: any) =>
                mapLocationOption(item, ['id', 'distId', 'dist_id'], ['name', 'distName', 'dist_name']),
              )
              .filter(Boolean) as { id: number; name: string }[]),
          ]);
          setDistricts(nextDistricts);
        }

        let nextMandals = mandals;
        const needsMandals = Boolean(
          nextDistricts.length &&
          (!nextMandals.length ||
            hasMissing(wantedMandals, nextMandals) ||
            wantedVillages.length ||
            wantedSchools.length),
        );
        if (needsMandals) {
          const districtIds = uniqueOptions(nextDistricts).map((district) => district.id);
          const mandalResults = await Promise.all(districtIds.map((districtId) => getMandals(districtId)));
          mandalResults.flat().forEach((item: any) => {
            const mandalId = Number(item?.mndlId ?? item?.mndl_id);
            const districtId = Number(item?.distId ?? item?.dist_id);
            if (mandalId && districtId) mandalToDistrict.set(mandalId, districtId);
          });
          nextMandals = uniqueOptions([
            ...nextMandals,
            ...(mandalResults
              .flat()
              .map((item: any) =>
                mapLocationOption(item, ['id', 'mndlId', 'mndl_id'], ['name', 'mndlName', 'mndl_name']),
              )
              .filter(Boolean) as { id: number; name: string }[]),
          ]);
          setMandals(nextMandals);
        }

        let nextVillages = villages;
        const needsVillages = Boolean(
          nextMandals.length &&
          (!nextVillages.length || hasMissing(wantedVillages, nextVillages) || wantedSchools.length),
        );
        if (needsVillages) {
          const mandalIds = uniqueOptions(nextMandals).map((mandal) => mandal.id);
          const villageResults = await Promise.all(mandalIds.map((mandalId) => getVillages(mandalId)));
          villageResults.flat().forEach((item: any) => {
            const villageId = Number(item?.vilId ?? item?.vil_id);
            const mandalId = Number(item?.mndlId ?? item?.mndl_id);
            if (villageId && mandalId) villageToMandal.set(villageId, mandalId);
          });
          nextVillages = uniqueOptions([
            ...nextVillages,
            ...(villageResults
              .flat()
              .map((item: any) => mapLocationOption(item, ['id', 'vilId', 'vil_id'], ['name', 'vilName', 'vil_name']))
              .filter(Boolean) as { id: number; name: string }[]),
          ]);
          setVillages(nextVillages);
        }

        let nextSchools = schools;
        const needsSchools = Boolean(
          nextVillages.length && (!nextSchools.length || hasMissing(wantedSchools, nextSchools)),
        );
        if (needsSchools) {
          const villageIds = uniqueOptions(nextVillages).map((village) => village.id);
          const schoolResults = await Promise.all(villageIds.map((villageId) => getSchools(villageId)));
          schoolResults.flat().forEach((item: any) => {
            const schoolId = Number(item?.schId ?? item?.sch_id);
            const villageId = Number(item?.vilId ?? item?.vil_id);
            if (schoolId && villageId) schoolToVillage.set(schoolId, villageId);
          });
          nextSchools = uniqueOptions([
            ...nextSchools,
            ...(schoolResults
              .flat()
              .map((item: any) => mapLocationOption(item, ['id', 'schId', 'sch_id'], ['name', 'schName', 'sch_name']))
              .filter(Boolean) as { id: number; name: string }[]),
          ]);
          setSchools(nextSchools);
        }

        const derivedVillageIds = [
          ...wantedVillages,
          ...(wantedSchools.map((schoolId) => schoolToVillage.get(schoolId)).filter(Boolean) as number[]),
        ];
        const derivedMandalIds = [
          ...wantedMandals,
          ...(derivedVillageIds.map((villageId) => villageToMandal.get(villageId)).filter(Boolean) as number[]),
        ];
        const derivedDistrictIds = [
          ...wantedDistricts,
          ...(derivedMandalIds.map((mandalId) => mandalToDistrict.get(mandalId)).filter(Boolean) as number[]),
        ];
        const derivedStateIds = [
          ...wantedStates,
          ...(derivedDistrictIds.map((districtId) => districtToState.get(districtId)).filter(Boolean) as number[]),
        ];

        setForm((current) => ({
          ...current,
          stIdCsv: current.stIdCsv || csvFromIds(derivedStateIds),
          distIdsCsv: current.distIdsCsv || csvFromIds(derivedDistrictIds),
          mndlIdsCsv: current.mndlIdsCsv || csvFromIds(derivedMandalIds),
          vilIdsCsv: current.vilIdsCsv || csvFromIds(derivedVillageIds),
        }));
      } catch (error) {
        console.error('[EventFormPage] Unable to resolve location names for view mode', error);
      }
    };

    void resolveLocationNames();
  }, [
    isView,
    isEdit,
    metaLoading,
    loading,
    form.stIdCsv,
    form.distIdsCsv,
    form.mndlIdsCsv,
    form.vilIdsCsv,
    form.schIdsCsv,
    states,
  ]);

  const namePattern = /^[A-Za-z\s]+$/;

  const buildValidationErrors = (stepKeys: EventFormStep[]) => {
    const fields = stepKeys.flatMap((step) => stepRequiredFields[step]);
    const nextErrors: EventFormErrors = {};

    fields.forEach((field) => {
      const value = form[field];
      if (value === undefined || value === null || String(value).trim() === '') {
        nextErrors[field] = requiredMessages[field] ?? `${requiredFieldLabels[field] ?? field} is required.`;
      }
    });

    const nameFields: (keyof EventFormState)[] = ['title', 'venue'];
    nameFields.forEach((field) => {
      if (nextErrors[field]) return;
      const value = String(form[field] ?? '').trim();
      if (value.length < 2 || value.length > 100 || !namePattern.test(value)) {
        nextErrors[field] = 'Use letters and spaces only (2 to 100 characters).';
      }
    });

    if (form.eventDate) {
      const today = new Date().toISOString().split('T')[0];
      const maxDate = new Date();
      maxDate.setFullYear(maxDate.getFullYear() + 1);
      const maxDateStr = maxDate.toISOString().split('T')[0];
      if (form.eventDate < today || form.eventDate > maxDateStr) {
        nextErrors.eventDate = 'Pick a date between today and one year from now.';
      }
    }

    return nextErrors;
  };

  const validateAndApply = (stepKeys: EventFormStep[]) => {
    const nextErrors = buildValidationErrors(stepKeys);
    const fieldsToValidate = stepKeys.flatMap((step) => stepRequiredFields[step]);

    setErrors(nextErrors);
    setValidatedFields(new Set(fieldsToValidate));

    const firstInvalid = fieldsToValidate.find((field) => nextErrors[field]);
    if (firstInvalid) {
      const targetStep = fieldStepMap[firstInvalid] ?? activeStep;
      pendingFocusField.current = firstInvalid;
      if (targetStep !== activeStep) setActiveStep(targetStep);
      else focusField(firstInvalid);
      return false;
    }

    return true;
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (isView) {
      setActiveStep(steps[Math.min(steps.length - 1, activeStepIndex + 1)].key);
      return;
    }
    submitAttempted.current = false;
    const nextStep = steps[Math.min(steps.length - 1, activeStepIndex + 1)].key;
    if (!validateAndApply([activeStep])) return;
    setActiveStep(nextStep);
  };

  const goBack = () => {
    setActiveStep(steps[Math.max(0, activeStepIndex - 1)].key);
  };

  const goToStep = (index: number) => {
    if (isView) {
      setActiveStep(steps[index].key);
      return;
    }
    if (index <= activeStepIndex) {
      setActiveStep(steps[index].key);
      return;
    }
    if (index === activeStepIndex + 1) goNext();
  };

  const cancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    if (editingRemId) navigate(-1);
    else navigate('/reminders');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isView) return;
    if (loading) return;
    if (activeStep !== steps[steps.length - 1].key) return;

    submitAttempted.current = true;
    const isValid = validateAndApply(steps.map((step) => step.key));
    if (!isValid) return;

    setLoading(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description?.trim() || null,
        eventDate: form.eventDate,
        venue: form.venue.trim(),
        stIdCsv: form.stIdCsv || null,
        distIdsCsv: form.distIdsCsv || null,
        mndlIdsCsv: form.mndlIdsCsv || null,
        vilIdsCsv: form.vilIdsCsv || null,
        schIdsCsv: form.schIdsCsv || null,
        classIdsCsv: form.classIdsCsv || null,
        imageUrl: selectedBannerFile ? undefined : form.bannerImage || null,
        bannerImage: selectedBannerFile ? undefined : form.bannerImage || null,
        updatedBy: user?.user_id || 1,
      };

      if (editingRemId) {
        await updateReminder(editingRemId, payload as any, selectedBannerFile ?? undefined);
        toast('Event updated successfully.', 'success');
      } else {
        await createReminder(payload as any, selectedBannerFile ?? undefined);
        toast('Event created successfully.', 'success');
      }
      navigate('/reminders');
      navigate('/reminders');
    } catch (error) {
      let serverMessage = '';
      if (axios.isAxiosError(error)) {
        const data: any = error.response?.data;
        serverMessage = String(data?.message ?? data?.error ?? data?.detail ?? '').trim();
      }
      toast(
        serverMessage ? `Unable to save event: ${serverMessage}` : 'Unable to save event. Please try again.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isView) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedBannerFile(file);
    setField('bannerImage', URL.createObjectURL(file));
    e.target.value = '';
  };

  const getFieldState = (key: keyof EventFormState): FieldState => {
    const touched = touchedFields.has(key);
    if (errors[key] && (touched || validatedFields.has(key))) return 'error';
    if (!errors[key] && validatedFields.has(key) && String(form[key] ?? '').trim()) return 'success';
    return 'default';
  };

  const showMessage = (key: keyof EventFormState) => {
    if (fieldStepMap[key] === 'location' && !submitAttempted.current) return false;
    return Boolean(errors[key]) && (touchedFields.has(key) || validatedFields.has(key));
  };

  const optionNames = (ids: number[], options: { id: number; name: string }[]) =>
    ids
      .map((id) => options.find((option) => option.id === id)?.name ?? String(id))
      .filter(Boolean)
      .join(', ') || '-';

  const eventInitials =
    (form.title || 'Event')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'EV';
  const viewClasses = optionNames(parseCsv(form.classIdsCsv), classes);
  const viewLocation =
    [
      optionNames(stIdArray, states),
      optionNames(distIdArray, districts),
      optionNames(mndlIdArray, mandals),
      optionNames(vilIdArray, villages),
      optionNames(parseCsv(form.schIdsCsv), schools),
    ]
      .filter((value) => value && value !== '-')
      .join(', ') || '-';

  const statusTone = /cancel/i.test(form.status) ? 'red' : /active/i.test(form.status) ? 'green' : 'gray';

  if (isView) {
    const orEmpty = (value: string) =>
      value && value !== '-' ? value : <span className="ui-detailEmpty">Not specified</span>;
    const details = (
      <section
        className={embedded ? 'ui-profileView' : 'ui-formSection'}
        aria-label="Event details"
        aria-busy={metaLoading || loading}
      >
        <div className="ui-profileHead isCompact">
          <div className={`ui-photoPreview${form.bannerImage ? ' isWide' : ''}`} aria-hidden="true">
            {form.bannerImage ? (
              <img src={form.bannerImage} alt="" />
            ) : (
              <span className="ui-photoInitials">{eventInitials}</span>
            )}
          </div>
          <div className="ui-profileHeadText">
            <strong>{form.title || 'Untitled event'}</strong>
            {form.status ? <Tag tone={statusTone}>{form.status}</Tag> : null}
          </div>
        </div>
        <dl className="ui-detailGrid">
          <Detail label="Date">{orEmpty(formatDateTime(form.eventDate))}</Detail>
          <Detail label="Venue">{orEmpty(form.venue)}</Detail>
          <Detail label="Classes">{orEmpty(viewClasses)}</Detail>
          <Detail label="Who is invited" wide>
            {orEmpty(viewLocation)}
          </Detail>
          <Detail label="Description" wide>
            {form.description ? <span style={{ whiteSpace: 'pre-wrap' }}>{form.description}</span> : orEmpty('')}
          </Detail>
        </dl>
      </section>
    );

    if (embedded) return details;

    return (
      <FormShell
        title="Event details"
        subtitle="Everything about this event at a glance."
        onClose={cancel}
        footer={
          <Button variant="secondary" type="button" onClick={cancel}>
            Close
          </Button>
        }
      >
        {details}
      </FormShell>
    );
  }

  const isLastStep = activeStep === steps[steps.length - 1].key;
  const today = isoDate(new Date());
  const maxDate = (() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() + 1);
    return isoDate(date);
  })();

  const toOptions = (options: Option[]) => options.map((option) => ({ value: String(option.id), label: option.name }));

  const locationField = (
    key: LocationKey,
    label: string,
    options: Option[],
    selected: number[],
    emptyLabel: string,
    parent?: { ids: number[]; name: string },
  ) => {
    const waiting = !!parent && parent.ids.length === 0;
    const error = showMessage(key) ? errors[key] : undefined;
    return (
      <FormField inputId={`event-${key}`} label={label} error={error} state={getFieldState(key)}>
        <MultiSelectMenu
          inputId={`event-${key}`}
          dataField={key}
          values={selected.map(String)}
          options={toOptions(options)}
          onChange={(values) => setMultiField(key, values.map(Number))}
          onBlur={() => touchField(key)}
          placeholder={waiting ? `Choose a ${parent.name} first` : emptyLabel}
          disabled={waiting}
          invalid={!!error}
          describedBy={`event-${key}-message`}
        />
      </FormField>
    );
  };

  return (
    <form ref={formRef} className="ui-form" onSubmit={submit} noValidate>
      <FormShell
        title={isEdit ? 'Edit event' : 'New event'}
        subtitle={
          isEdit
            ? 'Update the event and save your changes on the last step.'
            : 'Fields marked * are required. Add the details, then choose who is invited.'
        }
        onClose={cancel}
        stepper={
          <Stepper
            steps={steps.map((step) => ({ key: step.key, label: step.label }))}
            activeIndex={activeStepIndex}
            onStepClick={goToStep}
            isDisabled={(index) => index > activeStepIndex + 1}
          />
        }
        footer={
          <>
            {activeStepIndex === 0 ? (
              <Button key="cancel" variant="ghost" type="button" onClick={cancel} className="ui-spacer">
                Cancel
              </Button>
            ) : (
              <Button key="back" variant="secondary" type="button" onClick={goBack} className="ui-spacer">
                <FiArrowLeft /> Back
              </Button>
            )}
            {isLastStep ? (
              <Button key="submit" type="submit" loading={loading} disabled={metaLoading}>
                <FiCheck /> {isEdit ? 'Save changes' : 'Create event'}
              </Button>
            ) : (
              <Button key="next" type="button" onClick={goNext} disabled={metaLoading}>
                Next <FiArrowRight />
              </Button>
            )}
          </>
        }
      >
        {activeStep === 'event' ? (
          <>
            <FormSection
              id="event-details"
              title="Event details"
              description="What is happening, when and where."
              icon={<LuCalendarDays />}
            >
              <div className="ui-formGrid">
                <FormField
                  inputId="event-title"
                  label="Event name*"
                  error={showMessage('title') ? errors.title : undefined}
                  state={getFieldState('title')}
                >
                  <input
                    id="event-title"
                    data-field="title"
                    className={inputClass()}
                    value={form.title}
                    maxLength={100}
                    placeholder="e.g. Annual Sports Day"
                    onChange={(event) => setField('title', formatEventName(event.target.value))}
                    onBlur={() => touchField('title')}
                    aria-invalid={showMessage('title') || undefined}
                    aria-describedby="event-title-message"
                  />
                </FormField>
                <FormField
                  inputId="event-eventDate"
                  label="Date*"
                  error={showMessage('eventDate') ? errors.eventDate : undefined}
                  state={getFieldState('eventDate')}
                >
                  <input
                    id="event-eventDate"
                    data-field="eventDate"
                    type="date"
                    className={inputClass()}
                    value={form.eventDate}
                    min={today}
                    max={maxDate}
                    onChange={(event) => setField('eventDate', event.target.value)}
                    onBlur={() => touchField('eventDate')}
                    aria-invalid={showMessage('eventDate') || undefined}
                    aria-describedby="event-eventDate-message"
                  />
                </FormField>
                <FormField
                  inputId="event-venue"
                  label="Venue*"
                  error={showMessage('venue') ? errors.venue : undefined}
                  state={getFieldState('venue')}
                  className="isWide"
                >
                  <input
                    id="event-venue"
                    data-field="venue"
                    className={inputClass()}
                    value={form.venue}
                    maxLength={100}
                    placeholder="e.g. ZPHS School Ground"
                    onChange={(event) => setField('venue', formatEventName(event.target.value))}
                    onBlur={() => touchField('venue')}
                    aria-invalid={showMessage('venue') || undefined}
                    aria-describedby="event-venue-message"
                  />
                </FormField>
                <FormField inputId="event-description" label="Description" className="isWide">
                  <textarea
                    id="event-description"
                    data-field="description"
                    className="ui-input ui-textarea"
                    rows={3}
                    value={form.description}
                    placeholder="What should families and volunteers know?"
                    onChange={(event) => setField('description', event.target.value)}
                  />
                </FormField>
              </div>
            </FormSection>

            <FormSection
              id="event-banner"
              title="Banner"
              description="Optional. A wide image shown on the event card."
              icon={<LuImage />}
            >
              <PhotoPicker
                id="event-banner"
                noun="banner"
                wide
                allowCamera={false}
                minBytes={null}
                maxBytes={null}
                value={form.bannerImage}
                onSelect={(file) => {
                  setSelectedBannerFile(file);
                  setField('bannerImage', URL.createObjectURL(file));
                }}
                onClear={() => {
                  setSelectedBannerFile(null);
                  setField('bannerImage', '');
                }}
              />
            </FormSection>
          </>
        ) : (
          <FormSection
            id="event-location"
            title="Who is invited"
            description="Pick at least one state. Each level narrows the next; leave a level empty to include all of it."
            icon={<LuMapPin />}
          >
            <div className="ui-formGrid">
              {locationField('stIdCsv', 'State*', states, stIdArray, 'Select states')}
              {locationField('distIdsCsv', 'District', districts, distIdArray, 'All districts', {
                ids: stIdArray,
                name: 'state',
              })}
              {locationField('mndlIdsCsv', 'Mandal', mandals, mndlIdArray, 'All mandals', {
                ids: distIdArray,
                name: 'district',
              })}
              {locationField('vilIdsCsv', 'Village', villages, vilIdArray, 'All villages', {
                ids: mndlIdArray,
                name: 'mandal',
              })}
              {locationField('schIdsCsv', 'School', schools, parseCsv(form.schIdsCsv), 'All schools', {
                ids: vilIdArray,
                name: 'village',
              })}
              {locationField('classIdsCsv', 'Class', classes, parseCsv(form.classIdsCsv), 'All classes')}
            </div>
          </FormSection>
        )}
      </FormShell>
    </form>
  );
}
