import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FiCheck, FiEdit2 } from 'react-icons/fi';
import { LuHandCoins, LuImage, LuUser } from 'react-icons/lu';
import { createSponsor, getSponsorById, setCurrentUserId, updateSponsor } from '../../api/sponsorApi';
import Button from '../../components/common/Button';
import { FormField, FormSection, FormShell, SelectMenu, inputClass, toSelectOptions } from '../../components/form';
import { PhotoPicker } from '../../components/form/PhotoPicker';
import { Skeleton, Tag } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import type { SponsorView } from '../../types';

type SponsorFormMode = 'create' | 'edit' | 'view';

interface SponsorFormState {
  name: string;
  email: string;
  dob: string;
  ph_no: string;
  type: '' | 'Individual' | 'Organisation';
  nationality: string;
  contrib: string;
  loc: string;
  image_url: string;
}

type FieldKey = keyof SponsorFormState;

const init: SponsorFormState = {
  name: '',
  email: '',
  dob: '',
  ph_no: '',
  type: '',
  nationality: '',
  contrib: '',
  loc: '',
  image_url: '',
};

/** Validated fields, in the order they appear on screen (used to focus the first error). */
const FIELD_ORDER: FieldKey[] = ['type', 'name', 'dob', 'nationality', 'email', 'ph_no', 'contrib'];

const TYPE_OPTIONS = toSelectOptions(['Individual', 'Organisation']);
const NATIONALITY_OPTIONS = toSelectOptions(['Indian', 'Foreigner']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_MAX_LENGTH = 15;

const todayIso = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const mapSponsorToForm = (sponsor: SponsorView): SponsorFormState => ({
  name: sponsor.sponsorName ?? '',
  email: sponsor.email ?? '',
  dob: sponsor.dob ?? '',
  ph_no: sponsor.ph_no ?? '',
  type: sponsor.type ?? 'Individual',
  nationality: sponsor.nationality ?? 'Indian',
  contrib: String(sponsor.contrib ?? ''),
  loc: sponsor.loc ?? '',
  image_url: sponsor.image_url ?? '',
});

function validateField(key: FieldKey, form: SponsorFormState): string | undefined {
  const value = String(form[key] ?? '').trim();

  switch (key) {
    case 'name':
      if (!value) return 'Enter the sponsor’s name.';
      if (!/^[A-Za-z ]+$/.test(value)) return 'Use letters and spaces only.';
      if (value.length < 2) return 'Name needs at least 2 letters.';
      return undefined;
    case 'email':
      if (!value) return 'Enter an email address.';
      if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, like name@example.com.';
      return undefined;
    case 'dob': {
      if (!value) return 'Choose a date of birth.';
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      const date = match ? new Date(`${value}T00:00:00`) : null;
      const year = match ? Number(match[1]) : NaN;
      if (!date || Number.isNaN(date.getTime()) || year < 1900 || date.getFullYear() !== year) {
        return 'Enter a valid date.';
      }
      if (value > todayIso()) return 'Date of birth can’t be in the future.';
      return undefined;
    }
    case 'ph_no':
      if (!value) return 'Enter a phone number.';
      if (!/^\d{10}$/.test(value)) return 'Phone number must be exactly 10 digits.';
      return undefined;
    case 'type':
      return value ? undefined : 'Choose individual or organisation.';
    case 'nationality':
      return value ? undefined : 'Choose a nationality.';
    case 'contrib':
      if (!value) return 'Enter the contribution amount.';
      if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'Enter an amount like 5000 or 5000.50.';
      return undefined;
    default:
      return undefined;
  }
}

/** Keeps each field's input in the shape its validation expects. */
function cleanValue(key: FieldKey, value: string) {
  switch (key) {
    case 'ph_no':
      return value.replace(/\D/g, '').slice(0, 10);
    case 'name':
      return value
        .replace(/[^A-Za-z ]/g, '')
        .replace(/\s+/g, ' ')
        .replace(/[A-Za-z]+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
    case 'dob':
      return value.replace(/^(\d{4})\d+-(\d{2})-(\d{2})$/, '$1-$2-$3');
    case 'contrib':
      return value.replace(/[^\d.]/g, '').replace(/^(\d*\.\d{0,2}).*$/, '$1');
    default:
      return value;
  }
}

const modeFromPath = (pathname: string): SponsorFormMode => {
  if (pathname.includes('/sponsors/view/')) return 'view';
  if (pathname.includes('/sponsors/edit/')) return 'edit';
  return 'create';
};

const formatDate = (value: string) => {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatAmount = (value: string) => {
  const amount = Number(value);
  return value && Number.isFinite(amount) ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';
};

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?';

export default function SponsorFormPage() {
  const { id } = useParams();
  const location = useLocation();
  const mode = modeFromPath(location.pathname);
  const isView = mode === 'view';
  const isEdit = mode === 'edit';
  const nav = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState<SponsorFormState>(init);
  const [touched, setTouched] = useState<Set<FieldKey>>(() => new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [loading, setLoading] = useState(mode !== 'create');
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<Blob | null>(null);

  useEffect(() => {
    if (user?.user_id) setCurrentUserId(user.user_id);
  }, [user?.user_id]);

  useEffect(() => {
    if (!id || mode === 'create') return;
    let active = true;
    setLoading(true);

    getSponsorById(Number(id))
      .then((sponsor) => {
        if (!active) return;
        if (!sponsor) {
          toast('Sponsor not found.', 'error');
          nav('/sponsors', { replace: true });
          return;
        }
        setForm(mapSponsorToForm(sponsor));
      })
      .catch((error) => {
        if (!active) return;
        console.error('[SponsorFormPage] load sponsor failed', error);
        toast('Unable to load sponsor details.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, mode, nav, toast]);

  const setField = (key: FieldKey, value: string) =>
    setForm((current) => ({ ...current, [key]: cleanValue(key, value) }));

  const touch = (key: FieldKey) => setTouched((current) => (current.has(key) ? current : new Set(current).add(key)));

  const errorFor = (key: FieldKey) => (submitAttempted || touched.has(key) ? validateField(key, form) : undefined);

  const stateFor = (key: FieldKey) =>
    touched.has(key) && !validateField(key, form) && String(form[key]).trim() ? 'success' : 'default';

  /** Props shared by every text input, so each field below only states what is different. */
  const inputProps = (key: FieldKey) => ({
    id: `sponsor-${key}`,
    'data-field': key,
    className: inputClass(),
    value: form[key],
    onChange: (event: { target: { value: string } }) => setField(key, event.target.value),
    onBlur: () => touch(key),
    'aria-invalid': errorFor(key) ? true : undefined,
    'aria-describedby': `sponsor-${key}-message`,
  });

  const close = () => nav('/sponsors');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isView) return;

    setSubmitAttempted(true);
    const firstInvalid = FIELD_ORDER.find((key) => validateField(key, form));
    if (firstInvalid || !form.type) {
      toast('Please fix the highlighted fields.', 'error');
      const target = document.getElementById(`sponsor-${firstInvalid}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sponsorName: form.name.trim(),
        email: form.email.trim(),
        dob: form.dob,
        ph_no: form.ph_no.trim(),
        type: form.type,
        nationality: form.nationality.trim(),
        contrib: form.contrib.trim(),
        loc: form.loc.trim() || null,
        image_url: form.image_url || null,
      };

      if (isEdit) {
        await updateSponsor(Number(id), { ...payload, modified_by: user?.user_id ?? 1 }, imageFile ?? undefined);
      } else {
        await createSponsor({ ...payload, created_by: user?.user_id ?? 1 }, imageFile ?? undefined);
      }

      toast(isEdit ? 'Sponsor updated.' : 'Sponsor added.', 'success');
      nav('/sponsors');
    } catch (error) {
      console.error('[SponsorFormPage] save sponsor failed', error);
      const data: any = axios.isAxiosError(error) ? error.response?.data : null;
      const serverMessage = String(data?.message ?? data?.error ?? data?.detail ?? '').trim();
      toast(
        serverMessage ? `Unable to save sponsor: ${serverMessage}` : 'Unable to save sponsor. Please try again.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  if (isView) {
    return (
      <FormShell
        title="Sponsor profile"
        subtitle="Contact and contribution details for this sponsor."
        onClose={close}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={close} className="ui-spacer">
              Close
            </Button>
            <Button type="button" onClick={() => nav(`/sponsors/edit/${id}`)} disabled={loading}>
              <FiEdit2 /> Edit sponsor
            </Button>
          </>
        }
      >
        {loading ? (
          <LoadingCard />
        ) : (
          <section className="ui-formSection" aria-label="Sponsor profile">
            <div className="ui-profileHead">
              <div className="ui-photoPreview" aria-hidden="true">
                {form.image_url ? (
                  <img src={form.image_url} alt="" />
                ) : (
                  <span className="ui-photoInitials">{initials(form.name)}</span>
                )}
              </div>
              <div>
                <strong>{form.name || 'Unnamed sponsor'}</strong>
                <span>{[form.type, form.nationality, form.loc].filter(Boolean).join(' · ') || 'No details yet'}</span>
              </div>
            </div>
            <dl className="ui-detailGrid">
              <Detail label="Type">
                {form.type ? <Tag tone={form.type === 'Organisation' ? 'purple' : 'blue'}>{form.type}</Tag> : '—'}
              </Detail>
              <Detail label="Contribution">{formatAmount(form.contrib)}</Detail>
              <Detail label="Email">{form.email || '—'}</Detail>
              <Detail label="Phone">{form.ph_no || '—'}</Detail>
              <Detail label="Date of birth">{formatDate(form.dob)}</Detail>
              <Detail label="Nationality">{form.nationality || '—'}</Detail>
              <Detail label="Location">{form.loc || '—'}</Detail>
            </dl>
          </section>
        )}
      </FormShell>
    );
  }

  return (
    <form className="ui-form" onSubmit={handleSubmit} noValidate>
      <FormShell
        title={isEdit ? 'Edit sponsor' : 'Add sponsor'}
        subtitle={
          isEdit
            ? 'Update the sponsor’s details and save your changes.'
            : 'Fields marked * are required. Everything else can be added later.'
        }
        onClose={close}
        footer={
          <>
            <Button variant="ghost" type="button" onClick={close} className="ui-spacer">
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={loading}>
              <FiCheck /> {isEdit ? 'Save changes' : 'Add sponsor'}
            </Button>
          </>
        }
      >
        {loading ? (
          <LoadingCard />
        ) : (
          <>
            <FormSection
              id="sponsor-details"
              title="Sponsor details"
              description="Who is supporting the students."
              icon={<LuUser />}
            >
              <div className="ui-formGrid">
                <FormField
                  inputId="sponsor-type"
                  label="Sponsor type*"
                  error={errorFor('type')}
                  state={stateFor('type')}
                >
                  <SelectMenu
                    inputId="sponsor-type"
                    dataField="type"
                    value={form.type}
                    options={TYPE_OPTIONS}
                    placeholder="Individual or organisation"
                    onChange={(value) => setField('type', value)}
                    onBlur={() => touch('type')}
                    invalid={!!errorFor('type')}
                    describedBy="sponsor-type-message"
                  />
                </FormField>
                <FormField inputId="sponsor-name" label="Name*" error={errorFor('name')} state={stateFor('name')}>
                  <input
                    {...inputProps('name')}
                    maxLength={NAME_MAX_LENGTH}
                    autoComplete="name"
                    placeholder="e.g. Asha Rao"
                  />
                </FormField>
                <FormField inputId="sponsor-dob" label="Date of birth*" error={errorFor('dob')} state={stateFor('dob')}>
                  <input {...inputProps('dob')} type="date" min="1900-01-01" max={todayIso()} />
                </FormField>
                <FormField
                  inputId="sponsor-nationality"
                  label="Nationality*"
                  error={errorFor('nationality')}
                  state={stateFor('nationality')}
                >
                  <SelectMenu
                    inputId="sponsor-nationality"
                    dataField="nationality"
                    value={form.nationality}
                    options={NATIONALITY_OPTIONS}
                    placeholder="Select nationality"
                    onChange={(value) => setField('nationality', value)}
                    onBlur={() => touch('nationality')}
                    invalid={!!errorFor('nationality')}
                    describedBy="sponsor-nationality-message"
                  />
                </FormField>
              </div>
            </FormSection>

            <FormSection
              id="sponsor-contact"
              title="Contact & contribution"
              description="How to reach the sponsor and what they give."
              icon={<LuHandCoins />}
            >
              <div className="ui-formGrid">
                <FormField inputId="sponsor-email" label="Email*" error={errorFor('email')} state={stateFor('email')}>
                  <input {...inputProps('email')} type="email" autoComplete="email" placeholder="name@example.com" />
                </FormField>
                <FormField
                  inputId="sponsor-ph_no"
                  label="Phone number*"
                  error={errorFor('ph_no')}
                  state={stateFor('ph_no')}
                >
                  <input
                    {...inputProps('ph_no')}
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="98765 43210"
                  />
                </FormField>
                <FormField
                  inputId="sponsor-contrib"
                  label="Contribution*"
                  error={errorFor('contrib')}
                  state={stateFor('contrib')}
                >
                  <div className="ui-inputGroup hasPrefix">
                    <span className="ui-inputPrefix" aria-hidden="true">
                      ₹
                    </span>
                    <input {...inputProps('contrib')} inputMode="decimal" placeholder="5000" />
                  </div>
                </FormField>
                <FormField inputId="sponsor-loc" label="Location" state={stateFor('loc')}>
                  <input {...inputProps('loc')} autoComplete="address-level2" placeholder="e.g. Hyderabad" />
                </FormField>
              </div>
            </FormSection>

            <FormSection
              id="sponsor-photo"
              title="Photo"
              description="Optional. Shown on the sponsor’s profile."
              icon={<LuImage />}
            >
              <PhotoPicker
                id="sponsor-photo"
                value={form.image_url}
                onSelect={(file) => {
                  setImageFile(file);
                  setField('image_url', URL.createObjectURL(file));
                }}
                onClear={() => {
                  setImageFile(null);
                  setField('image_url', '');
                }}
              />
            </FormSection>
          </>
        )}
      </FormShell>
    </form>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function LoadingCard() {
  return (
    <section className="ui-formSection" aria-busy="true" aria-label="Loading sponsor">
      <Skeleton width={180} height={20} />
      <div className="ui-formGrid">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} style={{ display: 'grid', gap: 8 }}>
            <Skeleton width={90} height={12} />
            <Skeleton height={40} />
          </div>
        ))}
      </div>
    </section>
  );
}
