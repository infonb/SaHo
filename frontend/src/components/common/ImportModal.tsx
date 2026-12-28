import { useState, useRef, useMemo, useEffect } from 'react';
import { FiUpload, FiDownload, FiCheckCircle } from 'react-icons/fi';
import Modal from './Modal';
import { downloadTemplate, importStudents } from '../../api/importApi';
import { getDistricts, getMandals, getSchoolsByMandal, getStates } from '../../api/locationApi';
import { getAcademicYears } from '../../api/studentService';
import { FormField, SelectMenu, type SelectOption } from '../form';
import type { BulkImportResponse } from '../../types';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ImportModal({ open, onClose }: ImportModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BulkImportResponse | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [states, setStates] = useState<SelectOption[]>([]);
  const [districts, setDistricts] = useState<SelectOption[]>([]);
  const [mandals, setMandals] = useState<SelectOption[]>([]);
  const [schools, setSchools] = useState<SelectOption[]>([]);
  const [academicYears, setAcademicYears] = useState<SelectOption[]>([]);
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [mandalId, setMandalId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([getStates(), getAcademicYears()])
      .then(([stateRows, yearRows]) => {
        if (!active) return;
        setStates(stateRows.map((item: any) => ({ value: String(item.stId ?? item.st_id), label: item.stName ?? item.st_name })));
        setAcademicYears(yearRows
          .filter((item: any) => item.isActive === true && item.isDeleted !== true)
          .map((item: any) => ({ value: String(item.academicYearId), label: item.academicYearName })));
      })
      .catch(() => {
        if (active) setTemplateError('Could not load states or academic years. Please try again.');
      });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!stateId) { setDistricts([]); return; }
    let active = true;
    getDistricts(Number(stateId))
      .then((items: any[]) => active && setDistricts(items.map((item) => ({ value: String(item.distId ?? item.dist_id), label: item.distName ?? item.dist_name }))))
      .catch(() => active && setDistricts([]));
    return () => { active = false; };
  }, [stateId]);

  useEffect(() => {
    if (!districtId) { setMandals([]); return; }
    let active = true;
    getMandals(Number(districtId))
      .then((items: any[]) => active && setMandals(items.map((item) => ({ value: String(item.mndlId ?? item.mndl_id), label: item.mndlName ?? item.mndl_name }))))
      .catch(() => active && setMandals([]));
    return () => { active = false; };
  }, [districtId]);

  useEffect(() => {
    if (!mandalId) { setSchools([]); return; }
    let active = true;
    getSchoolsByMandal(Number(mandalId))
      .then((items: any[]) => active && setSchools(items.map((item) => ({ value: String(item.schId ?? item.sch_id), label: item.schName ?? item.sch_name }))))
      .catch(() => active && setSchools([]));
    return () => { active = false; };
  }, [mandalId]);

  const templateSelection = {
    stateId: Number(stateId),
    districtId: Number(districtId),
    mandalId: Number(mandalId),
    schoolId: Number(schoolId),
    academicYearId: Number(academicYearId),
  };
  const canDownloadTemplate = [
    [states, stateId], [districts, districtId], [mandals, mandalId], [schools, schoolId], [academicYears, academicYearId],
  ].every(([items, selected]) => (items as SelectOption[]).some((item) => item.value === selected));

  const handleDownloadTemplate = async () => {
    if (!canDownloadTemplate) return;
    setTemplateLoading(true);
    setTemplateError('');
    try {
      await downloadTemplate(templateSelection);
    } catch {
      setTemplateError('Could not download the customized template. Please try again.');
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && (dropped.name.endsWith('.xlsx') || dropped.name.endsWith('.xls'))) {
      setFile(dropped);
      setResult(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await importStudents(file);
      setResult(res);
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: BulkImportResponse } };
      if (axiosError.response?.data) {
        setResult(axiosError.response.data);
      } else {
        setResult({
          success: false,
          totalRows: 0,
          validRows: 0,
          invalidRows: 0,
          errors: [{ row: 0, message: 'Failed to import file. Please try again.' }],
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setLoading(false);
    setStateId('');
    setDistrictId('');
    setMandalId('');
    setSchoolId('');
    setAcademicYearId('');
    setTemplateError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const hasErrors = result?.errors != null && result.errors.length > 0;

  const groupedErrors = useMemo(() => {
    if (!hasErrors) return [];
    const map: Record<number, string[]> = {};
    for (const err of result.errors!) {
      if (!map[err.row]) map[err.row] = [];
      map[err.row].push(err.message);
    }
    return Object.entries(map)
      .map(([row, messages]) => ({ row: Number(row), messages }))
      .sort((a, b) => a.row - b.row);
  }, [result?.errors, hasErrors]);

  const importButton = file && !result ? (
    <button
      type="button"
      className="btn btnGreen"
      style={{ width: '100%', marginTop: 16 }}
      onClick={handleUpload}
      disabled={loading}
    >
      {loading ? 'Importing...' : 'Upload & Import'}
    </button>
  ) : null;

  return (
    <Modal open={open} onClose={handleClose} title="Import Students" width={600}>
      <div className="import-modal-body">
        <div className="import-template-selects">
          <FormField inputId="import-state" label="1. State" required>
            <SelectMenu inputId="import-state" value={stateId} options={states} onChange={(value) => {
              setStateId(value); setDistrictId(''); setMandalId(''); setSchoolId('');
            }} placeholder="Select State" />
          </FormField>
          <FormField inputId="import-district" label="2. District" required>
            <SelectMenu inputId="import-district" value={districtId} options={districts} disabled={!stateId} onChange={(value) => {
              setDistrictId(value); setMandalId(''); setSchoolId('');
            }} placeholder="Select District" />
          </FormField>
          <FormField inputId="import-mandal" label="3. Mandal" required>
            <SelectMenu inputId="import-mandal" value={mandalId} options={mandals} disabled={!districtId} onChange={(value) => {
              setMandalId(value); setSchoolId('');
            }} placeholder="Select Mandal" />
          </FormField>
          <FormField inputId="import-school" label="4. School" required>
            <SelectMenu inputId="import-school" value={schoolId} options={schools} disabled={!mandalId} onChange={setSchoolId} placeholder="Select School" />
          </FormField>
          <FormField inputId="import-academic-year" label="5. Academic Year" required>
            <SelectMenu inputId="import-academic-year" value={academicYearId} options={academicYears} onChange={setAcademicYearId} placeholder="Select Academic Year" />
          </FormField>
        </div>
        {templateError ? <p className="import-template-error" role="alert">{templateError}</p> : null}
        <button
          type="button"
          className="btn btnGreen"
          style={{ width: '100%', marginBottom: 16 }}
          onClick={handleDownloadTemplate}
          disabled={!canDownloadTemplate || templateLoading}
        >
          <FiDownload size={16} />
          &nbsp;{templateLoading ? 'Preparing Template...' : 'Download Customized Excel Template'}
        </button>

        {/* A label around a visually hidden (not `hidden`) file input: clicking anywhere opens the picker,
            and keyboard users can Tab to the input and press Enter or Space. */}
        <label
          className={`import-drop-zone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileSelect}
            className="ui-srOnly"
          />
          {file ? (
            <div className="import-file-info">
              <FiUpload size={24} />
              <p className="import-file-name">{file.name}</p>
              <p className="import-file-size">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          ) : (
            <div className="import-drop-text">
              <FiUpload size={32} />
              <p>Drag & drop an Excel file here, or click to browse</p>
              <p className="import-drop-hint">Supports .xlsx files</p>
            </div>
          )}
        </label>

        {importButton}

        {loading && (
          <div className="import-progress">
            <div className="spinner" />
            <p>Processing file...</p>
          </div>
        )}

        {result && (
          <div className="import-result success">
            <FiCheckCircle size={24} />
            <div className="import-result-text">
              <h3>Import Summary</h3>
              <p>Total Rows: {result.totalRows}</p>
              <p>Valid Rows: {result.validRows}</p>
              <p>Invalid Rows: {result.invalidRows}</p>
              <p>Students Imported: {result.studentsImported ?? 0}</p>
              <p>Guardians Created: {result.guardiansCreated ?? 0}</p>
            </div>
          </div>
        )}

        {hasErrors && (
          <div className="import-errors">
            <h4>Failed Rows</h4>
            <div className="import-errors-list">
              {groupedErrors.map(({ row, messages }) => (
                <div key={row} className="import-error-item">
                  <div className="import-error-row">Row {row}</div>
                  {messages.map((msg, i) => (
                    <div key={i} className="import-error-msg">&bull; {msg}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
