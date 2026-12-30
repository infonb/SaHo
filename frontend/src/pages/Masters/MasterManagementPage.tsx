import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  checkMasterDependencies,
  createMaster,
  deleteMaster,
  getMasterDetail,
  getMasters,
  updateMaster,
  type DependencyCheck,
  type MasterPage,
} from '../../api/masterApi';
import { getStates, getDistricts, getMandals } from '../../api/locationApi';
import { getClassesByCourse } from '../../api/studentService';
import Button from '../../components/common/Button';
import { FormField, SelectMenu, cleanLabel } from '../../components/form';
import { Alert, EmptyState, IconButton, Page, PageHeader, RecordsHeader, SearchInput } from '../../components/ui';
import { masterGroups } from '../../components/layout/navigation';
import ConfirmModal from '../../components/common/ConfirmModal';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { useToast } from '../../hooks/useToast';
import { FiDatabase, FiEdit2, FiEye, FiPlus, FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import {
  masterConfigMap,
  type MasterConfig,
  type MasterField,
  type MasterSelectSource,
} from '../../config/masterConfig';
import type { ReactNode } from 'react';

interface Option {
  value: string;
  label: string;
}

const optionCache = new Map<string, Option[]>();

const loadMasterOptions = async (type: string): Promise<Option[]> => {
  const cached = optionCache.get(type);
  if (cached) return cached;
  const data: MasterPage = await getMasters(type, { size: 1000 });
  const options = data.items
    .filter((x) => x.id != null)
    .map((x) => ({ value: String(x.id), label: String(x.name ?? '') }))
    .sort((a, b) => a.label.localeCompare(b.label));
  optionCache.set(type, options);
  return options;
};

const asOption = (item: Record<string, any>, valueKey = 'id', labelKey = 'name') => ({
  value: String(item[valueKey]),
  label: String(item[labelKey] ?? ''),
});

function LocationCascade({
  fieldLabel,
  initialMandalId,
  onChange,
}: {
  fieldLabel: string;
  initialMandalId?: string;
  onChange: (mandalId: string) => void;
}) {
  const [states, setStates] = useState<Option[]>([]);
  const [stateId, setStateId] = useState('');
  const [districts, setDistricts] = useState<Option[]>([]);
  const [districtId, setDistrictId] = useState('');
  const [mandals, setMandals] = useState<Option[]>([]);
  const [mandalId, setMandalId] = useState('');

  useEffect(() => {
    getStates()
      .then((data) => setStates(data.map((s: any) => asOption(s, 'stId', 'stName'))))
      .catch(() => setStates([]));
  }, []);

  useEffect(() => {
    if (!stateId) {
      setDistricts([]);
      setDistrictId('');
      return;
    }
    getDistricts(Number(stateId))
      .then((data) => setDistricts(data.map((d: any) => asOption(d, 'distId', 'distName'))))
      .catch(() => setDistricts([]));
  }, [stateId]);

  useEffect(() => {
    if (!districtId) {
      setMandals([]);
      setMandalId('');
      return;
    }
    getMandals(Number(districtId))
      .then((data) => setMandals(data.map((m: any) => asOption(m, 'mndlId', 'mndlName'))))
      .catch(() => setMandals([]));
  }, [districtId]);

  useEffect(() => {
    if (!initialMandalId || stateId) return;
    let mounted = true;
    (async () => {
      try {
        const m = await getMasterDetail('mandal', Number(initialMandalId));
        const d = await getMasterDetail('district', Number(m.districtId));
        if (!mounted) return;
        setStateId(String(d.stateId));
        setDistrictId(String(m.districtId));
        setMandalId(String(m.id));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      mounted = false;
    };
  }, [initialMandalId, stateId]);

  const select = (
    id: string,
    label: string,
    options: Option[],
    value: string,
    onChangeValue: (v: string) => void,
    waitingFor?: string,
  ) => (
    <FormField inputId={`loc-${id}`} label={label} required={id === 'mandal'}>
      <SelectMenu
        inputId={`loc-${id}`}
        value={value}
        options={options}
        onChange={onChangeValue}
        disabled={!!waitingFor}
        placeholder={waitingFor ? `Choose a ${waitingFor} first` : `Select ${label.toLowerCase()}`}
      />
    </FormField>
  );

  return (
    <div className="ui-formSection isSub ui-fullRow">
      <p className="master-form-section-title">{cleanLabel(fieldLabel)}</p>
      <div className="ui-formGrid">
        {select('state', 'State', states, stateId, (v) => {
          setStateId(v);
          setDistrictId('');
          setMandalId('');
        })}
        {select(
          'district',
          'District',
          districts,
          districtId,
          (v) => {
            setDistrictId(v);
            setMandalId('');
          },
          stateId ? undefined : 'state',
        )}
        {select(
          'mandal',
          'Mandal',
          mandals,
          mandalId,
          (v) => {
            setMandalId(v);
            onChange(v);
          },
          districtId ? undefined : 'district',
        )}
      </div>
    </div>
  );
}

type FieldProps = {
  field: MasterField;
  value: any;
  setValue: (value: any) => void;
  options: Option[];
  classOptions: Option[];
  error?: string;
  onBlur?: () => void;
  capitalizeName?: boolean;
  onInvalidPhone?: () => void;
};

const SCHOOL_PHONE_KEYS = new Set(['headmasterPhone', 'margadarsiTeacherPhone']);
const SCHOOL_NAME_KEYS = new Set(['name', 'headmasterName', 'margadarsiTeacherName']);
const PHONE_ERROR = 'Phone number must contain exactly 10 digits.';

function titleCaseWords(value: string) {
  return value.replace(/\S+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function phoneError(value: unknown) {
  const phone = String(value ?? '').trim();
  return phone && !/^\d{10}$/.test(phone) ? PHONE_ERROR : '';
}

function FieldInput({ field, value, setValue, options, classOptions, error, onBlur, capitalizeName, onInvalidPhone }: FieldProps) {
  const { label, type } = field;
  const source = type.kind === 'select' ? (type.source as MasterSelectSource) : null;

  if (source?.kind === 'locationCascade') {
    return <LocationCascade fieldLabel={label} initialMandalId={value} onChange={setValue} />;
  }

  const inputId = `master-${field.key}`;

  switch (type.kind) {
    case 'checkbox':
      return (
        <label className="ui-checkbox ui-fullRow">
          <input type="checkbox" checked={!!value} onChange={(e) => setValue(e.target.checked)} />
          <span>{cleanLabel(label)}</span>
        </label>
      );
    case 'select': {
      const isClassByCourse = source?.kind === 'classByCourse';
      const opts = isClassByCourse ? classOptions : options;
      const disabled = isClassByCourse && opts.length === 0;
      return (
        <FormField inputId={inputId} label={label}>
          <SelectMenu
            inputId={inputId}
            value={value == null ? '' : String(value)}
            options={opts}
            disabled={disabled}
            onChange={setValue}
            placeholder={disabled ? 'Choose a course first' : `Select ${cleanLabel(label).toLowerCase()}`}
          />
        </FormField>
      );
    }
    case 'textarea':
      return (
        <FormField inputId={inputId} label={label} className="ui-fullRow">
          <textarea
            id={inputId}
            className="ui-input ui-textarea"
            rows={3}
            value={value ?? ''}
            onChange={(e) => setValue(e.target.value)}
          />
        </FormField>
      );
    default:
      return (
        <FormField inputId={inputId} label={label} error={error}>
          <input
            id={inputId}
            className="ui-input"
            type={type.kind === 'number' ? 'number' : type.kind === 'date' ? 'date' : 'text'}
            value={value ?? ''}
            inputMode={field.key === 'headmasterPhone' || field.key === 'margadarsiTeacherPhone' ? 'numeric' : undefined}
            onChange={(e) => {
              let nextValue = e.target.value;
              if (SCHOOL_PHONE_KEYS.has(field.key)) {
                nextValue = nextValue.replace(/\D/g, '');
                if (nextValue.length > 10) {
                  onInvalidPhone?.();
                  return;
                }
              }
              if (capitalizeName && field.type.kind === 'text') nextValue = titleCaseWords(nextValue);
              setValue(nextValue);
            }}
            onBlur={() => {
              if (capitalizeName && field.type.kind === 'text') setValue(titleCaseWords(String(value ?? '')));
              onBlur?.();
            }}
            aria-invalid={!!error}
          />
        </FormField>
      );
  }
}

export default function MasterManagementPage() {
  const { type = '' } = useParams();
  const config: MasterConfig | undefined = masterConfigMap[type as keyof typeof masterConfigMap];
  const navigate = useNavigate();
  const { toast } = useToast();

  const [items, setItems] = useState<Record<string, any>[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');

  const [modal, setModal] = useState<{ mode: 'add' | 'edit' | 'view'; record?: Record<string, any> } | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [classOptions, setClassOptions] = useState<Option[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);
  const [dependencyBlock, setDependencyBlock] = useState<DependencyCheck | null>(null);

  const [checkingDeps, setCheckingDeps] = useState(false);

  const load = useCallback(
    async (nextPage: number, nextSize: number, query: string) => {
      setLoading(true);
      setLoadError('');
      try {
        const data = await getMasters(type, { search: query || undefined, page: nextPage, size: nextSize });
        // Master tables are always shown in S.No (id) order. The backend sorts too; this keeps the page
        // in order even if an older backend build returns rows unsorted.
        const list = Array.isArray(data?.items) ? [...data.items] : [];
        list.sort((a, b) => Number(a.id) - Number(b.id));
        setItems(list);
        setTotal(Number(data?.total) || 0);
      } catch {
        setItems([]);
        setTotal(0);
        setLoadError("We couldn't load this list. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    },
    [type],
  );

  useEffect(() => {
    if (!config) return;
    setPage(1);
    setApplied('');
    setSearch('');
    load(1, pageSize, '');
  }, [type, config]);

  useEffect(() => {
    load(page, pageSize, applied);
  }, [page, pageSize, applied, load]);

  useEffect(() => {
    if (!config || !modal) return;
    let mounted = true;
    const sourceTypes = new Set<string>();
    config.fields.forEach((f) => {
      const source = f.type.kind === 'select' ? (f.type.source as MasterSelectSource) : null;
      if (source?.kind === 'master') sourceTypes.add(source.type);
    });
    Promise.all(
      Array.from(sourceTypes).map(async (st) => {
        const opts = await loadMasterOptions(st);
        return { st, opts };
      }),
    )
      .then((results) => {
        if (!mounted) return;
        const next: Record<string, Option[]> = {};
        results.forEach(({ st, opts }) => {
          next[st] = opts;
        });
        setOptions((prev) => ({ ...prev, ...next }));
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [config, modal]);

  useEffect(() => {
    if (!modal) {
      setClassOptions([]);
      return;
    }
    const courseField = config?.fields.find(
      (f) => f.type.kind === 'select' && (f.type.source as MasterSelectSource)?.kind === 'classByCourse',
    );
    const courseId = form.courseId;
    if (!courseField || !courseId) {
      setClassOptions([]);
      return;
    }
    let mounted = true;
    getClassesByCourse(Number(courseId))
      .then((classes) => {
        if (mounted) setClassOptions(classes.map((c) => ({ value: String(c.classId), label: c.className })));
      })
      .catch(() => {
        if (mounted) setClassOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [modal, form.courseId, config]);

  if (!config) {
    return (
      <Page>
        <PageHeader title="Master data" subtitle="This list doesn't exist." />
        <section className="ui-card">
          <EmptyState
            icon={<FiDatabase />}
            title="Nothing here"
            text="Choose a list from Master data in the menu."
            action={
              <Button variant="secondary" onClick={() => navigate('/dashboard')}>
                Back to dashboard
              </Button>
            }
          />
        </section>
      </Page>
    );
  }

  const openAdd = () => {
    const empty: Record<string, any> = {};
    config.fields.forEach((f) => {
      empty[f.key] = f.type.kind === 'checkbox' ? false : '';
    });
    setForm(empty);
    setFormError('');
    setFieldErrors({});
    setModal({ mode: 'add' });
  };

  const openEdit = (record: Record<string, any>) => {
    const values: Record<string, any> = {};
    config.fields.forEach((f) => {
      values[f.key] = record[f.key] ?? (f.type.kind === 'checkbox' ? false : '');
    });
    if (values.classOrder === null) values.classOrder = '';
    setForm(values);
    setFormError('');
    setFieldErrors({});
    setModal({ mode: 'edit', record });
  };

  const openView = (record: Record<string, any>) => {
    setModal({ mode: 'view', record });
  };

  const setField = (key: string, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: phoneError(value) }));
  };

  const submit = async () => {
    setFormError('');
    const nextFieldErrors: Record<string, string> = {};
    if (type === 'school') {
      for (const key of SCHOOL_PHONE_KEYS) {
        const error = phoneError(form[key]) || fieldErrors[key];
        if (error) nextFieldErrors[key] = error;
      }
    }
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    const body: Record<string, any> = {};
    for (const f of config.fields) {
      const value = form[f.key];
      const isRequired = 'required' in f && f.required;
      const blank = value === '' || value === undefined || value === null;
      if (blank && isRequired) {
        setFormError(`${f.label.replace(' *', '')} is required.`);
        return;
      }
      body[f.key] = blank ? null : value;
    }

    setSaving(true);
    try {
      if (modal?.mode === 'edit' && modal.record) {
        await updateMaster(type, Number(modal.record.id), body);
        toast(`${config.singular} updated.`, 'success');
      } else {
        await createMaster(type, body);
        toast(`${config.singular} added.`, 'success');
      }
      setModal(null);
      load(page, pageSize, applied);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Operation failed.';
      setFormError(msg);
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = async (record: Record<string, any>) => {
    setCheckingDeps(true);
    setDeleteTarget(record);
    try {
      const check = await checkMasterDependencies(type, Number(record.id));
      setDependencyBlock(check.canDelete ? null : check);
    } catch {
      setDependencyBlock(null);
    } finally {
      setCheckingDeps(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMaster(type, Number(deleteTarget.id));
    toast(`${config.singular} removed.`, 'success');
    setDeleteTarget(null);
    load(page, pageSize, applied);
  };

  const formatCell = (field: MasterField, record: Record<string, any>): ReactNode => {
    const { key, resolvedKey } = field as { key: string; resolvedKey?: string };
    let value: any = record[resolvedKey ?? key];
    if (value === undefined || value === null || value === '') return '—';
    if (field.type.kind === 'checkbox') return value ? 'Yes' : 'No';
    return String(value);
  };

  const renderColumnValue = (colKey: string, record: Record<string, any>): ReactNode => {
    let value: any = record[colKey];
    if (value === undefined || value === null || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return String(value);
  };

  const navItem = masterGroups.flatMap((group) => group.items).find((item) => item.to === `/masters/${type}`);
  const groupTitle = masterGroups.find((group) => group.items.includes(navItem!))?.title;
  const singular = config.singular.toLowerCase();
  const runSearch = (value = search) => {
    setApplied(value.trim());
    setPage(1);
  };

  const rows = items.map((record) => [
    ...config.columns.map((col) =>
      col.key === 'name' ? (
        <span className="ui-cellTitle" key={col.key}>
          {renderColumnValue(col.key, record)}
        </span>
      ) : (
        renderColumnValue(col.key, record)
      ),
    ),
    <div className="ui-rowActions" key="_actions">
      <IconButton label={`View ${record.name ?? singular}`} onClick={() => openView(record)}>
        <FiEye />
      </IconButton>
      <IconButton label={`Edit ${record.name ?? singular}`} onClick={() => openEdit(record)}>
        <FiEdit2 />
      </IconButton>
      <IconButton label={`Delete ${record.name ?? singular}`} tone="danger" onClick={() => requestDelete(record)}>
        <FiTrash2 />
      </IconButton>
    </div>,
  ]);

  const dependencyTotal = dependencyBlock?.dependencies.reduce((sum, d) => sum + d.count, 0) ?? 0;
  const closeDelete = () => {
    setDependencyBlock(null);
    setDeleteTarget(null);
  };

  return (
    <Page>
      <PageHeader
        eyebrow={groupTitle ? `Master data · ${groupTitle}` : 'Master data'}
        title={config.label}
        subtitle={`The ${config.label.toLowerCase()} available across SaHo forms and filters.`}
        actions={
          <Button onClick={openAdd}>
            <FiPlus /> Add {singular}
          </Button>
        }
      />

      <section className="ui-card">
        <RecordsHeader
          title={`All ${config.label.toLowerCase()}`}
          count={loadError ? undefined : total}
          busy={loading && items.length > 0}
          actions={
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                if (!value) runSearch('');
              }}
              onSubmit={() => runSearch()}
              placeholder={config.searchPlaceholder.replace(/\.+$/, '')}
            />
          }
        />
        {loadError ? (
          <div style={{ padding: '0 20px 12px' }}>
            <Alert
              action={
                <Button size="sm" variant="secondary" onClick={() => load(page, pageSize, applied)}>
                  <FiRefreshCw /> Retry
                </Button>
              }
            >
              {loadError}
            </Alert>
          </div>
        ) : null}
        <DataTable
          loading={loading}
          loadingRowCount={Math.min(pageSize, 10)}
          columns={[
            ...config.columns.map((col) => ({ ...col, width: col.key === 'id' ? '90px' : undefined })),
            { key: '_actions', label: <span className="ui-srOnly">Actions</span>, align: 'right' as const },
          ]}
          rows={rows}
          emptyText={
            loadError
              ? `${config.label} couldn't be loaded.`
              : applied
                ? `No ${config.label.toLowerCase()} match “${applied}”.`
                : `No ${config.label.toLowerCase()} yet.`
          }
          emptyAction={
            loadError ? null : applied ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  runSearch('');
                }}
              >
                Clear search
              </Button>
            ) : (
              <Button size="sm" onClick={openAdd}>
                <FiPlus /> Add {singular}
              </Button>
            )
          }
          footer={
            total > 0 ? (
              <Pagination
                total={total}
                page={page}
                pageSize={pageSize}
                onChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
      </section>

      <Modal
        open={!!modal}
        onClose={() => !saving && setModal(null)}
        title={
          modal?.mode === 'add'
            ? `Add ${singular}`
            : modal?.mode === 'edit'
              ? `Edit ${singular}`
              : (modal?.record?.name ?? config.singular)
        }
        width={640}
        footer={
          modal?.mode !== 'view' ? (
            <>
              <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" form="master-form" loading={saving}>
                {modal?.mode === 'edit' ? 'Save changes' : `Add ${singular}`}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>
                Close
              </Button>
              <Button onClick={() => modal?.record && openEdit(modal.record)}>
                <FiEdit2 /> Edit
              </Button>
            </>
          )
        }
      >
        {modal?.mode === 'view' ? (
          <dl className="ui-detailGrid">
            {config.fields.map((f, index) => (
              <Fragment key={f.key}>
                {f.section && config.fields[index - 1]?.section !== f.section ? (
                  <div className="ui-fullRow"><dt>{f.section}</dt><dd /></div>
                ) : null}
                <div>
                  <dt>{cleanLabel(f.label)}</dt>
                  <dd>{formatCell(f, modal.record ?? {})}</dd>
                </div>
              </Fragment>
            ))}
          </dl>
        ) : (
          <form
            id="master-form"
            className="ui-formStack"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            noValidate
          >
            {formError ? <Alert>{formError}</Alert> : null}
            <div className="ui-formGrid">
              {config.fields.map((f, index) => {
                const source = f.type.kind === 'select' ? (f.type.source as MasterSelectSource) : null;
                const masterKey = source?.kind === 'master' ? source.type : '';
                const fieldOptions = masterKey ? (options[masterKey] ?? []) : [];
                return (
                  <Fragment key={f.key}>
                    {f.section && config.fields[index - 1]?.section !== f.section ? (
                      <h3 className="ui-fullRow master-form-section-title">{f.section}</h3>
                    ) : null}
                    <FieldInput
                      field={f}
                      value={form[f.key]}
                      setValue={(v) => setField(f.key, v)}
                      options={fieldOptions}
                      classOptions={classOptions}
                      error={fieldErrors[f.key]}
                      capitalizeName={type === 'school' && SCHOOL_NAME_KEYS.has(f.key)}
                      onBlur={() => {
                        if (SCHOOL_PHONE_KEYS.has(f.key)) {
                          setFieldErrors((prev) => ({ ...prev, [f.key]: phoneError(form[f.key]) || prev[f.key] || '' }));
                        }
                      }}
                      onInvalidPhone={() => setFieldErrors((prev) => ({ ...prev, [f.key]: PHONE_ERROR }))}
                    />
                  </Fragment>
                );
              })}
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteTarget && !checkingDeps && !dependencyBlock}
        onClose={closeDelete}
        onConfirm={confirmDelete}
        title={`Delete ${singular}?`}
        message={`${deleteTarget?.name ?? `This ${singular}`} will be removed permanently. This can't be undone.`}
        confirmLabel={`Delete ${singular}`}
      />

      <Modal
        open={!!dependencyBlock && !!deleteTarget}
        onClose={closeDelete}
        title={`Can't delete ${deleteTarget?.name ?? singular}`}
        width={520}
        footer={<Button onClick={closeDelete}>Got it</Button>}
      >
        <div className="ui-formStack">
          <Alert tone="info">
            It's still used by {dependencyTotal} {dependencyTotal === 1 ? 'record' : 'records'}. Remove or reassign them
            first.
          </Alert>
          <ul className="ui-plainList">
            {(dependencyBlock?.dependencies ?? [])
              .filter((d) => d.count > 0)
              .map((d) => (
                <li key={d.label}>
                  <span>{d.label}</span>
                  <b>{d.count}</b>
                </li>
              ))}
          </ul>
        </div>
      </Modal>
    </Page>
  );
}
