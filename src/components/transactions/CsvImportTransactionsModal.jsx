import React, { useState, useRef } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Upload, Download, CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';
import moment from 'moment';
import { writeAuditLog } from '@/lib/accounting';

const REQUIRED_COLS = ['customer_name', 'mobile', 'received'];
const TEMPLATE_HEADERS = [
  'date', 'customer_name', 'emirates_id', 'mobile',
  'service_display', 'staff', 'payment_mode', 'status',
  'received', 'cash_amount', 'bank_amount', 'deducted', 'profit', 'notes'
];

function parseCsv(text) {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim().toLowerCase().replace(/ /g, '_'));
  const rows = lines.slice(1).map(line => {
    const cols = [];
    let inQuote = false, cur = '';
    for (const ch of line) {
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === ',' && !inQuote) { cols.push(cur.trim()); cur = ''; }
      else { cur += ch; }
    }
    cols.push(cur.trim());
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cols[i] ?? ''; });
    return obj;
  }).filter(r => r.customer_name || r.mobile);
  return { headers, rows };
}

export default function CsvImportTransactionsModal({ open, onOpenChange, onImported }) {
  const { user } = useAuth();
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState(null);
  const [defaultDate, setDefaultDate] = useState(moment().format('YYYY-MM-DD'));

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { rows: parsed, headers } = parseCsv(ev.target.result);
      const missing = REQUIRED_COLS.filter(c => !headers.includes(c));
      if (missing.length) {
        setErrors([`Missing required columns: ${missing.join(', ')}`]);
        setRows([]);
        return;
      }
      setErrors([]);
      setRows(parsed);
      setDone(null);
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const csv = [TEMPLATE_HEADERS, [
      moment().format('YYYY-MM-DD HH:mm'), 'JOHN DOE', '784-12345-123456-1',
      '0501234567', 'TASHEEL - VISA', user?.full_name || 'Staff',
      'Cash', 'Paid', '350', '0', '0', '30', '320', 'Sample note'
    ]].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'transaction_import_template.csv';
    a.click();
  };

  const handleImport = async () => {
    if (!rows.length) return;
    setImporting(true);
    let success = 0, failed = 0;
    const errs = [];

    for (const row of rows) {
      try {
        // Determine date: use row's date if present, else fallback to defaultDate
        let txDate;
        if (row.date && row.date.trim()) {
          const parsed = moment(row.date.trim(), ['YYYY-MM-DD HH:mm', 'YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY'], true);
          txDate = parsed.isValid() ? parsed.toISOString() : new Date(defaultDate + 'T12:00:00').toISOString();
        } else {
          txDate = new Date(defaultDate + 'T12:00:00').toISOString();
        }

        const received = parseFloat(row.received) || 0;
        const deducted = parseFloat(row.deducted) || 0;
        const profit = parseFloat(row.profit) ?? (received - deducted);
        const cash_amount = parseFloat(row.cash_amount) || 0;
        const bank_amount = parseFloat(row.bank_amount) || 0;

        const data = {
          date: txDate,
          customer_name: (row.customer_name || '').toUpperCase().trim(),
          emirates_id: (row.emirates_id || '').trim(),
          mobile: (row.mobile || '').trim(),
          service_display: (row.service_display || '').trim(),
          staff: (row.staff || user?.full_name || '').trim(),
          payment_mode: row.payment_mode || 'Cash',
          status: row.status || 'Paid',
          tx_status: row.tx_status || 'Done',
          received,
          cash_amount,
          bank_amount,
          deducted,
          profit,
          notes: (row.notes || '').trim(),
          govt_fee_status: deducted > 0 ? 'Pending' : 'None',
        };

        const tx = await base44.entities.Transaction.create(data);
        writeAuditLog({
          eventType: 'transaction_created',
          transactionId: tx.id,
          transactionRef: data.auto_ref || '',
          staff: data.staff,
          cashDelta: data.payment_mode === 'Cash' ? received : cash_amount,
          bankDelta: data.payment_mode === 'Bank' ? received : bank_amount,
          description: `CSV Import: ${data.customer_name} — ${data.service_display} — ${received} AED`,
        });
        success++;
      } catch (e) {
        failed++;
        errs.push(`Row "${row.customer_name}": ${e.message}`);
      }
    }

    setImporting(false);
    setDone({ success, failed, errs });
    if (success > 0 && onImported) onImported();
  };

  const reset = () => {
    setRows([]);
    setErrors([]);
    setDone(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-lg bg-[#080F1E] border border-[#1E2D42] p-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2D42]">
          <div>
            <h2 className="text-sm font-bold text-white">Import Transactions CSV</h2>
            <p className="text-[10px] text-slate-500 mt-0.5">Bulk import past transactions with a custom date</p>
          </div>
          <button onClick={() => onOpenChange(false)} className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Download template */}
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-1.5 w-full border-dashed border-primary/30 text-primary hover:bg-primary/10">
            <Download className="w-3.5 h-3.5" /> Download CSV Template
          </Button>

          {/* Default date */}
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              Default Date (used when CSV row has no date)
            </label>
            <Input
              type="date"
              value={defaultDate}
              onChange={e => setDefaultDate(e.target.value)}
              max={moment().format('YYYY-MM-DD')}
              className="h-10 bg-[#0A1628] border border-[#2D3748] text-white text-sm rounded-lg"
            />
          </div>

          {/* File upload */}
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-[#2D3748] hover:border-primary/40 rounded-xl p-6 text-center cursor-pointer transition-colors"
          >
            <Upload className="w-6 h-6 text-slate-500 mx-auto mb-2" />
            <p className="text-sm text-slate-400">Click to select CSV file</p>
            <p className="text-[10px] text-slate-600 mt-0.5">Required columns: customer_name, mobile, received</p>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" />
          </div>

          {/* Errors */}
          {errors.map((e, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {e}
            </div>
          ))}

          {/* Preview */}
          {rows.length > 0 && !done && (
            <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] overflow-hidden">
              <div className="px-3 py-2 border-b border-[#2D3748] flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">{rows.length} rows ready to import</span>
                <button onClick={reset} className="text-[10px] text-slate-500 hover:text-white">Clear</button>
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-[#1E2D42]">
                {rows.slice(0, 10).map((r, i) => (
                  <div key={i} className="px-3 py-1.5 text-[11px] text-slate-400 flex gap-3">
                    <span className="text-slate-600 w-4">{i + 1}</span>
                    <span className="font-semibold text-white/70 truncate w-32">{r.customer_name}</span>
                    <span className="text-emerald-400 font-mono">{r.received} AED</span>
                    <span className="text-slate-600 truncate">{r.date || defaultDate}</span>
                  </div>
                ))}
                {rows.length > 10 && <div className="px-3 py-1.5 text-[11px] text-slate-600">…and {rows.length - 10} more</div>}
              </div>
            </div>
          )}

          {/* Done state */}
          {done && (
            <div className={`rounded-lg border px-4 py-3 space-y-2 ${done.failed === 0 ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10'}`}>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">{done.success} imported</span>
                {done.failed > 0 && <span className="text-amber-400 ml-2">{done.failed} failed</span>}
              </div>
              {done.errs.map((e, i) => (
                <p key={i} className="text-[10px] text-amber-400">{e}</p>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Button variant="ghost" onClick={() => onOpenChange(false)} className="flex-1 border border-[#2D3748] text-slate-400">
              {done ? 'Close' : 'Cancel'}
            </Button>
            {!done && rows.length > 0 && (
              <Button onClick={handleImport} disabled={importing} className="flex-1 bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold">
                {importing ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Importing...</> : <><Upload className="w-3.5 h-3.5 mr-1.5" /> Import {rows.length} Rows</>}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}