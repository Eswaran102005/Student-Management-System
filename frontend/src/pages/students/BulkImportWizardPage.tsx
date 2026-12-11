import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  UploadCloud,
  Download,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Users,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

export const BulkImportWizardPage: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedProgramme, setSelectedProgramme] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [csvRawText, setCsvRawText] = useState('');
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Fetch Cascading Masters
  const { data: cascadeData } = useQuery({
    queryKey: ['masters-cascade', selectedProgramme, selectedBatch],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: selectedProgramme || undefined,
          batchId: selectedBatch || undefined,
        },
      });
      return res.data.data;
    },
  });

  const programmes = cascadeData?.programmes || [];
  const batches = cascadeData?.batches || [];
  const sections = cascadeData?.sections || [];

  // Preview Mutation
  const previewMutation = useMutation({
    mutationFn: async (rows: any[]) => {
      const res = await api.post('/bulk/students/preview', {
        rows,
        programmeId: selectedProgramme,
        batchId: selectedBatch,
        sectionId: selectedSection,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setPreviewData(data);
      setStep(2);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to parse and validate CSV rows',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Confirm Mutation
  const confirmMutation = useMutation({
    mutationFn: async (validRows: any[]) => {
      const res = await api.post('/bulk/students/confirm', {
        validRows,
        programmeId: selectedProgramme,
        batchId: selectedBatch,
        sectionId: selectedSection,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setImportResult(data);
      setStep(3);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to complete bulk registration',
      });
      setTimeout(() => setFeedback(null), 4000);
    },
  });

  // Parse CSV text to object rows
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/bulk/students/template', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'student_import_template.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to download CSV template. Please verify permissions.' });
    }
  };

  const handleParseAndPreview = () => {
    if (!selectedProgramme || !selectedBatch || !selectedSection) {
      setFeedback({ type: 'error', message: 'Please select Programme, Batch, and Section before continuing' });
      return;
    }

    if (!csvRawText.trim()) {
      setFeedback({ type: 'error', message: 'Please paste CSV data with headers before validating.' });
      return;
    }

    const lines = csvRawText.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setFeedback({ type: 'error', message: 'CSV must contain a header row and at least one student row.' });
      return;
    }

    const headers = parseCsvLine(lines[0]);
    const parsedRows = lines.slice(1).map((line) => {
      const values = parseCsvLine(line);
      const row: any = {};
      headers.forEach((h, i) => {
        row[h] = values[i] || '';
      });
      return row;
    });

    previewMutation.mutate(parsedRows);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#292126] dark:text-white">Bulk Student Registration Wizard</h1>
            <p className="text-xs text-[#53434B] dark:text-[#c7b9c1] mt-0.5">
              3-Step automated CSV / Excel intake with row-level validation and sequential Register Number assignment
            </p>
          </div>
        </div>

        {/* Wizard Step Indicator */}
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className={`px-2.5 py-1 rounded-full ${step >= 1 ? 'bg-[#800021] text-white' : 'bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1]'}`}>1</span>
          <span className="text-[#81747A] dark:text-[#5a4550]">&rarr;</span>
          <span className={`px-2.5 py-1 rounded-full ${step >= 2 ? 'bg-[#800021] text-white' : 'bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1]'}`}>2</span>
          <span className="text-[#81747A] dark:text-[#5a4550]">&rarr;</span>
          <span className={`px-2.5 py-1 rounded-full ${step === 3 ? 'bg-[#800021] text-white' : 'bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1]'}`}>3</span>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 border shadow-sm transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/50'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800/50'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* STEP 1: UPLOAD & PLACEMENT SELECTION */}
      {step === 1 && (
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm space-y-6">
          <h2 className="text-sm font-bold text-[#292126] dark:text-white border-b border-[#EADDE0] dark:border-[#38232c] pb-2">
            Step 1: Academic Target Placement & File Intake
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#53434B] dark:text-[#d1c3cb] mb-1">Programme</label>
              <select
                value={selectedProgramme}
                onChange={(e) => {
                  setSelectedProgramme(e.target.value);
                  setSelectedBatch('');
                  setSelectedSection('');
                }}
                className="w-full px-3 py-2 text-xs border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-[#800021]/25 focus:border-[#800021]"
              >
                <option value="">Select Programme...</option>
                {programmes.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#53434B] dark:text-[#d1c3cb] mb-1">Batch</label>
              <select
                value={selectedBatch}
                disabled={!selectedProgramme}
                onChange={(e) => {
                  setSelectedBatch(e.target.value);
                  setSelectedSection('');
                }}
                className="w-full px-3 py-2 text-xs border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-[#800021]/25 focus:border-[#800021] disabled:bg-slate-100 dark:disabled:bg-[#1a1116] disabled:text-[#81747A] dark:disabled:text-[#7c6d75] disabled:cursor-not-allowed"
              >
                <option value="">Select Batch...</option>
                {batches.map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#53434B] dark:text-[#d1c3cb] mb-1">Section</label>
              <select
                value={selectedSection}
                disabled={!selectedBatch}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-[#800021]/25 focus:border-[#800021] disabled:bg-slate-100 dark:disabled:bg-[#1a1116] disabled:text-[#81747A] dark:disabled:text-[#7c6d75] disabled:cursor-not-allowed"
              >
                <option value="">Select Section...</option>
                {sections.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl flex items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-[#292126] dark:text-white block">Download Template</span>
              <span className="text-[11px] text-[#53434B] dark:text-[#c7b9c1]">
                Official CSV format with headers: fullName, gender, contactNo, parentEmail, applicationId
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c] hover:bg-[#FFF0F3] dark:hover:bg-[#291b24] text-[#292126] dark:text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV Template
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#53434B] dark:text-[#d1c3cb] mb-1">
              Paste CSV Data (with header row)
            </label>
            <textarea
              rows={6}
              placeholder="fullName,gender,contactNo,parentEmail,parentContactNo,applicationId&#10;Kavitha Selvam,Female,+91 9876543210,parent@example.com,+91 9876543200,APP-2024-9001"
              value={csvRawText}
              onChange={(e) => setCsvRawText(e.target.value)}
              className="w-full font-mono text-xs p-3 border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white placeholder-[#81747A] dark:placeholder-[#8f7e87] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#800021]/25 focus:border-[#800021]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <Button
              variant="primary"
              size="md"
              icon={<ArrowRight className="w-4 h-4" />}
              isLoading={previewMutation.isPending}
              onClick={handleParseAndPreview}
            >
              Parse & Validate Preview
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: ROW VALIDATION PREVIEW */}
      {step === 2 && previewData && (
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[#EADDE0] dark:border-[#38232c] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#292126] dark:text-white">Step 2: Validation Preview</h2>
              <p className="text-xs text-[#53434B] dark:text-[#c7b9c1]">
                {previewData.validCount} valid record(s) ready to import &bull; {previewData.invalidCount} error(s) detected
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">{previewData.validCount} Valid</Badge>
              {previewData.invalidCount > 0 && <Badge variant="danger">{previewData.invalidCount} Errors</Badge>}
            </div>
          </div>

          {/* Invalid Rows Alert if any */}
          {previewData.invalidRows.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-rose-700 dark:text-rose-400 block">Identified Row Validation Issues:</span>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {previewData.invalidRows.map((inv: any, i: number) => (
                  <div key={i} className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-xl text-xs text-rose-900 dark:text-rose-200">
                    <span className="font-bold">Row {inv.rowNumber}:</span> {inv.errors.join(', ')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Valid Rows Table */}
          <div>
            <span className="text-xs font-bold text-[#292126] dark:text-white block mb-2">Valid Students Ready for Registration:</span>
            <div className="overflow-x-auto border border-[#EADDE0] dark:border-[#38232c] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF8F6] dark:bg-[#140D11] text-[#53434B] dark:text-[#c7b9c1] font-semibold border-b border-[#EADDE0] dark:border-[#38232c]">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Gender</th>
                    <th className="py-2.5 px-3">Contact No</th>
                    <th className="py-2.5 px-3">App ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EADDE0] dark:divide-[#38232c] text-[#292126] dark:text-white">
                  {previewData.validRows.map((r: any, idx: number) => (
                    <tr key={idx} className="hover:bg-[#FFF8F6] dark:hover:bg-[#291b24]">
                      <td className="py-2.5 px-3 font-mono text-[#81747A] dark:text-[#a89aa1]">{r.rowNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#292126] dark:text-white">{r.fullName}</td>
                      <td className="py-2.5 px-3">{r.gender}</td>
                      <td className="py-2.5 px-3 font-mono">{r.contactNo}</td>
                      <td className="py-2.5 px-3 font-mono text-[#800021] dark:text-[#f0abb9]">{r.applicationId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between items-center pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <Button variant="secondary" size="sm" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={previewData.validCount === 0}
              isLoading={confirmMutation.isPending}
              onClick={() => confirmMutation.mutate(previewData.validRows)}
            >
              Confirm & Generate Register Numbers ({previewData.validCount})
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: CONFIRMATION & REGISTER NUMBERS */}
      {step === 3 && importResult && (
        <div className="bg-white dark:bg-[#1e151b] p-8 rounded-2xl border border-[#EADDE0] dark:border-[#38232c] shadow-sm text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#292126] dark:text-white">Bulk Registration Complete!</h2>
            <p className="text-xs text-[#53434B] dark:text-[#c7b9c1] mt-1">
              Successfully generated Register Numbers for {importResult.importedCount} student(s) in active section
            </p>
          </div>

          {/* Generated Numbers Table */}
          <div className="max-w-2xl mx-auto border border-[#EADDE0] dark:border-[#38232c] rounded-xl overflow-hidden text-left text-xs">
            <div className="bg-[#FFF8F6] dark:bg-[#140D11] p-3 font-bold text-[#292126] dark:text-white border-b border-[#EADDE0] dark:border-[#38232c]">
              Assigned Register Numbers
            </div>
            <div className="divide-y divide-[#EADDE0] dark:divide-[#38232c] max-h-60 overflow-y-auto">
              {importResult.students.map((s: any) => (
                <div key={s.id} className="p-3 flex items-center justify-between">
                  <span className="font-semibold text-[#292126] dark:text-white">{s.fullName}</span>
                  <Badge variant="primary" size="sm" className="font-mono">
                    {s.registerNo}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-center gap-3">
            <Button variant="primary" size="md" onClick={() => setStep(1)}>
              Register Another Batch
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BulkImportWizardPage;
