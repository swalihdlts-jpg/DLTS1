import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Upload, AlertCircle, AlertTriangle, CheckCircle2, FileText, Download, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const REQUIRED_COLS = ['category', 'service_type'];
const ALL_COLS = ['category', 'sub_category', 'service_type', 'description', 'default_price', 'default_deduction', 'main_category_logo_url', 'sub_category_logo_url'];

function parseCsv(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return { error: 'empty' };
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const missingCols = REQUIRED_COLS.filter(c => !headers.includes(c));
  if (missingCols.length > 0) return { error: 'invalid_format', missing: missingCols };
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const row = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] || ''; });
    rows.push({ ...row, _rowNum: i + 1 });
  }
  return { headers, rows };
}

function validateRows(rows, existingServices) {
  const errors = [];
  const warnings = [];
  const seenKeys = new Set();

  rows.forEach(row => {
    const isBlank = Object.keys(row).filter(k => !k.startsWith('_')).every(k => !row[k]);
    if (isBlank) { errors.push(`Row ${row._rowNum}: Row is completely empty`); return; }
    if (!row.category) errors.push(`Row ${row._rowNum}: Category is required`);
    if (!row.service_type) errors.push(`Row ${row._rowNum}: Service type is required`);
    if (row.default_price !== undefined && row.default_price !== '') {
      if (isNaN(Number(row.default_price)) || Number(row.default_price) < 0)
        errors.push(`Row ${row._rowNum}: Price must be a number ≥ 0`);
    }
    if (row.default_deduction !== undefined && row.default_deduction !== '') {
      if (isNaN(Number(row.default_deduction)))
        errors.push(`Row ${row._rowNum}: Deduction must be a number`);
    }
    const key = `${row.category}|${row.sub_category || ''}|${row.service_type}`;
    if (seenKeys.has(key)) {
      warnings.push(`Row ${row._rowNum}: Duplicate in file (${row.category} / ${row.service_type})`);
    }
    seenKeys.add(key);
    const existsDup = existingServices.find(s =>
      s.main_category?.toLowerCase() === (row.category || '').toLowerCase() &&
      s.sub_category?.toLowerCase() === (row.sub_category || '').toLowerCase() &&
      s.service_type?.toLowerCase() === (row.service_type || '').toLowerCase()
    );
    if (existsDup) {
      warnings.push(`Row ${row._rowNum}: Duplicate service detected (${row.category} / ${row.service_type})`);
    }
  });

  return { errors, warnings };
}

const SAMPLE_CSV = `category,sub_category,service_type,description,default_price,default_deduction,main_category_logo_url,sub_category_logo_url
TASHEEL,VISA,NEW APPLICATION,Simple visa document logo,250,120,,
TASHEEL,VISA,RENEWAL,Simple renewal stamp logo,200,100,,
AMER,RESIDENCE,CHANGE STATUS,Simple residence identity logo,350,180,,`;

export default function CsvImportModal({ open, onOpenChange, existingServices, onImport }) {
  const [step, setStep] = useState('upload'); // upload | preview | confirm
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState('');
  const [rows, setRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [overwrite, setOverwrite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const fileRef = useRef(null);

  const [showConfirm, setShowConfirm] = useState(false);

  const reset = () => {
    setStep('upload'); setFileError(''); setRows([]); setHeaders([]);
    setErrors([]); setWarnings([]); setOverwrite(false); setLoading(false); setSuccessMsg('');
    setShowConfirm(false);
  };

  const handleClose = () => { reset(); onOpenChange(false); };

  const processFile = async (file) => {
    setFileError(''); setSuccessMsg('');
    if (!file.name.endsWith('.csv')) { setFileError('Invalid file type. Please upload a .csv file.'); return; }
    const text = await file.text();
    if (!text.trim()) { setFileError('File is empty.'); return; }
    const result = parseCsv(text);
    if (result.error === 'empty') { setFileError('File is empty.'); return; }
    if (result.error === 'invalid_format') { setFileError(`Invalid CSV format. Missing columns: ${result.missing.join(', ')}`); return; }
    const { errors: errs, warnings: warns } = validateRows(result.rows, existingServices);
    setRows(result.rows);
    setHeaders(result.headers);
    setErrors(errs);
    setWarnings(warns);
    setStep('preview');
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleFileInput = (e) => {
    const file = e.target.files[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!showConfirm) { setShowConfirm(true); return; }
    if (errors.length > 0) return;
    setLoading(true);
    let count = 0;
    for (const row of rows) {
      const data = {
        main_category: (row.category || '').toUpperCase(),
        sub_category: (row.sub_category || '').toUpperCase(),
        service_type: (row.service_type || '').toUpperCase(),
        received_price: parseFloat(row.default_price) || 0,
        description: row.description || '',
        deducted_price: parseFloat(row.default_deduction) || 0,
        main_category_logo_url: row.main_category_logo_url || '',
        sub_category_logo_url: row.sub_category_logo_url || '',
      };
      const existing = existingServices.find(s =>
        s.main_category === data.main_category &&
        s.sub_category === data.sub_category &&
        s.service_type === data.service_type
      );
      await onImport(data, existing, overwrite);
      count++;
    }
    setLoading(false);
    setSuccessMsg(`${count} services imported successfully`);
    setStep('upload');
    setRows([]);
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'sample_services.csv'; a.click();
  };

  const hasDuplicates = warnings.some(w => w.includes('Duplicate'));

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col bg-[#0F172A] border border-[#2D3748] p-0">
        <DialogHeader className="px-5 py-4 border-b border-[#2D3748] shrink-0 flex-row items-center justify-between">
          <DialogTitle className="text-white font-bold">Import Services CSV</DialogTitle>
          <button onClick={handleClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-all">
            <X className="w-4 h-4" />
          </button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* Success */}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-400 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
            </div>
          )}

          {/* File error */}
          {fileError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-400 text-sm font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" /> {fileError}
            </div>
          )}

          {step === 'upload' && (
            <>
              {/* Drop zone */}
              <div
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={cn(
                  'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200',
                  dragOver ? 'border-blue-500 bg-blue-500/10' : 'border-[#2D3748] hover:border-blue-500/50 hover:bg-white/[0.02]'
                )}
              >
                <Upload className="w-10 h-10 mx-auto mb-3 text-slate-500" />
                <p className="text-sm font-semibold text-slate-300 mb-1">Drop your CSV file here, or click to browse</p>
                <p className="text-xs text-slate-500">Upload CSV file with correct format (.csv only)</p>
                <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileInput} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#2D3748] bg-[#1E293B] px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <FileText className="w-4 h-4 text-blue-400" />
                  Required columns: <code className="font-mono text-blue-300">category, sub_category, service_type, description, default_price, default_deduction, logo urls</code>
                </div>
                <Button size="sm" variant="ghost" onClick={downloadSample}
                  className="text-xs text-blue-400 hover:text-blue-300 border border-blue-500/20 hover:bg-blue-500/10 gap-1.5 shrink-0">
                  <Download className="w-3.5 h-3.5" /> Sample CSV
                </Button>
              </div>
            </>
          )}

          {step === 'preview' && showConfirm && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] p-4 space-y-3">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                Confirm Import — {rows.length} service{rows.length !== 1 ? 's' : ''} will be imported
              </div>
              <p className="text-xs text-slate-400">
                {warnings.filter(w => w.includes('Duplicate')).length > 0
                  ? `${warnings.filter(w => w.includes('Duplicate')).length} duplicate(s) detected — ${overwrite ? 'will be overwritten' : 'will be skipped'}.`
                  : 'No duplicates found — all rows are new.'
                } Do you want to continue?
              </p>
              <div className="flex gap-2">
                <Button onClick={() => setShowConfirm(false)} variant="ghost" size="sm"
                  className="text-slate-400 hover:text-white border border-[#2D3748]">
                  ← Go Back
                </Button>
                <Button onClick={handleConfirmImport} disabled={loading}
                  className="gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold border-0 btn-lightning">
                  {loading ? 'Importing...' : `Yes, Import ${rows.length} Services`}
                </Button>
              </div>
            </div>
          )}

          {step === 'preview' && !showConfirm && (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-white">{rows.length} rows found — Preview (first 10)</p>
                <button onClick={() => setStep('upload')} className="text-xs text-slate-400 hover:text-white underline">← Back</button>
              </div>

              {/* Errors */}
              {errors.length > 0 && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/[0.06] p-3 space-y-1 max-h-32 overflow-y-auto">
                  {errors.map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-red-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {e}
                    </div>
                  ))}
                </div>
              )}

              {/* Warnings */}
              {warnings.length > 0 && errors.length === 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 space-y-1 max-h-24 overflow-y-auto">
                  {warnings.map((w, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}
                    </div>
                  ))}
                </div>
              )}

              {/* Duplicate overwrite toggle */}
              {hasDuplicates && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-3">
                  <Switch checked={overwrite} onCheckedChange={setOverwrite} />
                  <div>
                    <p className="text-xs font-semibold text-amber-300">Overwrite existing services</p>
                    <p className="text-[10px] text-slate-500">Duplicate services will be updated with new prices</p>
                  </div>
                </div>
              )}

              {/* Preview table */}
              <div className="overflow-x-auto rounded-xl border border-[#2D3748]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#1E293B] border-b border-[#2D3748]">
                      <th className="px-3 py-2 text-left text-slate-400 font-semibold uppercase tracking-wider">#</th>
                      {ALL_COLS.map(col => (
                        <th key={col} className="px-3 py-2 text-left text-slate-400 font-semibold uppercase tracking-wider">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 10).map((row, i) => {
                      const hasError = errors.some(e => e.startsWith(`Row ${row._rowNum}:`));
                      return (
                        <tr key={i} className={cn('border-b border-[#2D3748]/60', hasError ? 'bg-red-500/[0.06]' : 'hover:bg-white/[0.02]')}>
                          <td className={cn('px-3 py-2 font-mono', hasError ? 'text-red-400' : 'text-slate-500')}>{row._rowNum}</td>
                          {ALL_COLS.map(col => (
                            <td key={col} className="px-3 py-2 text-slate-300">{row[col] || <span className="text-slate-600">—</span>}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#2D3748] flex justify-between items-center shrink-0">
          <Button variant="ghost" onClick={handleClose} className="text-slate-400 hover:text-white border border-[#2D3748]">
            Cancel
          </Button>
          {step === 'preview' && !showConfirm && (
            <Button
              onClick={handleConfirmImport}
              disabled={errors.length > 0 || loading}
              className={cn(
                'gap-1.5 text-white font-semibold border-0',
                errors.length > 0
                  ? 'bg-slate-700 cursor-not-allowed opacity-60'
                  : 'bg-blue-600 hover:bg-blue-500 btn-lightning shadow-[0_0_20px_rgba(59,130,246,0.3)]'
              )}
            >
              {errors.length > 0 ? 'Fix Errors to Continue' : `Import ${rows.length} Services →`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}