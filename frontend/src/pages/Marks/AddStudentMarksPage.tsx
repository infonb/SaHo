import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiArrowLeft, FiBookOpen, FiSave, FiSearch, FiUser } from 'react-icons/fi';
import { getAcademicYears, getStudentById } from '../../api/studentService';
import { getStudents, type StudentsResponse } from '../../api/studentApi';
import {
  getMarksByStudentAcademicId,
  getSubjectsByClass,
  saveAnnualMarks,
  type CourseSubjectMarksDto,
  type StudentMarksResponse,
} from '../../api/studentMarksApi';
import Button from '../../components/common/Button';
import { FormField, SelectMenu } from '../../components/form';
import {
  Card,
  CellMain,
  EmptyState,
  Page,
  PageHeader,
  RecordsHeader,
  Skeleton,
  StatCard,
  StatGrid,
  Tag,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';

const PASS_MARKS = 35;
const MAX_MARKS = 100;

interface StudentOption {
  value: number;
  label: string;
}

const toNumber = (value: string): number | null => {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

export default function AddStudentMarksPage() {
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();

  const [academicYears, setAcademicYears] = useState<{ value: string; label: string }[]>([]);
  const [academicYearId, setAcademicYearId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [studentOptions, setStudentOptions] = useState<StudentOption[]>([]);
  const [searching, setSearching] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState<{
    studentId: number;
    studentName: string;
    studentAcademicId: number;
    academicYearName: string | null;
    className: string | null;
    classId: number | null;
    admissionNo: string | null;
    schoolName: string | null;
  } | null>(null);

  const [subjects, setSubjects] = useState<CourseSubjectMarksDto[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<StudentMarksResponse | null>(null);

  useEffect(() => {
    getAcademicYears()
      .then((years) => {
        const options = years
          .filter((y) => y.academicYearId && y.academicYearName)
          .map((y) => ({ value: String(y.academicYearId), label: y.academicYearName as string }));
        setAcademicYears(options);
        const current = options[0];
        if (current) setAcademicYearId(current.value);

        const studentParam = searchParams.get('studentId');
        if (studentParam) {
          const yearParam = searchParams.get('academicYearId');
          if (yearParam) setAcademicYearId(yearParam);
          void handleSelectStudent(Number(studentParam));
        }
      })
      .catch(() => toast('Failed to load academic years.', 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchStudents = useCallback(async () => {
    if (!academicYearId) {
      toast('Please select an academic year first.', 'error');
      return;
    }
    setSearching(true);
    setStudentOptions([]);
    setSelectedStudent(null);
    setSubjects([]);
    setMarks({});
    setSaved(null);
    try {
      const data: StudentsResponse = await getStudents({
        pageNumber: 1,
        pageSize: 50,
        filters: { search: searchText, academic_year_id: academicYearId },
      });
      const options = data.students.map((s) => ({
        value: s.student_id,
        label: `${s.full_name || `Student #${s.student_id}`} â€” Class ${s.class_id || '-'} Â· ${s.sch_name || '-'}`,
      }));
      setStudentOptions(options);
      if (options.length === 0) {
        toast('No students found for the selected academic year.', 'error');
      }
    } catch {
      toast('Failed to search students.', 'error');
    } finally {
      setSearching(false);
    }
  }, [academicYearId, searchText, toast]);

  const handleSelectStudent = async (studentId: number) => {
    setSelectedStudent(null);
    setSubjects([]);
    setMarks({});
    setSaved(null);
    setLoadingSubjects(true);
    try {
      const profile = await getStudentById(studentId);
      const academic = profile?.academicDetails;
      const studentAcademicId = profile?.studentAcademicId ?? academic?.studentAcademicId ?? null;
      if (!studentAcademicId) {
        toast('No active academic record found for this student.', 'error');
        return;
      }
      const classId = profile?.classId ?? academic?.classId ?? null;
      if (!classId) {
        toast('No class found for this student.', 'error');
        return;
      }

      setSelectedStudent({
        studentId,
        studentName: profile?.studentName ?? `Student #${studentId}`,
        studentAcademicId,
        academicYearName:
          profile?.academicYearName ??
          academicYears.find((y) => y.value === String(academic?.academicYearId ?? profile?.academicYearId))?.label ??
          null,
        className: profile?.className ?? null,
        classId,
        admissionNo: profile?.admissionNo ?? academic?.admissionNo ?? null,
        schoolName: profile?.schoolName ?? null,
      });

      const subjectList = await getSubjectsByClass(classId);
      setSubjects(subjectList);
      const initial: Record<string, string> = {};
      subjectList.forEach((s) => {
        initial[String(s.courseSubjectId)] = '';
      });
      setMarks(initial);

      try {
        const existing = await getMarksByStudentAcademicId(studentAcademicId);
        if (existing.subjects?.length) {
          const prefilled: Record<string, string> = { ...initial };
          existing.subjects.forEach((s) => {
            if (s.marks !== null && s.marks !== undefined) {
              prefilled[String(s.courseSubjectId)] = String(s.marks);
            }
          });
          setMarks(prefilled);
          setSaved(existing);
        }
      } catch {
        // no existing marks yet - treat as fresh entry
      }
    } catch {
      toast('Failed to load student details.', 'error');
    } finally {
      setLoadingSubjects(false);
    }
  };

  const handleMarksChange = (courseSubjectId: number, value: string) => {
    setMarks((prev) => ({ ...prev, [String(courseSubjectId)]: value }));
    setSaved(null);
  };

  const parsed = useMemo(() => {
    let total = 0;
    let count = 0;
    const rows = subjects.map((s) => {
      const value = toNumber(marks[String(s.courseSubjectId)] ?? '');
      const valid = value !== null && value >= 0 && value <= MAX_MARKS;
      if (valid && value !== null) {
        total += value;
        count += 1;
      }
      return { subject: s, value, valid };
    });
    const maxTotal = subjects.length * MAX_MARKS;
    const percentage = count > 0 && maxTotal > 0 ? (total / maxTotal) * 100 : null;
    const allPresent = subjects.length > 0 && count === subjects.length;
    const anyFail = rows.some((r) => r.valid && r.value !== null && r.value < PASS_MARKS);
    const overallResult = allPresent ? (anyFail ? 'FAIL' : 'PASS') : null;
    return { rows, total, maxTotal, percentage, overallResult, count };
  }, [subjects, marks]);

  const handleSave = async () => {
    if (!selectedStudent) {
      toast('Please select a student first.', 'error');
      return;
    }
    if (subjects.length === 0) {
      toast('No subjects to save.', 'error');
      return;
    }

    const entries = subjects.map((s) => ({
      courseSubjectId: s.courseSubjectId,
      marks: toNumber(marks[String(s.courseSubjectId)] ?? ''),
    }));
    const invalid = entries.filter((e) => e.marks === null || e.marks < 0 || e.marks > MAX_MARKS);
    if (invalid.length > 0) {
      toast('Please enter valid marks (0-100) for every subject.', 'error');
      return;
    }

    setSaving(true);
    try {
      const result = await saveAnnualMarks({
        studentId: selectedStudent.studentId,
        studentAcademicId: selectedStudent.studentAcademicId,
        createdBy: user?.user_id || 1,
        marks: entries as { courseSubjectId: number; marks: number }[],
      });
      setSaved(result);
      toast(
        result.overallResult === 'PASS'
          ? 'Marks saved successfully. Result: PASS'
          : 'Marks saved successfully. Result: FAIL',
        'success',
      );
    } catch (err: any) {
      const message = err?.response?.data?.error ?? err?.message ?? 'Failed to save marks.';
      toast(String(message), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    nav('/marks');
  };

  const studentMenuOptions = studentOptions.map((option) => ({ value: String(option.value), label: option.label }));
  const resultTone = (result: string | null | undefined) => (result === 'PASS' ? 'green' : 'red');
  const finalResult = saved?.overallResult ?? parsed.overallResult;
  const initials =
    (selectedStudent?.studentName ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?';
  const showSheet = !!selectedStudent && !loadingSubjects && subjects.length > 0;

  return (
    <Page>
      <PageHeader
        eyebrow="Student marks"
        title="Enter marks for one student"
        subtitle="Find the student, fill in each subject, then save."
        actions={
          <Button variant="secondary" onClick={handleCancel}>
            <FiArrowLeft /> Back to class sheet
          </Button>
        }
      />

      <Card title="Find the student" subtitle="Pick the academic year, then search by name or Aadhaar.">
        <div className="ui-marksPicker">
          <FormField inputId="marks-one-year" label="Academic year">
            <SelectMenu
              inputId="marks-one-year"
              value={academicYearId}
              options={academicYears}
              placeholder={academicYears.length ? 'Select year' : 'No academic years'}
              onChange={(value) => {
                setAcademicYearId(value);
                setStudentOptions([]);
                setSelectedStudent(null);
                setSubjects([]);
                setMarks({});
                setSaved(null);
              }}
            />
          </FormField>
          <FormField inputId="marks-one-search" label="Name or Aadhaar">
            <div className="ui-inputGroup">
              <input
                id="marks-one-search"
                className="ui-input"
                placeholder="e.g. Kundana"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleSearchStudents();
                }}
              />
              <button
                type="button"
                className="ui-inputAddon"
                onClick={handleSearchStudents}
                disabled={searching}
                aria-label="Search students"
              >
                {searching ? <span className="ui-spinner" aria-hidden="true" /> : <FiSearch />}
              </button>
            </div>
          </FormField>
          <FormField inputId="marks-one-student" label="Student">
            <SelectMenu
              inputId="marks-one-student"
              value={selectedStudent ? String(selectedStudent.studentId) : ''}
              options={studentMenuOptions}
              onChange={(value) => handleSelectStudent(Number(value))}
              disabled={studentOptions.length === 0}
              placeholder={studentOptions.length ? `Choose from ${studentOptions.length} found` : 'Search first'}
            />
          </FormField>
        </div>
      </Card>

      {!selectedStudent && !loadingSubjects ? (
        <section className="ui-card">
          <EmptyState
            icon={<FiUser />}
            title="No student selected"
            text="Search for a student above to see their subjects and enter marks."
          />
        </section>
      ) : null}

      {loadingSubjects ? (
        <section className="ui-card" aria-busy="true">
          <div className="ui-cardBody" style={{ display: 'grid', gap: 12 }}>
            <Skeleton width={220} height={20} />
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} height={36} />
            ))}
          </div>
        </section>
      ) : null}

      {selectedStudent && !loadingSubjects ? (
        <section className="ui-card">
          <div className="ui-cardBody" style={{ display: 'grid', gap: 20 }}>
            <div className="ui-profileHead">
              <div className="ui-photoPreview" aria-hidden="true">
                <span className="ui-photoInitials">{initials}</span>
              </div>
              <div>
                <strong>{selectedStudent.studentName}</strong>
                <span>
                  {[
                    selectedStudent.className ? `Class ${selectedStudent.className}` : null,
                    selectedStudent.schoolName,
                    selectedStudent.admissionNo ? `Admission ${selectedStudent.admissionNo}` : null,
                    selectedStudent.academicYearName,
                  ]
                    .filter(Boolean)
                    .join(' Â· ') || 'â€”'}
                </span>
              </div>
            </div>

            {subjects.length === 0 ? (
              <EmptyState
                icon={<FiBookOpen />}
                title="No subjects for this class"
                text="Add subjects to the class under Master data â†’ Course subjects, then come back."
              />
            ) : (
              <StatGrid label="Marks summary">
                <StatCard label="Total" value={`${parsed.total} / ${parsed.maxTotal}`} />
                <StatCard
                  label="Percentage"
                  value={parsed.percentage !== null ? `${parsed.percentage.toFixed(1)}%` : 'â€”'}
                />
                <StatCard label="Subjects entered" value={`${parsed.count} / ${subjects.length}`} tone="earth" />
                <StatCard
                  label="Result"
                  tone="earth"
                  value={finalResult ? <Tag tone={resultTone(finalResult)}>{finalResult}</Tag> : 'â€”'}
                  note={finalResult ? undefined : 'Shown once every subject has marks'}
                />
              </StatGrid>
            )}
          </div>
        </section>
      ) : null}

      {showSheet ? (
        <section className="ui-card">
          <RecordsHeader title="Annual marks" count={subjects.length} />
          <div className="ui-tableScroll">
            <table className="ui-table isCompact">
              <thead>
                <tr>
                  <th style={{ width: 56 }}>#</th>
                  <th>Subject</th>
                  <th style={{ width: 120 }}>Marks /{MAX_MARKS}</th>
                  <th style={{ width: 96 }}>Result</th>
                </tr>
              </thead>
              <tbody>
                {parsed.rows.map((row, index) => {
                  const raw = marks[String(row.subject.courseSubjectId)] ?? '';
                  const invalid = raw !== '' && !row.valid;
                  const failing = row.valid && row.value !== null && row.value < PASS_MARKS;
                  const preview = row.valid && row.value !== null ? (failing ? 'FAIL' : 'PASS') : null;
                  return (
                    <tr key={row.subject.courseSubjectId}>
                      <td className="ui-num">{index + 1}</td>
                      <td>
                        <CellMain title={row.subject.subjectName || 'â€”'} sub={row.subject.subjectCode || undefined} />
                      </td>
                      <td>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={MAX_MARKS}
                          step="0.01"
                          className={`ui-input ui-marksInput${invalid ? ' isInvalid' : ''}${failing ? ' isFailing' : ''}`}
                          value={raw}
                          placeholder="â€”"
                          aria-label={`Marks for ${row.subject.subjectName || 'subject'}`}
                          aria-invalid={invalid || undefined}
                          onChange={(event) => handleMarksChange(row.subject.courseSubjectId, event.target.value)}
                        />
                      </td>
                      <td>{preview ? <Tag tone={resultTone(preview)}>{preview}</Tag> : 'â€”'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {showSheet ? (
        <div className="ui-saveBar" role="region" aria-label="Save marks">
          <div className="ui-saveBarText">
            <b>{saved ? 'Marks saved' : 'Not saved yet'}</b>
            <span>
              Enter 0â€“{MAX_MARKS} for every subject. Below {PASS_MARKS} counts as a fail.
            </span>
          </div>
          <Button variant="ghost" onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} loading={saving}>
            <FiSave /> Save marks
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
