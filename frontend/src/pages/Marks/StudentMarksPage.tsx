import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowRight,
  FiBookOpen,
  FiClipboard,
  FiEdit,
  FiEdit2,
  FiRefreshCw,
  FiRotateCcw,
  FiSave,
  FiUsers,
} from 'react-icons/fi';
import { getAllSchools } from '../../api/locationApi';
import { getAcademicYears, getClasses } from '../../api/studentService';
import {
  getClassMarksSheet,
  saveClassAnnualMarks,
  type ClassMarksSheet,
  type CourseSubjectMarksDto,
} from '../../api/studentMarksApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import { FormField, SelectMenu } from '../../components/form';
import {
  Alert,
  Card,
  EmptyState,
  IconButton,
  Page,
  PageHeader,
  RecordsHeader,
  SearchInput,
  Tag,
  type Tone,
} from '../../components/ui';
import { useToast } from '../../hooks/useToast';

const PASS_MARKS = 35;
const MAX_MARKS = 100;

interface Option {
  value: string;
  label: string;
}

interface StudentRow {
  studentAcademicId: number;
  studentId: number;
  admissionNo: string | null;
  studentName: string;
  status?: string | null;
}

const toNumber = (value: string): number | null => {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const cellKey = (studentAcademicId: number, courseSubjectId: number): string =>
  `${studentAcademicId}:${courseSubjectId}`;

const statusToOutcome = (status?: string | null): string => {
  if (status === '3') return 'TRANSFERRED';
  if (status === '4') return 'DROPPED';
  return 'AUTO';
};

const isOutcomeLocked = (status?: string | null): boolean => !!status && status !== '1';

const outcomeLabel = (outcome: string): string => {
  if (outcome === 'TRANSFERRED') return 'Transferred';
  if (outcome === 'DROPPED') return 'Dropped';
  return 'Auto';
};

export default function StudentMarksPage() {
  const nav = useNavigate();
  const { toast } = useToast();

  const [academicYears, setAcademicYears] = useState<Option[]>([]);
  const [schools, setSchools] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [academicYearId, setAcademicYearId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [classId, setClassId] = useState('');

  const [sheet, setSheet] = useState<ClassMarksSheet | null>(null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingSchools, setLoadingSchools] = useState(false);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  // Failures loading the year/school/class options stay on the page (a toast fades and leaves empty menus).
  const [optionsError, setOptionsError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoadingYears(true);
    setOptionsError('');
    getAcademicYears()
      .then((years) => {
        const options = years
          .filter((y) => y.academicYearId && y.academicYearName)
          .map((y) => ({ value: String(y.academicYearId), label: y.academicYearName as string }));
        setAcademicYears(options);
      })
      .catch(() => setOptionsError("We couldn't load the academic years. Check your connection and try again."))
      .finally(() => setLoadingYears(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey]);

  useEffect(() => {
    if (!academicYearId) {
      setSchools([]);
      setSchoolId('');
      return;
    }
    setLoadingSchools(true);
    setSchools([]);
    setSchoolId('');
    setClassId('');
    setSheet(null);
    setMarks({});
    setOutcomes({});
    setDirty(false);
    getAllSchools()
      .then((list: any[]) => {
        const options = list
          .filter((s) => s.schId && s.schName)
          .map((s) => ({ value: String(s.schId), label: String(s.schName) }));
        setSchools(options);
      })
      .catch(() => setOptionsError("We couldn't load the schools. Check your connection and try again."))
      .finally(() => setLoadingSchools(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYearId, retryKey]);

  useEffect(() => {
    if (!schoolId) {
      setClasses([]);
      setClassId('');
      return;
    }
    setLoadingClasses(true);
    setClasses([]);
    setClassId('');
    setSheet(null);
    setMarks({});
    setOutcomes({});
    setDirty(false);
    getClasses()
      .then((list) => {
        const options = list
          .filter((c) => c.classId && c.className)
          .map((c) => ({ value: String(c.classId), label: String(c.className) }));
        setClasses(options);
      })
      .catch(() => setOptionsError("We couldn't load the classes. Check your connection and try again."))
      .finally(() => setLoadingClasses(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, retryKey]);

  const handleLoadSheet = async () => {
    if (!academicYearId || !schoolId || !classId) {
      toast('Please select academic year, school and class first.', 'error');
      return;
    }
    setLoadingSheet(true);
    setSheet(null);
    setMarks({});
    setDirty(false);
    try {
      const data = await getClassMarksSheet(Number(academicYearId), Number(schoolId), Number(classId));
      setSheet(data);
      const next: Record<string, string> = {};
      const nextOutcomes: Record<string, string> = {};
      data.students.forEach((st) => {
        nextOutcomes[String(st.studentAcademicId)] = statusToOutcome(st.status);
        data.subjects.forEach((sub) => {
          const row = data.existingMarks?.[String(st.studentAcademicId)]?.[String(sub.courseSubjectId)];
          const existing = row?.marks ?? null;
          next[cellKey(st.studentAcademicId, sub.courseSubjectId)] =
            existing !== null && existing !== undefined ? String(existing) : '';
        });
      });
      setMarks(next);
      setOutcomes(nextOutcomes);
      if (data.students.length === 0) {
        toast('No eligible students found for the selected class.', 'error');
      }
    } catch (err: any) {
      const message = err?.response?.data?.error ?? 'Failed to load the class marks sheet.';
      toast(String(message), 'error');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleMarksChange = (studentAcademicId: number, courseSubjectId: number, value: string) => {
    setMarks((prev) => ({ ...prev, [cellKey(studentAcademicId, courseSubjectId)]: value }));
    setDirty(true);
  };

  const handleOutcomeChange = (studentAcademicId: number, value: string) => {
    setOutcomes((prev) => ({ ...prev, [String(studentAcademicId)]: value }));
    setDirty(true);
  };

  const filteredStudents: StudentRow[] = useMemo(() => {
    if (!sheet) return [];
    const q = searchText.trim().toLowerCase();
    if (!q) return sheet.students;
    return sheet.students.filter((s) => {
      const name = (s.studentName || '').toLowerCase();
      const roll = (s.admissionNo || '').toLowerCase();
      return name.includes(q) || roll.includes(q);
    });
  }, [sheet, searchText]);

  const incompleteStudentIds = useMemo(() => {
    if (!sheet) return new Set<number>();
    const incomplete = new Set<number>();
    sheet.students.forEach((st) => {
      let entered = 0;
      for (const sub of sheet.subjects) {
        const value = toNumber(marks[cellKey(st.studentAcademicId, sub.courseSubjectId)] ?? '');
        if (value !== null) entered += 1;
      }
      if (entered > 0 && entered < sheet.subjects.length) {
        incomplete.add(st.studentAcademicId);
      }
    });
    return incomplete;
  }, [sheet, marks]);

  const studentSummary = useMemo(() => {
    if (!sheet)
      return new Map<number, { total: number; max: number; percentage: number | null; result: string | null }>();
    const summary = new Map<number, { total: number; max: number; percentage: number | null; result: string | null }>();
    sheet.students.forEach((st) => {
      let total = 0;
      let count = 0;
      let anyFail = false;
      for (const sub of sheet.subjects) {
        const value = toNumber(marks[cellKey(st.studentAcademicId, sub.courseSubjectId)] ?? '');
        if (value !== null && value >= 0 && value <= MAX_MARKS) {
          total += value;
          count += 1;
          if (value < PASS_MARKS) anyFail = true;
        }
      }
      const max = sheet.subjects.length * MAX_MARKS;
      const complete = sheet.subjects.length > 0 && count === sheet.subjects.length;
      const percentage = complete && max > 0 ? (total / max) * 100 : null;
      const result = complete ? (anyFail ? 'FAIL' : 'PASS') : null;
      summary.set(st.studentAcademicId, { total, max, percentage, result });
    });
    return summary;
  }, [sheet, marks]);

  const handleSaveAll = async () => {
    if (!sheet) {
      toast('Please load a class first.', 'error');
      return;
    }
    if (sheet.subjects.length === 0) {
      toast('No subjects configured for this class.', 'error');
      return;
    }
    if (incompleteStudentIds.size > 0) {
      const names = sheet.students
        .filter((s) => incompleteStudentIds.has(s.studentAcademicId))
        .slice(0, 5)
        .map((s) => s.studentName)
        .join(', ');
      toast(
        `Complete marks for all subjects before saving. Incomplete: ${names}${incompleteStudentIds.size > 5 ? 'â€¦' : ''}`,
        'error',
      );
      return;
    }

    const students = sheet.students
      .map((st) => ({
        studentAcademicId: st.studentAcademicId,
        outcome: isOutcomeLocked(st.status) ? undefined : (outcomes[String(st.studentAcademicId)] ?? 'AUTO'),
        marks: sheet.subjects.map((sub) => ({
          courseSubjectId: sub.courseSubjectId,
          marks: toNumber(marks[cellKey(st.studentAcademicId, sub.courseSubjectId)] ?? ''),
        })),
      }))
      .filter((entry) => entry.marks.some((m) => m.marks !== null))
      .map((entry) => ({
        studentAcademicId: entry.studentAcademicId,
        outcome: entry.outcome,
        marks: entry.marks as { courseSubjectId: number; marks: number }[],
      }));

    if (students.length === 0) {
      toast('No marks entered to save.', 'error');
      return;
    }

    setSaving(true);
    try {
      const result = await saveClassAnnualMarks({
        academicYearId: Number(academicYearId),
        schoolId: Number(schoolId),
        classId: Number(classId),
        students,
      });
      setSheet(result);
      const next: Record<string, string> = {};
      const nextOutcomes: Record<string, string> = {};
      result.students.forEach((st) => {
        nextOutcomes[String(st.studentAcademicId)] = statusToOutcome(st.status);
        result.subjects.forEach((sub) => {
          const row = result.existingMarks?.[String(st.studentAcademicId)]?.[String(sub.courseSubjectId)];
          const existing = row?.marks ?? null;
          next[cellKey(st.studentAcademicId, sub.courseSubjectId)] =
            existing !== null && existing !== undefined ? String(existing) : '';
        });
      });
      setMarks(next);
      setOutcomes(nextOutcomes);
      setDirty(false);
      const outcomeCounts = Object.values(result.outcomes ?? {}).reduce(
        (acc, o) => {
          acc[o.outcome] = (acc[o.outcome] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      );
      const outcomeParts = Object.entries(outcomeCounts)
        .map(([key, count]) => `${key}: ${count}`)
        .join(', ');
      toast(
        `Saved marks for ${students.length} student(s). Outcome${outcomeParts ? ` - ${outcomeParts}` : ''}`,
        'success',
      );
    } catch (err: any) {
      const message = err?.response?.data?.error ?? 'Failed to save marks.';
      toast(String(message), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReload = () => {
    setSearchText('');
    void handleLoadSheet();
  };

  const classLabel = sheet?.className ?? classes.find((c) => c.value === classId)?.label ?? '';

  const ready = !!(academicYearId && schoolId && classId);
  const outcomeOptions = [
    { value: 'AUTO', label: 'Auto (by result)' },
    { value: 'TRANSFERRED', label: 'Transferred' },
    { value: 'DROPPED', label: 'Dropped' },
  ];
  const outcomeTone = (outcome: string): Tone =>
    outcome === 'DROPPED' ? 'red' : outcome === 'TRANSFERRED' ? 'amber' : 'gray';
  const hasGrid = !!sheet && !loadingSheet && sheet.students.length > 0 && sheet.subjects.length > 0;

  return (
    <Page>
      <PageHeader
        title="Student marks"
        subtitle="Enter annual marks for a whole class at once."
        actions={
          <>
            {sheet ? (
              <Button variant="secondary" onClick={handleReload} disabled={loadingSheet}>
                <FiRotateCcw /> Reload
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={() => nav(`/marks/add?academicYearId=${academicYearId}&schoolId=${schoolId}&classId=${classId}`)}
            >
              <FiEdit /> Edit one student
            </Button>
          </>
        }
      />

      <Card title="Choose a class" subtitle="Pick the year, school and class, then load its students.">
        {optionsError ? (
          <Alert
            action={
              <Button size="sm" variant="secondary" type="button" onClick={() => setRetryKey((key) => key + 1)}>
                <FiRefreshCw /> Retry
              </Button>
            }
          >
            {optionsError}
          </Alert>
        ) : null}
        <div className="ui-marksPicker">
          <FormField inputId="marks-year" label="Academic year">
            <SelectMenu
              inputId="marks-year"
              value={academicYearId}
              options={academicYears}
              onChange={setAcademicYearId}
              disabled={loadingYears}
              placeholder={loadingYears ? 'Loadingâ€¦' : 'Select year'}
            />
          </FormField>
          <FormField inputId="marks-school" label="School">
            <SelectMenu
              inputId="marks-school"
              value={schoolId}
              options={schools}
              onChange={setSchoolId}
              disabled={!academicYearId || loadingSchools}
              placeholder={!academicYearId ? 'Choose a year first' : loadingSchools ? 'Loadingâ€¦' : 'Select school'}
            />
          </FormField>
          <FormField inputId="marks-class" label="Class">
            <SelectMenu
              inputId="marks-class"
              value={classId}
              options={classes}
              onChange={setClassId}
              disabled={!schoolId || loadingClasses}
              placeholder={!schoolId ? 'Choose a school first' : loadingClasses ? 'Loadingâ€¦' : 'Select class'}
            />
          </FormField>
          <Button onClick={handleLoadSheet} disabled={!ready} loading={loadingSheet}>
            Load students <FiArrowRight />
          </Button>
        </div>
      </Card>

      {!sheet && !loadingSheet ? (
        <section className="ui-card">
          <EmptyState
            icon={<FiClipboard />}
            title="No class loaded yet"
            text="Choose an academic year, school and class above to start entering marks."
          />
        </section>
      ) : null}

      {loadingSheet && !sheet ? (
        <section className="ui-card">
          <DataTable
            columns={[
              { key: 'a', label: 'Student' },
              { key: 'b', label: 'Marks' },
            ]}
            rows={[]}
            loading
          />
        </section>
      ) : null}

      {sheet ? (
        <section className="ui-card">
          <RecordsHeader
            title={`Class ${classLabel} Â· annual marks`}
            count={sheet.students.length}
            busy={loadingSheet}
            actions={
              hasGrid ? (
                <SearchInput value={searchText} onChange={setSearchText} placeholder="Search students" />
              ) : undefined
            }
          />

          {sheet.students.length === 0 ? (
            <EmptyState
              icon={<FiUsers />}
              title="No students in this class"
              text="No eligible students were found for the selected class."
            />
          ) : sheet.subjects.length === 0 ? (
            <EmptyState
              icon={<FiBookOpen />}
              title="No subjects set up"
              text="Add subjects for this course under Master data â†’ Course subjects."
            />
          ) : hasGrid ? (
            <>
              <div className="ui-marksMeta">
                <span>
                  <b>{sheet.subjects.length}</b> subjects Â· pass mark {PASS_MARKS} of {MAX_MARKS}
                </span>
                {incompleteStudentIds.size > 0 ? (
                  <Tag tone="amber" dot>
                    {incompleteStudentIds.size} incomplete
                  </Tag>
                ) : (
                  <Tag tone="green" dot>
                    All complete
                  </Tag>
                )}
              </div>
              <div className="ui-tableScroll ui-marksWrap">
                <table className="ui-table ui-marksTable">
                  <thead>
                    <tr>
                      <th className="isSticky isNo">#</th>
                      <th className="isSticky isStudent">Student</th>
                      {sheet.subjects.map((sub) => (
                        <th key={sub.courseSubjectId} className="isNum" title={sub.subjectCode || ''}>
                          <span className="ui-marksSubject">
                            {sub.subjectName || 'â€”'}
                            {sub.subjectCode ? <small>{sub.subjectCode}</small> : null}
                          </span>
                        </th>
                      ))}
                      <th className="isNum">Total</th>
                      <th className="isNum">%</th>
                      <th>Result</th>
                      <th>Outcome</th>
                      <th>
                        <span className="ui-srOnly">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((st, index) => {
                      const summary = studentSummary.get(st.studentAcademicId);
                      const incomplete = incompleteStudentIds.has(st.studentAcademicId);
                      const outcome = outcomes[String(st.studentAcademicId)] ?? 'AUTO';
                      const name = st.studentName || `Student #${st.studentId}`;
                      return (
                        <tr key={st.studentAcademicId} className={incomplete ? 'isIncomplete' : undefined}>
                          <td className="isSticky isNo">{index + 1}</td>
                          <td className="isSticky isStudent">
                            <span className="ui-cellTitle">{name}</span>
                            <span className="ui-cellSub">
                              {st.admissionNo ? `Admission ${st.admissionNo}` : 'No admission number'}
                              {incomplete ? <span className="ui-marksWarn"> Â· incomplete</span> : null}
                            </span>
                          </td>
                          {sheet.subjects.map((sub: CourseSubjectMarksDto) => {
                            const value = marks[cellKey(st.studentAcademicId, sub.courseSubjectId)] ?? '';
                            const parsed = toNumber(value);
                            const valid = parsed === null || (parsed >= 0 && parsed <= MAX_MARKS);
                            const failing = parsed !== null && valid && parsed < PASS_MARKS;
                            return (
                              <td key={sub.courseSubjectId} className="isNum">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  max={MAX_MARKS}
                                  step="0.01"
                                  aria-label={`${sub.subjectName} marks for ${name}`}
                                  aria-invalid={!valid}
                                  className={`ui-input ui-marksInput${valid ? '' : ' isInvalid'}${failing ? ' isFailing' : ''}`}
                                  value={value}
                                  onChange={(e) =>
                                    handleMarksChange(st.studentAcademicId, sub.courseSubjectId, e.target.value)
                                  }
                                />
                              </td>
                            );
                          })}
                          <td className="isNum">
                            {summary && summary.total > 0 ? (
                              <b>{summary.total}</b>
                            ) : (
                              <span className="ui-muted">â€”</span>
                            )}
                            {summary && summary.total > 0 ? <span className="ui-muted"> / {summary.max}</span> : null}
                          </td>
                          <td className="isNum">
                            {summary?.percentage != null ? (
                              `${summary.percentage.toFixed(1)}%`
                            ) : (
                              <span className="ui-muted">â€”</span>
                            )}
                          </td>
                          <td>
                            {summary?.result ? (
                              <Tag tone={summary.result === 'PASS' ? 'green' : 'red'}>
                                {summary.result === 'PASS' ? 'Pass' : 'Fail'}
                              </Tag>
                            ) : (
                              <span className="ui-muted">â€”</span>
                            )}
                          </td>
                          <td>
                            {isOutcomeLocked(st.status) ? (
                              <Tag tone={outcomeTone(outcome)}>{outcomeLabel(outcome)}</Tag>
                            ) : (
                              <select
                                className="ui-input ui-nativeSelect"
                                aria-label={`Outcome for ${name}`}
                                value={outcome}
                                onChange={(e) => handleOutcomeChange(st.studentAcademicId, e.target.value)}
                              >
                                {outcomeOptions.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td>
                            <IconButton
                              label={`Edit marks for ${name} individually`}
                              onClick={() =>
                                nav(`/marks/add?studentId=${st.studentId}&academicYearId=${academicYearId}`)
                              }
                            >
                              <FiEdit2 />
                            </IconButton>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredStudents.length === 0 ? <EmptyState text={`No students match â€œ${searchText}â€.`} /> : null}
            </>
          ) : null}
        </section>
      ) : null}

      {hasGrid ? (
        <div className="ui-saveBar" role="region" aria-label="Save marks">
          <div className="ui-saveBarText">
            <b>{dirty ? 'You have unsaved changes' : 'All changes saved'}</b>
            <span>
              Auto promotes on a pass and keeps the student in class on a fail. Finalised students are locked.
            </span>
          </div>
          <Button onClick={handleSaveAll} loading={saving} disabled={loadingSheet}>
            <FiSave /> Save all marks
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
