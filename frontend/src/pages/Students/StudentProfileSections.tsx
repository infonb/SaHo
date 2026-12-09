import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import StudentPhoto from '../../components/common/StudentPhoto';
import Modal from '../../components/common/Modal';
import { Alert } from '../../components/ui';
import {
  FormField as KitField,
  FormSection as KitSection,
  SelectMenu,
  ValidationMessage as KitValidation,
  inputClass,
  toSelectOptions,
} from '../../components/form';
import { FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import { LuCamera, LuImage, LuSchool, LuUpload, LuUser } from 'react-icons/lu';

export interface StudentFormState {
  first_name: string;
  last_name: string;
  email: string;
  dob: string;
  gender: string;
  aadhaar_number: string;
  caste: string;
  religion: string;
  blood_group: string;
  academic_year_id: string;
  course_id: string;
  class_id: string;
  orphan_status: string;
  image_url: string;
  st_id: string;
  dist_id: string;
  mndl_id: string;
  vil_id: string;
  sch_id: string;
  roll_number: string;
  admission_type: string;
  status: string;
  remarks: string;
  father_first: string;
  father_last: string;
  father_is_guardian: string;
  father_occupation: string;
  father_status: string;
  mother_first: string;
  mother_last: string;
  mother_is_guardian: string;
  mother_occupation: string;
  mother_status: string;
  guardian_first: string;
  guardian_last: string;
  relation: string;
  phone: string;
  occ: string;
  addr: string;
  has_sibling: string;
  sibling_aadhaar: string;
}

export type StudentFormErrors = Partial<Record<keyof StudentFormState, string>>;

interface StudentSiblingResult {
  studentId: number;
  studentName: string;
  classId: number;
  className?: string;
  schoolName: string;
}
interface StudentProfileSectionsProps {
  mode: 'create' | 'edit' | 'view';
  form?: StudentFormState;
  set?: (key: keyof StudentFormState, value: string) => void;
  touch?: (key: keyof StudentFormState) => void;
  chooseImage?: (file: File | Blob) => void;
  clearImage?: () => void;
  siblingsList?: StudentSiblingResult[];
  siblingChecked?: boolean;
  searchSibling?: () => void;
  removeSibling?: (index: number) => void;
  academicYears?: [string, string][];
  courses?: [string, string][];
  schools?: [string, string][];
  states?: [string, string][];
  districts?: [string, string][];
  mandals?: [string, string][];
  villages?: [string, string][];
  relationships?: [string, string][];
  castes?: [string, string][];
  classes?: [string, string][];
  occupations?: [string, string][];
  statuses?: [string, string][];
  admissionTypes?: [string, string][];
  academicStatuses?: [string, string][];
  aadhaarStatus?: string;
  errors?: StudentFormErrors;
  validatedFields?: Set<keyof StudentFormState>;
  touchedFields?: Set<keyof StudentFormState>;
  submitAttempted?: boolean;
  guardianSubmitAttempted?: boolean;
  loading?: boolean;
  activeStep?: 'personal' | 'location' | 'guardian';
}

const isViewMode = (mode: StudentProfileSectionsProps['mode']) => mode === 'view';

export const GENDER_OPTIONS: [string, string][] = [
  ['1', 'Male'],
  ['2', 'Female'],
  ['3', 'Other'],
];

export const RELIGION_OPTIONS: [string, string][] = [
  ['1', 'Hindu'],
  ['2', 'Muslim'],
  ['3', 'Christian'],
  ['4', 'Buddhist'],
  ['5', 'Jain'],
  ['6', 'Sikh'],
  ['7', 'Other'],
];

export const ORPHAN_STATUS_OPTIONS: [string, string][] = [
  ['1', 'None'],
  ['2', 'Single Parent'],
  ['3', 'Orphan'],
];

export const ADMISSION_TYPE_OPTIONS: [string, string][] = [
  ['1', 'New'],
  ['2', 'Promoted'],
  ['3', 'Transfer'],
  ['4', 'Readmission'],
];

export const ACADEMIC_STATUS_OPTIONS: [string, string][] = [
  ['1', 'Active'],
  ['2', 'Completed'],
  ['3', 'Transferred'],
  ['4', 'Dropped'],
];

const NAME_MAX_LENGTH = 15;

function FormContainer({ children }: { children: ReactNode }) {
  return <div className="ui-formBody">{children}</div>;
}

function FormSection({
  title,
  step,
  icon,
  description,
  subsection,
  children,
}: {
  title: string;
  step: string;
  icon?: ReactNode;
  description?: string;
  subsection?: boolean;
  children: ReactNode;
}) {
  return (
    <KitSection
      id={`student-section-${step}`}
      title={title}
      icon={icon}
      description={description}
      subsection={subsection}
    >
      {children}
    </KitSection>
  );
}

const ValidationMessage = KitValidation;

export default function StudentProfileSections(props: StudentProfileSectionsProps) {
  const {
    mode,
    form,
    set,
    touch,
    chooseImage,
    clearImage,
    siblingsList = [],
    siblingChecked,
    searchSibling,
    removeSibling,
    academicYears = [],
    courses = [],
    schools = [],
    states = [],
    districts = [],
    mandals = [],
    villages = [],
    relationships = [],
    occupations = [],
    statuses = [],
    admissionTypes = [],
    academicStatuses = [],
    activeStep = 'personal',
    errors = {},
    validatedFields,
    touchedFields,
    guardianSubmitAttempted = false,
  } = props;
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  if (!form || !set) return null;
  const readOnly = isViewMode(mode);
  const isEdit = mode === 'edit';
  const studentDisplayName = [form.first_name, form.last_name].filter(Boolean).join(' ') || 'Student';

  const religionOptions = RELIGION_OPTIONS;
  const casteOptions = props.castes ?? ['SC', 'ST', 'BC-A', 'BC-B', 'BC-C', 'BC-D', 'OC', 'Other'];
  const classOptions = props.classes ?? [];
  const courseOptions = courses;
  const academicYearOptions = academicYears;
  const orphanStatusOptions = ORPHAN_STATUS_OPTIONS;
  const occupationOptions: [string, string][] = occupations.length
    ? occupations
    : [
        ['1', 'Farmer'],
        ['2', 'Driver'],
        ['3', 'Mason'],
        ['4', 'Carpenter'],
        ['5', 'Electrician'],
        ['6', 'Teacher'],
        ['7', 'Tailor'],
        ['8', 'Homemaker'],
        ['9', 'Business'],
        ['10', 'Daily Wage Worker'],
        ['11', 'Private Employee'],
        ['12', 'Other'],
      ];
  const statusOptions: [string, string][] = statuses.length
    ? statuses
    : [
        ['1', 'Alive'],
        ['2', 'Deceased'],
        ['3', 'Abandoned'],
        ['4', 'Separated'],
        ['5', 'Divorced'],
        ['6', 'Missing'],
      ];
  const guardianMode =
    form.father_is_guardian === 'Yes' ? 'father' : form.mother_is_guardian === 'Yes' ? 'mother' : null;
  const guardianOccupationDisplay =
    occupationOptions.find(([value]) => String(value) === String(form.occ))?.[1] ?? form.occ;
  const MIN_IMAGE_BYTES = 5 * 1024;
  const MAX_IMAGE_BYTES = 1 * 1024 * 1024;
  const viewLabel = (label: string) => (readOnly ? label.replace(/\*/g, '') : label);
  const shouldShowFieldError = (key: keyof StudentFormState) => {
    if (!errors[key]) return false;
    if (touchedFields?.has(key)) return true;
    if (activeStep === 'guardian') return guardianSubmitAttempted;
    return validatedFields?.has(key) ?? false;
  };
  const getFieldState = (key: keyof StudentFormState) => {
    if (readOnly) return 'default' as const;
    const touched = touchedFields?.has(key) ?? false;
    if (shouldShowFieldError(key)) return 'error' as const;
    if (!errors[key] && touched && validatedFields?.has(key) && String(form[key] ?? '').trim())
      return 'success' as const;
    return 'default' as const;
  };
  const showMessage = shouldShowFieldError;
  const siblingSection = (
    <FormSection
      title="Siblings"
      step="sibling"
      icon={<SiblingInfoIcon />}
      description="Link brothers or sisters already registered with the foundation."
      subsection
    >
      <div className="ui-field" data-field="has_sibling">
        <span className="ui-label">{viewLabel('Does the student have a sibling in the foundation?')}</span>
        {readOnly ? (
          <input
            className={inputClass(true)}
            value={form.has_sibling || '-'}
            readOnly
            aria-readonly="true"
            tabIndex={-1}
          />
        ) : (
          <div className="ui-segmented" role="radiogroup" aria-label="Has sibling">
            {['Yes', 'No'].map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={form.has_sibling === option}
                className={form.has_sibling === option ? 'isActive' : ''}
                onClick={() => set('has_sibling', option)}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
      {form.has_sibling === 'Yes' && (
        <>
          <div className="ui-inlineSearch">
            <Field
              fieldKey="sibling_aadhaar"
              label="Sibling's Aadhaar number*"
              value={form.sibling_aadhaar}
              onChange={(v) => set('sibling_aadhaar', v)}
              onBlur={() => touch?.('sibling_aadhaar')}
              maxLength={12}
              readOnly={readOnly}
              numericOnly
              aadhaarFormat
              error={showMessage('sibling_aadhaar') ? errors.sibling_aadhaar : undefined}
              state={getFieldState('sibling_aadhaar')}
            />
            {!readOnly ? (
              <Button variant="secondary" type="button" onClick={searchSibling}>
                <FiSearch /> Find student
              </Button>
            ) : null}
          </div>
          {siblingsList.length ? (
            <ul className="ui-list" style={{ margin: 0 }}>
              {siblingsList.map((sib, idx) => (
                <li key={sib.studentId} className="ui-foundRow">
                  <Avatar name={sib.studentName} size="md" />
                  <div className="ui-cellText" style={{ flex: 1 }}>
                    <span className="ui-cellTitle">{sib.studentName}</span>
                    <span className="ui-cellSub">
                      #{sib.studentId} · Class {sib.className || sib.classId} · {sib.schoolName}
                    </span>
                  </div>
                  {!readOnly ? (
                    <button
                      type="button"
                      className="ui-iconBtn isDanger"
                      onClick={() => removeSibling?.(idx)}
                      aria-label={`Remove ${sib.studentName}`}
                    >
                      <FiX />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : siblingChecked ? (
            <p className="ui-fieldHint">No siblings linked yet. Search by Aadhaar number above.</p>
          ) : null}
        </>
      )}
    </FormSection>
  );

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (readOnly || !cameraOpen) return;
    if (capturedUrl) return;

    let cancelled = false;
    setCameraError(null);

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('Camera is not supported in this browser.');
          return;
        }
        stopCamera();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unable to access camera';
        setCameraError(msg);
      }
    };

    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOpen, capturedUrl, readOnly]);

  useEffect(() => {
    return () => {
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    };
  }, [capturedUrl]);

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size < MIN_IMAGE_BYTES || file.size > MAX_IMAGE_BYTES) {
      setUploadError('Upload photo size must be between 5KB and 1MB.');
      e.target.value = '';
      return;
    }

    setUploadError(null);

    // Avoid leaking blob URLs when re-uploading.
    if (form.image_url?.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(form.image_url);
      } catch {
        /* ignore */
      }
    }

    if (chooseImage) chooseImage(file);
    else set('image_url', URL.createObjectURL(file));
    e.target.value = '';
  };

  const capturePhoto = async () => {
    if (readOnly) return;
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);

    const makeBlob = (q: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
    let blob = await makeBlob(0.92);
    if (!blob) return;
    if (blob.size > MAX_IMAGE_BYTES) {
      for (const q of [0.85, 0.78, 0.7, 0.62, 0.55, 0.48, 0.4]) {
        const b = await makeBlob(q);
        if (!b) continue;
        blob = b;
        if (blob.size <= MAX_IMAGE_BYTES) break;
      }
    }
    if (blob.size > MAX_IMAGE_BYTES) {
      setCameraError('Captured photo is too large (max 1MB). Please try again or use upload.');
      return;
    }

    stopCamera();
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl(URL.createObjectURL(blob));
  };

  const openCamera = () => {
    if (readOnly) return;
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
    }
    setUploadError(null);
    setCameraError(null);
    setCameraOpen(true);
  };

  const closeCamera = () => {
    stopCamera();
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
    }
    setCameraOpen(false);
  };

  const useCapturedPhoto = async () => {
    if (!capturedUrl) return;
    setUploadError(null);

    const response = await fetch(capturedUrl);
    const blob = await response.blob();
    if (chooseImage) {
      chooseImage(blob);
    } else {
      set('image_url', capturedUrl);
    }

    setCapturedUrl(null);
    setCameraOpen(false);
  };

  const clearPhoto = () => {
    if (readOnly) return;
    setUploadError(null);
    if (form.image_url?.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(form.image_url);
      } catch {
        /* ignore */
      }
    }
    clearImage?.();
    set('image_url', '');
  };

  const retakePhoto = () => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
    }
    setUploadError(null);
    setCameraError(null);
  };

  return (
    <FormContainer>
      {activeStep === 'personal' ? (
        <>
          <FormSection
            title="Student details"
            step="1"
            icon={<ProfileInfoIcon />}
            description="Basic information as it appears on official documents."
          >
            <div className="ui-formGrid">
              <Field
                fieldKey="first_name"
                label="First Name*"
                value={form.first_name}
                onChange={(v) => set('first_name', v)}
                onBlur={() => touch?.('first_name')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                error={showMessage('first_name') ? errors.first_name : undefined}
                state={getFieldState('first_name')}
              />
              <Field
                fieldKey="last_name"
                label="Last Name*"
                value={form.last_name}
                onChange={(v) => set('last_name', v)}
                onBlur={() => touch?.('last_name')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                error={showMessage('last_name') ? errors.last_name : undefined}
                state={getFieldState('last_name')}
              />
              <Field
                fieldKey="email"
                label="Email"
                type="email"
                value={form.email}
                onChange={(v) => set('email', v)}
                onBlur={() => touch?.('email')}
                readOnly={readOnly}
                error={showMessage('email') ? errors.email : undefined}
                state={getFieldState('email')}
              />
              <Field
                fieldKey="dob"
                label="Date of Birth*"
                type="date"
                value={form.dob}
                onChange={(v) => set('dob', v)}
                onBlur={() => touch?.('dob')}
                readOnly={readOnly}
                error={showMessage('dob') ? errors.dob : undefined}
                state={getFieldState('dob')}
              />
              <Select
                fieldKey="gender"
                label="Gender*"
                value={form.gender}
                onChange={(v) => set('gender', v)}
                onBlur={() => touch?.('gender')}
                options={GENDER_OPTIONS}
                readOnly={readOnly || isEdit}
                lockedTooltip={isEdit ? "Gender can't be edited." : undefined}
                error={showMessage('gender') ? errors.gender : undefined}
                state={getFieldState('gender')}
              />
              <Select
                fieldKey="blood_group"
                label="Blood Group"
                value={form.blood_group}
                onChange={(v) => set('blood_group', v)}
                options={['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']}
                readOnly={readOnly}
                state={getFieldState('blood_group')}
              />
              <Select
                fieldKey="religion"
                label="Religion*"
                value={form.religion}
                onChange={(v) => set('religion', v)}
                onBlur={() => touch?.('religion')}
                options={religionOptions}
                readOnly={readOnly}
                error={showMessage('religion') ? errors.religion : undefined}
                state={getFieldState('religion')}
              />
              <Select
                fieldKey="caste"
                label="Caste*"
                value={form.caste}
                onChange={(v) => set('caste', v)}
                onBlur={() => touch?.('caste')}
                options={casteOptions}
                readOnly={readOnly}
                error={showMessage('caste') ? errors.caste : undefined}
                state={getFieldState('caste')}
              />
              <Field
                fieldKey="aadhaar_number"
                label="Aadhaar Number*"
                value={form.aadhaar_number}
                onChange={(v) => set('aadhaar_number', v)}
                onBlur={() => touch?.('aadhaar_number')}
                maxLength={12}
                subText={isEdit || readOnly || errors.aadhaar_number ? undefined : props.aadhaarStatus}
                lockedTooltip={isEdit ? "Aadhaar Number can't be edited." : undefined}
                readOnly={readOnly || isEdit}
                numericOnly
                aadhaarFormat
                error={showMessage('aadhaar_number') ? errors.aadhaar_number : undefined}
                state={getFieldState('aadhaar_number')}
              />
              <Select
                fieldKey="orphan_status"
                label="Orphan / Single Parent*"
                value={form.orphan_status}
                onChange={(v) => set('orphan_status', v)}
                onBlur={() => touch?.('orphan_status')}
                options={orphanStatusOptions}
                readOnly={readOnly}
                error={showMessage('orphan_status') ? errors.orphan_status : undefined}
                state={getFieldState('orphan_status')}
              />
            </div>
          </FormSection>
          <FormSection
            title="Photo"
            step="photo"
            icon={<PhotoImageIcon />}
            description="A clear, recent photo helps volunteers recognise the student."
          >
            <div className="ui-photoPicker">
              <div className="ui-photoPreview">
                {form.image_url ? (
                  <StudentPhoto name={studentDisplayName} src={form.image_url} size="lg" />
                ) : (
                  <PhotoImageIcon />
                )}
              </div>
              <div className="ui-photoText">
                <strong>{form.image_url ? 'Photo added' : 'No photo yet'}</strong>
                {uploadError ? (
                  <KitValidation id="student-photo-error" message={uploadError} />
                ) : (
                  <span>JPG or PNG, between 5 KB and 1 MB.</span>
                )}
              </div>
              {!readOnly ? (
                <div className="ui-photoActions">
                  <Button type="button" variant="secondary" onClick={openCamera}>
                    <PhotoCameraIcon /> Take photo
                  </Button>
                  <label className="ui-btn ui-btn--secondary ui-btn--md">
                    <PhotoUploadIcon /> Upload
                    <input accept="image/*" type="file" onChange={handlePhoto} style={{ display: 'none' }} />
                  </label>
                  {form.image_url ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={(ev) => {
                        ev.preventDefault();
                        clearPhoto();
                      }}
                      aria-label="Remove photo"
                    >
                      <FiTrash2 /> Remove
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </FormSection>
        </>
      ) : null}

      <Modal
        open={cameraOpen}
        onClose={closeCamera}
        title="Take Photo"
        width={680}
        footer={
          capturedUrl ? (
            <>
              <Button variant="secondary" type="button" onClick={retakePhoto}>
                Retake
              </Button>
              <Button type="button" onClick={useCapturedPhoto}>
                Use this photo
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" type="button" onClick={closeCamera}>
                Cancel
              </Button>
              <Button type="button" onClick={capturePhoto} disabled={!!cameraError}>
                Capture
              </Button>
            </>
          )
        }
      >
        {cameraError ? (
          <Alert>{cameraError} If camera access is blocked, close this and use Upload instead.</Alert>
        ) : capturedUrl ? (
          <img
            src={capturedUrl}
            alt="Captured"
            style={{ display: 'block', width: '100%', borderRadius: 'var(--ui-radius-lg)' }}
          />
        ) : (
          <div style={{ display: 'grid', placeItems: 'center' }}>
            <video
              ref={videoRef}
              style={{ width: '100%', borderRadius: 'var(--ui-radius-lg)', background: '#0b1220' }}
              playsInline
              autoPlay
              muted
            />
          </div>
        )}
      </Modal>

      {activeStep === 'location' ? (
        <FormSection
          title="School & class"
          step="2"
          icon={<LuSchool />}
          description="Where the student studies this academic year."
        >
          <div className="ui-formGrid">
            <Select
              fieldKey="academic_year_id"
              label="Academic Year*"
              value={form.academic_year_id}
              onChange={(v) => set('academic_year_id', v)}
              onBlur={() => touch?.('academic_year_id')}
              options={academicYearOptions}
              readOnly={readOnly}
              error={showMessage('academic_year_id') ? errors.academic_year_id : undefined}
              state={getFieldState('academic_year_id')}
            />
            <Select
              fieldKey="course_id"
              label="Course Name*"
              value={form.course_id}
              onChange={(v) => set('course_id', v)}
              onBlur={() => touch?.('course_id')}
              options={courseOptions}
              readOnly={readOnly}
              error={showMessage('course_id') ? errors.course_id : undefined}
              state={getFieldState('course_id')}
            />
            <Select
              fieldKey="st_id"
              label="State*"
              value={form.st_id}
              onChange={(v) => set('st_id', v)}
              onBlur={() => touch?.('st_id')}
              options={states}
              readOnly={readOnly}
              error={showMessage('st_id') ? errors.st_id : undefined}
              state={getFieldState('st_id')}
            />
            <Select
              fieldKey="dist_id"
              label="District*"
              value={form.dist_id}
              onChange={(v) => set('dist_id', v)}
              onBlur={() => touch?.('dist_id')}
              options={districts}
              readOnly={readOnly}
              error={showMessage('dist_id') ? errors.dist_id : undefined}
              state={getFieldState('dist_id')}
            />
            <Select
              fieldKey="mndl_id"
              label="Mandal*"
              value={form.mndl_id}
              onChange={(v) => set('mndl_id', v)}
              onBlur={() => touch?.('mndl_id')}
              options={mandals}
              readOnly={readOnly}
              error={showMessage('mndl_id') ? errors.mndl_id : undefined}
              state={getFieldState('mndl_id')}
            />
            <Select
              fieldKey="vil_id"
              label="Village*"
              value={form.vil_id}
              onChange={(v) => set('vil_id', v)}
              onBlur={() => touch?.('vil_id')}
              options={villages}
              readOnly={readOnly}
              error={showMessage('vil_id') ? errors.vil_id : undefined}
              state={getFieldState('vil_id')}
            />
            <Select
              fieldKey="sch_id"
              label="School*"
              value={form.sch_id}
              onChange={(v) => set('sch_id', v)}
              onBlur={() => touch?.('sch_id')}
              options={schools}
              readOnly={readOnly}
              error={showMessage('sch_id') ? errors.sch_id : undefined}
              state={getFieldState('sch_id')}
            />
            {form.sch_id ? (
              <Select
                fieldKey="class_id"
                label="Class*"
                value={form.class_id}
                onChange={(v) => set('class_id', v)}
                onBlur={() => touch?.('class_id')}
                options={classOptions}
                disabled={!form.course_id}
                readOnly={readOnly}
                error={showMessage('class_id') ? errors.class_id : undefined}
                state={getFieldState('class_id')}
              />
            ) : null}
            <Field
              fieldKey="roll_number"
              label="Roll Number"
              value={form.roll_number}
              onChange={(v) => set('roll_number', v)}
              onBlur={() => touch?.('roll_number')}
              readOnly={readOnly}
              error={showMessage('roll_number') ? errors.roll_number : undefined}
              state={getFieldState('roll_number')}
            />
            <Select
              fieldKey="admission_type"
              label="Admission Type*"
              value={form.admission_type}
              onChange={(v) => set('admission_type', v)}
              onBlur={() => touch?.('admission_type')}
              options={admissionTypes.length ? admissionTypes : ADMISSION_TYPE_OPTIONS}
              readOnly={readOnly}
              error={showMessage('admission_type') ? errors.admission_type : undefined}
              state={getFieldState('admission_type')}
            />
            <Select
              fieldKey="status"
              label="Status*"
              value={form.status}
              onChange={(v) => set('status', v)}
              onBlur={() => touch?.('status')}
              options={academicStatuses.length ? academicStatuses : ACADEMIC_STATUS_OPTIONS}
              readOnly={readOnly}
              error={showMessage('status') ? errors.status : undefined}
              state={getFieldState('status')}
            />
            <Field
              fieldKey="remarks"
              label="Remarks"
              value={form.remarks}
              onChange={(v) => set('remarks', v)}
              onBlur={() => touch?.('remarks')}
              readOnly={readOnly}
              state={getFieldState('remarks')}
            />
          </div>
        </FormSection>
      ) : null}

      {activeStep === 'guardian' ? (
        <FormSection
          title="Family & guardian"
          step="3"
          icon={<GuardianInfoIcon />}
          description="Parents, the guardian we contact, and any siblings in the foundation."
        >
          <FormSection
            title="Parents"
            step="parents"
            icon={<ParentInfoIcon />}
            description="Tick “Is guardian” if a parent is the student's guardian."
            subsection
          >
            <div className="ui-formGrid ui-formGrid--4">
              <Field
                fieldKey="father_first"
                label="Father First Name"
                value={form.father_first}
                onChange={(v) => set('father_first', v)}
                onBlur={() => touch?.('father_first')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                state={getFieldState('father_first')}
              />
              <Field
                fieldKey="father_last"
                label="Father Last Name"
                value={form.father_last}
                onChange={(v) => set('father_last', v)}
                onBlur={() => touch?.('father_last')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                state={getFieldState('father_last')}
              />
              <Select
                fieldKey="father_occupation"
                label="Father Occupation*"
                value={form.father_occupation}
                onChange={(v) => set('father_occupation', v)}
                onBlur={() => touch?.('father_occupation')}
                options={occupationOptions}
                readOnly={readOnly}
                error={showMessage('father_occupation') ? errors.father_occupation : undefined}
                state={getFieldState('father_occupation')}
              />
              <CheckboxField
                fieldKey="father_is_guardian"
                label="Is Guardian"
                checked={form.father_is_guardian === 'Yes'}
                onChange={(checked) => set('father_is_guardian', checked ? 'Yes' : 'No')}
                readOnly={readOnly}
              />
            </div>
            <div className="ui-formGrid ui-formGrid--4">
              <Field
                fieldKey="mother_first"
                label="Mother First Name"
                value={form.mother_first}
                onChange={(v) => set('mother_first', v)}
                onBlur={() => touch?.('mother_first')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                state={getFieldState('mother_first')}
              />
              <Field
                fieldKey="mother_last"
                label="Mother Last Name"
                value={form.mother_last}
                onChange={(v) => set('mother_last', v)}
                onBlur={() => touch?.('mother_last')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                state={getFieldState('mother_last')}
              />
              <Select
                fieldKey="mother_occupation"
                label="Mother Occupation*"
                value={form.mother_occupation}
                onChange={(v) => set('mother_occupation', v)}
                onBlur={() => touch?.('mother_occupation')}
                options={occupationOptions}
                readOnly={readOnly}
                error={showMessage('mother_occupation') ? errors.mother_occupation : undefined}
                state={getFieldState('mother_occupation')}
              />
              <CheckboxField
                fieldKey="mother_is_guardian"
                label="Is Guardian"
                checked={form.mother_is_guardian === 'Yes'}
                onChange={(checked) => set('mother_is_guardian', checked ? 'Yes' : 'No')}
                readOnly={readOnly}
              />
            </div>
            <div className="ui-formGrid ui-formGrid--4">
              <Select
                fieldKey="father_status"
                label="Father Status*"
                value={form.father_status}
                onChange={(v) => set('father_status', v)}
                onBlur={() => touch?.('father_status')}
                options={statusOptions}
                readOnly={readOnly}
                error={showMessage('father_status') ? errors.father_status : undefined}
                state={getFieldState('father_status')}
              />
              <Select
                fieldKey="mother_status"
                label="Mother Status*"
                value={form.mother_status}
                onChange={(v) => set('mother_status', v)}
                onBlur={() => touch?.('mother_status')}
                options={statusOptions}
                readOnly={readOnly}
                error={showMessage('mother_status') ? errors.mother_status : undefined}
                state={getFieldState('mother_status')}
              />
            </div>
          </FormSection>

          <FormSection
            title="Guardian"
            step="guardian"
            icon={<GuardianInfoIcon />}
            description="The person we contact about the student."
            subsection
          >
            <div className="ui-formGrid">
              <Field
                fieldKey="guardian_first"
                label="Guardian First Name*"
                value={form.guardian_first}
                onChange={(v) => set('guardian_first', v)}
                onBlur={() => touch?.('guardian_first')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                error={showMessage('guardian_first') ? errors.guardian_first : undefined}
                state={getFieldState('guardian_first')}
              />
              <Field
                fieldKey="guardian_last"
                label="Guardian Last Name*"
                value={form.guardian_last}
                onChange={(v) => set('guardian_last', v)}
                onBlur={() => touch?.('guardian_last')}
                readOnly={readOnly}
                alphabeticOnly
                maxLength={NAME_MAX_LENGTH}
                error={showMessage('guardian_last') ? errors.guardian_last : undefined}
                state={getFieldState('guardian_last')}
              />
              <Select
                fieldKey="relation"
                label="Relation*"
                value={form.relation}
                onChange={(v) => set('relation', v)}
                onBlur={() => touch?.('relation')}
                options={relationships}
                readOnly={readOnly || guardianMode !== null}
                lockedTooltip={
                  guardianMode
                    ? `Relationship is locked to ${guardianMode === 'father' ? 'Father' : 'Mother'}.`
                    : undefined
                }
                error={showMessage('relation') ? errors.relation : undefined}
                state={getFieldState('relation')}
              />
              <Field
                fieldKey="phone"
                label="Phone Number*"
                value={form.phone}
                onChange={(v) => set('phone', v)}
                onBlur={() => touch?.('phone')}
                maxLength={10}
                numericOnly
                readOnly={readOnly}
                error={showMessage('phone') ? errors.phone : undefined}
                state={getFieldState('phone')}
              />
              <Field
                fieldKey="occ"
                label="Occupation*"
                value={guardianOccupationDisplay}
                onChange={(v) => set('occ', v)}
                readOnly={readOnly || guardianMode !== null}
                lockedTooltip={
                  guardianMode ? `Occupation follows ${guardianMode === 'father' ? 'Father' : 'Mother'}.` : undefined
                }
                error={showMessage('occ') ? errors.occ : undefined}
                state={getFieldState('occ')}
              />
              <Field
                fieldKey="addr"
                label="Address*"
                value={form.addr}
                onChange={(v) => set('addr', v)}
                readOnly={readOnly}
                error={showMessage('addr') ? errors.addr : undefined}
                state={getFieldState('addr')}
              />
            </div>
          </FormSection>

          {siblingSection}
        </FormSection>
      ) : null}
    </FormContainer>
  );
}

type FieldState = 'default' | 'error' | 'success';

function placeholderLabel(label: string) {
  return label.replace(/\*/g, '').trim();
}

function FormField({
  fieldKey,
  label,
  children,
  error,
  subText,
  lockedTooltip,
  readOnly = false,
  state = 'default',
}: {
  fieldKey: keyof StudentFormState;
  label: string;
  children: ReactNode;
  error?: string;
  subText?: string;
  lockedTooltip?: string;
  readOnly?: boolean;
  state?: FieldState;
}) {
  return (
    <KitField
      inputId={`student-field-${fieldKey}`}
      label={label}
      required={!readOnly && label.includes('*')}
      error={error}
      hint={subText}
      lockedTooltip={lockedTooltip}
      state={state}
    >
      {children}
    </KitField>
  );
}

function formatAadhaar(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 12)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatAlphabeticName(value: string) {
  const lettersOnly = value.replace(/[^A-Za-z]/g, '');
  if (!lettersOnly) return '';
  return lettersOnly.charAt(0).toUpperCase() + lettersOnly.slice(1).toLowerCase();
}

function normalizeDateValue(value: string) {
  return value.replace(/^(\d{4})\d+-(\d{2})-(\d{2})$/, '$1-$2-$3');
}

function Field({
  fieldKey,
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  maxLength,
  subText,
  lockedTooltip,
  error,
  readOnly = false,
  numericOnly = false,
  alphabeticOnly = false,
  aadhaarFormat = false,
  state = 'default',
}: {
  fieldKey: keyof StudentFormState;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: string;
  maxLength?: number;
  subText?: string;
  lockedTooltip?: string;
  error?: string;
  readOnly?: boolean;
  numericOnly?: boolean;
  alphabeticOnly?: boolean;
  aadhaarFormat?: boolean;
  state?: FieldState;
}) {
  const inputType = readOnly || numericOnly || alphabeticOnly ? 'text' : type;
  const inputId = `student-field-${fieldKey}`;
  const messageId = `${inputId}-message`;
  const placeholder = placeholderLabel(label);
  const handleChange = (nextValue: string) => {
    const cleanValue = numericOnly
      ? nextValue.replace(/\D/g, '').slice(0, maxLength)
      : alphabeticOnly
        ? formatAlphabeticName(nextValue)
        : type === 'date'
          ? normalizeDateValue(nextValue)
          : nextValue;
    onChange(cleanValue);
  };

  return (
    <FormField
      fieldKey={fieldKey}
      label={label}
      error={error}
      subText={subText}
      lockedTooltip={lockedTooltip}
      readOnly={readOnly}
      state={state}
    >
      <input
        id={inputId}
        data-field={fieldKey}
        required={!readOnly && label.includes('*')}
        readOnly={readOnly}
        aria-label={placeholder}
        aria-readonly={readOnly || undefined}
        aria-invalid={state === 'error' || undefined}
        aria-describedby={error || subText ? messageId : undefined}
        tabIndex={readOnly ? -1 : undefined}
        maxLength={aadhaarFormat ? 14 : maxLength}
        type={inputType}
        inputMode={numericOnly ? 'numeric' : alphabeticOnly ? 'text' : undefined}
        pattern={numericOnly ? '\\d*' : alphabeticOnly ? '[A-Za-z]*' : undefined}
        placeholder={readOnly ? undefined : aadhaarFormat ? '1234 5678 9012' : undefined}
        className={inputClass(readOnly)}
        value={
          readOnly
            ? aadhaarFormat && value
              ? formatAadhaar(value)
              : value || '-'
            : aadhaarFormat
              ? formatAadhaar(value)
              : value
        }
        onChange={(e) => handleChange(e.target.value)}
        onBlur={onBlur}
      />
    </FormField>
  );
}

function CheckboxField({
  fieldKey,
  label,
  checked,
  onChange,
  readOnly = false,
}: {
  fieldKey: keyof StudentFormState;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="ui-field">
      <span className="ui-label" aria-hidden="true">
        &nbsp;
      </span>
      <label className="ui-checkbox">
        <input
          data-field={fieldKey}
          type="checkbox"
          checked={checked}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{label}</span>
      </label>
    </div>
  );
}

function PhotoCameraIcon() {
  return <LuCamera size={20} />;
}

function ProfileInfoIcon() {
  return <LuUser size={20} />;
}

function PhotoImageIcon() {
  return <LuImage size={20} />;
}

function ParentInfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M8 10.5a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M16 10.5a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M3.5 19a4.5 4.5 0 0 1 9 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11.5 19a4.5 4.5 0 0 1 9 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function GuardianInfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 21s7-3.5 7-9V5.5L12 3 5 5.5V12c0 5.5 7 9 7 9Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m9 12 2 2 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SiblingInfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M8.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 18.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11 18.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PhotoUploadIcon() {
  return <LuUpload size={20} />;
}
function Select({
  fieldKey,
  label,
  value,
  onChange,
  onBlur,
  options,
  subText,
  lockedTooltip,
  error,
  readOnly = false,
  disabled = false,
  state = 'default',
}: {
  fieldKey: keyof StudentFormState;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  options: (string | [string, string])[];
  subText?: string;
  lockedTooltip?: string;
  error?: string;
  readOnly?: boolean;
  disabled?: boolean;
  state?: FieldState;
}) {
  const inputId = `student-field-${fieldKey}`;
  const messageId = `${inputId}-message`;
  const normalizedOptions = toSelectOptions(options);
  const selectedLabel = normalizedOptions.find((option) => String(option.value) === String(value))?.label ?? '';

  return (
    <FormField
      fieldKey={fieldKey}
      label={label}
      error={error}
      subText={subText}
      lockedTooltip={lockedTooltip}
      readOnly={readOnly}
      state={state}
    >
      {readOnly ? (
        <input
          id={inputId}
          data-field={fieldKey}
          className={inputClass(true)}
          value={selectedLabel || value || '-'}
          readOnly
          aria-readonly="true"
          tabIndex={-1}
        />
      ) : (
        <SelectMenu
          inputId={inputId}
          dataField={fieldKey}
          value={value}
          options={normalizedOptions}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={`Select ${placeholderLabel(label).toLowerCase()}`}
          disabled={disabled}
          invalid={state === 'error'}
          describedBy={error || subText ? messageId : undefined}
          ariaLabel={placeholderLabel(label)}
        />
      )}
    </FormField>
  );
}
