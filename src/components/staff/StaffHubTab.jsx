import React, { useState, useMemo, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users, FileText, ClipboardList, AlertCircle, Wallet, FolderOpen,
  Settings, ChevronRight, ArrowLeft, Plus, Trash2, Pencil, Save,
  Search, X, MessageCircle, CreditCard, Calendar, Star,
  Printer, History, Loader2, BadgeCheck, BadgeMinus, TrendingUp,
  Clock, LogIn, LogOut, CheckCircle2, XCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import InvoiceHistory from '@/components/invoices/InvoiceHistory';
import moment from 'moment';

const HUB_CARDS = [
  { id: 'customers',    label: 'My Customers',           icon: Users,         color: 'from-sky-300/28 via-cyan-500/14 to-slate-950/30',     glow: 'hover:shadow-sky-400/30',     desc: 'View & search your customers' },
  { id: 'invoices',     label: 'Invoices & Quotes',      icon: FileText,      color: 'from-violet-300/28 via-indigo-500/14 to-slate-950/30', glow: 'hover:shadow-violet-400/30',  desc: 'Create professional documents' },
  { id: 'pending',      label: 'Pending Dues',           icon: AlertCircle,   color: 'from-amber-300/28 via-orange-500/14 to-slate-950/30',  glow: 'hover:shadow-amber-400/30',   desc: 'Unpaid & partial transactions' },
  { id: 'txn_pending',  label: 'Transaction Pending',    icon: CreditCard,    color: 'from-orange-300/28 via-red-500/14 to-slate-950/30',    glow: 'hover:shadow-orange-400/30',  desc: 'Full pending transaction breakdown' },
  { id: 'services',     label: 'Services',               icon: Settings,      color: 'from-emerald-300/28 via-teal-500/14 to-slate-950/30',  glow: 'hover:shadow-emerald-400/30', desc: 'View, edit & manage services' },
  { id: 'salary',       label: 'My Salary',              icon: Wallet,        color: 'from-rose-300/26 via-pink-500/14 to-slate-950/30',     glow: 'hover:shadow-rose-400/30',    desc: 'Salary & commission breakdown' },
  { id: 'documents',    label: 'My Documents',           icon: FolderOpen,    color: 'from-lime-300/26 via-emerald-500/14 to-slate-950/30',  glow: 'hover:shadow-lime-400/30',    desc: 'Invoices & quotations history' },
  { id: 'attendance',   label: 'My Attendance Report',   icon: Calendar,      color: 'from-cyan-300/28 via-blue-500/14 to-slate-950/30',     glow: 'hover:shadow-cyan-400/30',    desc: 'Check-in/out & attendance history' },
];

const COMPANY = {
  name: 'DrivingLicense Typing Services LLC',
  short: 'DLTS',
  address: 'Abu Dhabi, United Arab Emirates',
  phone: '+971 502535289',
  email: 'Drivemetyping@gmail.com',
};

const BANK = {
  bank: 'ADCB Abu Dhabi Commercial Bank',
  name: 'Driving License Typing Services LLC',
  account: '13545851920001',
  iban: 'AE680030013545851920001',
};

const STATUS_COLORS = {
  Paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/20',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/20',
  Partial: 'bg-blue-500/15 text-blue-300 border-blue-500/20',
  Advance: 'bg-orange-500/15 text-orange-300 border-orange-500/20',
  Cancelled: 'bg-red-500/15 text-red-300 border-red-500/20',
  Refunded: 'bg-purple-500/15 text-purple-300 border-purple-500/20',
};

const emptyItem = () => ({ description: '', qty: 1, price: 0 });

function money(v) {
  return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function getNextDocNumber(type) {
  const period = moment().format('YYYYMM');
  const prefix = type === 'invoice' ? 'INV' : 'QUO';
  const counters = await base44.entities.InvoiceCounter.filter({ type, period });
  let counter = counters[0];
  const nextSeq = (counter?.last_seq || 0) + 1;
  const seqStr = String(nextSeq).padStart(4, '0');
  if (counter) {
    await base44.entities.InvoiceCounter.update(counter.id, { last_seq: nextSeq });
  } else {
    await base44.entities.InvoiceCounter.create({ type, period, last_seq: nextSeq });
  }
  return `${prefix}-${period}-${seqStr}`;
}

// ── MY CUSTOMERS ───────────────────────────────────────────────
function MyCustomers({ transactions }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const customerMap = useMemo(() => {
    const map = {};
    transactions.forEach(tx => {
      const key = tx.emirates_id || tx.customer_name;
      if (!map[key]) map[key] = { name: tx.customer_name, eid: tx.emirates_id, mobile: tx.mobile, transactions: [], totalSpent: 0, lastDate: null };
      map[key].transactions.push(tx);
      map[key].totalSpent += (tx.received || 0);
      if (tx.mobile) map[key].mobile = tx.mobile;
      const d = tx.date ? new Date(tx.date) : null;
      if (d && (!map[key].lastDate || d > map[key].lastDate)) map[key].lastDate = d;
    });
    return map;
  }, [transactions]);

  const customers = useMemo(() =>
    Object.values(customerMap)
      .filter(c => !search || [c.name, c.eid, c.mobile].some(f => f?.toLowerCase().includes(search.toLowerCase())))
      .sort((a, b) => b.totalSpent - a.totalSpent),
    [customerMap, search]);

  const sel = selected ? customerMap[selected] : null;

  if (sel) return (
    <div className="space-y-3">
      <button onClick={() => setSelected(null)} className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to list
      </button>
      <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border/50 bg-gradient-to-r from-primary/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-lg font-bold text-primary">
              {sel.name?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-bold text-white">{sel.name?.toUpperCase()}</h2>
              <p className="text-[10px] text-white/40 font-mono">{sel.eid || 'No EID'}</p>
            </div>
            {sel.mobile && (
              <Button size="sm" variant="outline" className="gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 text-xs h-7"
                onClick={() => window.open(`https://wa.me/${sel.mobile}?text=${encodeURIComponent(`Dear ${sel.name}, thank you for choosing DLTS!`)}`, '_blank')}>
                <MessageCircle className="w-3 h-3" /> WA
              </Button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-px bg-border/30 rounded-lg overflow-hidden mt-3">
            {[['Total', sel.totalSpent.toFixed(2), 'text-emerald-400'], ['Visits', sel.transactions.length, 'text-white'], ['Avg', sel.transactions.length ? (sel.totalSpent / sel.transactions.length).toFixed(0) : 0, 'text-blue-400']].map(([l, v, c]) => (
              <div key={l} className="bg-card px-3 py-2 text-center">
                <p className="text-[9px] text-white/40 uppercase tracking-wide">{l}</p>
                <p className={`text-base font-bold font-mono ${c}`}>{v}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <Table>
            <TableHeader><TableRow className="border-border/30 hover:bg-transparent">
              <TableHead className="text-[10px] text-white/40">Date</TableHead>
              <TableHead className="text-[10px] text-white/40">Service</TableHead>
              <TableHead className="text-[10px] text-white/40 text-right">AED</TableHead>
              <TableHead className="text-[10px] text-white/40">Status</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {sel.transactions.sort((a, b) => new Date(b.date) - new Date(a.date)).map(tx => (
                <TableRow key={tx.id} className="border-border/20 hover:bg-white/[0.02]">
                  <TableCell className="text-xs font-mono text-white/60">{moment(tx.date).format('DD MMM YY')}</TableCell>
                  <TableCell className="text-xs text-white/80 max-w-[110px] truncate">{tx.service_display || '—'}</TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold text-emerald-400">{(tx.received||0).toFixed(2)}</TableCell>
                  <TableCell><Badge className={`text-[9px] border ${STATUS_COLORS[tx.status] || 'bg-white/5 text-white/40'}`}>{tx.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
        <Input placeholder="Search name, EID, mobile..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 text-xs h-9" />
        {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"><X className="w-3.5 h-3.5" /></button>}
      </div>
      <div className="space-y-1.5">
        {customers.map((c, idx) => (
          <button key={c.eid || c.name} onClick={() => setSelected(c.eid || c.name)}
            className="w-full text-left rounded-xl border border-border/40 bg-card hover:border-border/70 transition-all px-3.5 py-3 flex items-center gap-3 group">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${idx === 0 ? 'bg-amber-500/20 text-amber-300' : idx === 1 ? 'bg-slate-400/15 text-slate-300' : idx === 2 ? 'bg-orange-600/15 text-orange-400' : 'bg-white/5 text-white/30'}`}>
              {idx < 3 ? <Star className="w-3 h-3" /> : idx + 1}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{c.name?.toUpperCase()}</p>
              <p className="text-[10px] text-white/40 font-mono truncate">{c.eid || 'No EID'}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold text-emerald-400 font-mono">{c.totalSpent.toFixed(0)}</p>
              <p className="text-[10px] text-white/30">{c.transactions.length} tx</p>
            </div>
            <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-white/50 shrink-0" />
          </button>
        ))}
        {customers.length === 0 && <div className="py-12 text-center text-white/25 text-sm">No customers found</div>}
      </div>
    </div>
  );
}

// ── INVOICE / QUOTATION FORM (with bank details + signature + live preview) ──
function DocForm({ type }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isInvoice = type === 'invoice';
  const label = isInvoice ? 'Invoice' : 'Quotation';
  const printRef = useRef();
  const [loading, setLoading] = useState(false);
  const [trNumber, setTrNumber] = useState('');
  const [trMessage, setTrMessage] = useState('');
  const { data: transactions = [] } = useQuery({ queryKey: ['transactions-for-invoice'], queryFn: () => base44.entities.Transaction.list('-date', 1000) });

  const [showSignModal, setShowSignModal] = useState(false);
  const [signature, setSignature] = useState(null);
  const canvasRef = useRef();
  const isDrawing = useRef(false);

  const [doc, setDoc] = useState({
    number: null,
    date: moment().format('YYYY-MM-DD'),
    due_date: moment().add(1, 'days').format('YYYY-MM-DD'),
    customer_name: '',
    customer_mobile: '',
    customer_address: '',
    notes: '',
    items: [emptyItem()],
  });

  const setField = (key, val) => setDoc(d => ({ ...d, [key]: val }));
  const setItem = (i, key, val) => {
    const items = [...doc.items];
    items[i] = { ...items[i], [key]: val };
    setDoc(d => ({ ...d, items }));
  };
  const addItem = () => setDoc(d => ({ ...d, items: [...d.items, emptyItem()] }));
  const removeItem = (i) => setDoc(d => ({ ...d, items: d.items.filter((_, idx) => idx !== i) }));

  const total = doc.items.reduce((s, it) => s + (parseFloat(it.price) || 0) * (parseInt(it.qty) || 0), 0);
  const preparedBy = user?.full_name || user?.email || 'Staff';

  const fillFromTransaction = () => {
    const key = trNumber.trim().toLowerCase();
    const tx = transactions.find(t => [t.auto_ref, t.reference_number, t.id].some(v => String(v || '').toLowerCase() === key));
    if (!tx) { setTrMessage('Transaction not found'); return; }
    const newItem = {
      description: tx.service_display || tx.service_type || tx.sub_category || 'Service',
      qty: 1,
      price: Number(tx.service_amount || tx.received || 0),
    };
    setDoc(d => {
      const isFirstFill = !d.customer_name && !d.customer_mobile;
      const existingNotes = d.notes ? d.notes + '\n' : '';
      return {
        ...d,
        ...(isFirstFill && {
          customer_name: tx.customer_name || '',
          customer_mobile: tx.mobile || '',
          customer_address: tx.emirates_id ? `Emirates ID: ${tx.emirates_id}` : '',
        }),
        items: [...d.items.filter(it => it.description !== ''), newItem],
        notes: existingNotes + `TR: ${tx.auto_ref || tx.reference_number || tx.id}`,
      };
    });
    setTrMessage(`✓ Added: ${newItem.description} — AED ${newItem.price}`);
    setTrNumber('');
  };

  const startDraw = (e) => {
    isDrawing.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const r = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / r.width;
    const scaleY = canvasRef.current.height / r.height;
    ctx.beginPath();
    ctx.moveTo(((e.clientX || e.touches[0].clientX) - r.left) * scaleX, ((e.clientY || e.touches[0].clientY) - r.top) * scaleY);
  };
  const draw = (e) => {
    if (!isDrawing.current) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const r = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / r.width;
    const scaleY = canvasRef.current.height / r.height;
    ctx.lineTo(((e.clientX || e.touches[0].clientX) - r.left) * scaleX, ((e.clientY || e.touches[0].clientY) - r.top) * scaleY);
    ctx.strokeStyle = '#1e40af'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
  };
  const stopDraw = () => { isDrawing.current = false; };
  const clearSig = () => { const ctx = canvasRef.current.getContext('2d'); ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height); };
  const saveSig = () => { setSignature(canvasRef.current.toDataURL()); setShowSignModal(false); };

  const handlePrint = async () => {
    setLoading(true);
    let number = doc.number;
    if (!number) {
      number = await getNextDocNumber(type);
      setDoc(d => ({ ...d, number }));
    }
    if (!doc.number) {
      await base44.entities.InvoiceRecord.create({
        type, number, date: doc.date, due_date: doc.due_date,
        customer_name: doc.customer_name, customer_mobile: doc.customer_mobile, customer_address: doc.customer_address,
        items: doc.items.map(it => `${it.description || 'Item'} — Qty: ${it.qty || 1} — AED ${parseFloat(it.price || 0).toFixed(2)}`),
        subtotal: total, vat: 0, total, notes: doc.notes, prepared_by: preparedBy, prepared_by_email: user?.email,
      });
      queryClient.invalidateQueries({ queryKey: ['invoiceRecords'] });
    }
    setLoading(false);
    const content = printRef.current?.innerHTML.replace(`${type === 'invoice' ? 'INV' : 'QUO'}-${moment().format('YYYYMM')}-XXXX`, number);
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) { alert('Please allow popups for this site to print.'); return; }
    printWindow.document.write(`<!DOCTYPE html><html><head><title>${label} - ${number}</title><style>*{margin:0;padding:0;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif}body{background:#fff;color:#111;padding:40px;font-size:13px}table{width:100%;border-collapse:collapse;margin-bottom:24px}thead tr{background:#1e40af;color:#fff}th{padding:10px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px}td{padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:13px}tr:nth-child(even) td{background:#f9fafb}@media print{body{padding:24px}}</style></head><body>${content}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  const SignModal = showSignModal && (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', zIndex:50, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div className="bg-card rounded-xl border border-border/50 p-5 space-y-3 w-[360px]">
        <h3 className="text-sm font-semibold text-white/70 uppercase tracking-wider">Draw Signature</h3>
        <canvas ref={canvasRef} width={320} height={140} className="rounded-lg border border-border/50 bg-white cursor-crosshair w-full"
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw} />
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={clearSig} className="text-xs text-white/50">Clear</Button>
          <Button size="sm" onClick={saveSig} className="flex-1 text-xs bg-primary text-white">Save Signature</Button>
          <Button size="sm" variant="ghost" onClick={() => setShowSignModal(false)} className="text-xs text-white/50">Cancel</Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {SignModal}
      {/* Form */}
      <div className="space-y-4">
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-white/70 uppercase tracking-wider">{label} Details</h3>
          {isInvoice && (
            <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-3 space-y-2">
              <Label className="text-xs text-cyan-100">TR Number Autofill</Label>
              <div className="flex gap-2">
                <Input value={trNumber} onChange={e => setTrNumber(e.target.value)} placeholder="Enter TR / TXN reference" className="text-xs" onKeyDown={e => e.key === 'Enter' && fillFromTransaction()} />
                <Button size="sm" onClick={fillFromTransaction}>Fill</Button>
              </div>
              {trMessage && <p className="text-xs text-cyan-100/80">{trMessage}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-white/50">{label} No.</Label>
              <Input value={doc.number || `${type === 'invoice' ? 'INV' : 'QUO'}-${moment().format('YYYYMM')}-XXXX`} readOnly className={`text-xs bg-muted/50 cursor-not-allowed font-mono ${!doc.number ? 'text-muted-foreground italic' : ''}`} />
            </div>
            <div className="space-y-1"><Label className="text-xs text-white/50">Date</Label><Input type="date" value={doc.date} onChange={e => setField('date', e.target.value)} className="text-xs" /></div>
            {isInvoice && <div className="space-y-1"><Label className="text-xs text-white/50">Due Date</Label><Input type="date" value={doc.due_date} onChange={e => setField('due_date', e.target.value)} className="text-xs" /></div>}
          </div>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-white/70 uppercase tracking-wider">Client Info</h3>
          <div className="space-y-1"><Label className="text-xs text-white/50">Customer Name</Label><Input value={doc.customer_name} onChange={e => setField('customer_name', e.target.value)} placeholder="Full name" className="text-xs" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label className="text-xs text-white/50">Mobile</Label><Input value={doc.customer_mobile} onChange={e => setField('customer_mobile', e.target.value)} placeholder="+971..." className="text-xs" /></div>
            <div className="space-y-1"><Label className="text-xs text-white/50">Address</Label><Input value={doc.customer_address} onChange={e => setField('customer_address', e.target.value)} placeholder="City, UAE" className="text-xs" /></div>
          </div>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white/70 uppercase tracking-wider">Services / Items</h3>
            <Button size="sm" variant="ghost" onClick={addItem} className="gap-1 text-xs text-primary hover:bg-primary/10 border border-primary/20"><Plus className="w-3 h-3" /> Add Row</Button>
          </div>
          <div className="space-y-2">
            {doc.items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6"><Input value={it.description} onChange={e => setItem(i, 'description', e.target.value)} placeholder="Description" className="text-xs" /></div>
                <div className="col-span-2"><Input type="number" value={it.qty} onChange={e => setItem(i, 'qty', e.target.value)} placeholder="Qty" className="text-xs" min={1} /></div>
                <div className="col-span-3"><Input type="number" value={it.price} onChange={e => setItem(i, 'price', e.target.value)} placeholder="Price" className="text-xs" min={0} /></div>
                <div className="col-span-1 flex justify-center">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive/60 hover:text-destructive" onClick={() => removeItem(i)} disabled={doc.items.length === 1}><Trash2 className="w-3 h-3" /></Button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-sm font-bold border-t border-border/30 pt-2">
            <span className="text-white/50">Total</span>
            <span className="font-mono text-white">AED {total.toFixed(2)}</span>
          </div>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-4 space-y-1">
          <Label className="text-xs text-white/50">Notes / Terms</Label>
          <Input value={doc.notes} onChange={e => setField('notes', e.target.value)} placeholder="Payment terms, validity, etc." className="text-xs" />
        </div>
        <div className="rounded-xl border border-border/50 bg-card px-4 py-3 flex items-center gap-2 text-xs text-white/40">
          <span>Prepared by:</span>
          <span className="text-white/60 font-medium">{preparedBy}</span>
          {signature && (
            <span className="ml-auto text-emerald-400 flex items-center gap-1">
              ✓ Signed
              <button onClick={() => setSignature(null)} className="text-white/30 hover:text-destructive ml-1 text-xs">✕</button>
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowSignModal(true)} variant="outline" className="gap-2 border-primary/30 text-primary hover:bg-primary/10">
            ✍️ {signature ? 'Re-sign' : 'Sign'}
          </Button>
          <Button onClick={handlePrint} disabled={loading} className="flex-1 gap-2 btn-lightning bg-gradient-to-r from-primary to-cyan-500 border-0 text-white font-semibold shadow-[0_0_20px_rgba(59,130,246,0.35)]">
            <Printer className="w-4 h-4" /> {loading ? 'Generating…' : 'Print / Save as PDF'}
          </Button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-xl border border-border/50 bg-white overflow-auto max-h-[85vh] shadow-2xl">
        <div ref={printRef} className="p-8 text-[#111] min-h-[600px]" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28, paddingBottom:16, borderBottom:'3px solid #1e40af' }}>
            <div>
              <h1 style={{ fontSize:20, fontWeight:800, color:'#1e40af', letterSpacing:-0.5 }}>{COMPANY.name}</h1>
              <p style={{ color:'#6b7280', fontSize:11, marginTop:2 }}>{COMPANY.address}</p>
              <p style={{ color:'#6b7280', fontSize:11 }}>{COMPANY.phone} · {COMPANY.email}</p>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ background:'#1e40af', color:'#fff', fontSize:15, fontWeight:700, padding:'5px 16px', borderRadius:6, display:'inline-block', marginBottom:8 }}>{label.toUpperCase()}</div>
              <p style={{ fontSize:11, color:'#6b7280' }}>No: <strong style={{ color: doc.number ? '#111' : '#9ca3af' }}>{doc.number || `${type === 'invoice' ? 'INV' : 'QUO'}-${moment().format('YYYYMM')}-XXXX`}</strong></p>
              <p style={{ fontSize:11, color:'#6b7280' }}>Date: <strong style={{ color:'#111' }}>{moment(doc.date).format('DD MMM YYYY')}</strong></p>
              {isInvoice && <p style={{ fontSize:11, color:'#6b7280' }}>Due: <strong style={{ color:'#e11d48' }}>{moment(doc.due_date).format('DD MMM YYYY')}</strong></p>}
            </div>
          </div>
          <div style={{ marginBottom:20 }}>
            <p style={{ fontSize:9, textTransform:'uppercase', letterSpacing:1, color:'#9ca3af', marginBottom:4 }}>Bill To</p>
            <p style={{ fontSize:14, fontWeight:700, color:'#111' }}>{doc.customer_name || 'Customer Name'}</p>
            {doc.customer_mobile && <p style={{ fontSize:11, color:'#6b7280' }}>{doc.customer_mobile}</p>}
            {doc.customer_address && <p style={{ fontSize:11, color:'#6b7280' }}>{doc.customer_address}</p>}
          </div>
          <table style={{ width:'100%', borderCollapse:'collapse', marginBottom:20 }}>
            <thead>
              <tr style={{ background:'#1e40af', color:'#fff' }}>
                <th style={{ padding:'8px 10px', textAlign:'left', fontSize:10, textTransform:'uppercase', letterSpacing:0.5 }}>#</th>
                <th style={{ padding:'8px 10px', textAlign:'left', fontSize:10, textTransform:'uppercase', letterSpacing:0.5 }}>Description</th>
                <th style={{ padding:'8px 10px', textAlign:'center', fontSize:10, textTransform:'uppercase', letterSpacing:0.5 }}>Qty</th>
                <th style={{ padding:'8px 10px', textAlign:'right', fontSize:10, textTransform:'uppercase', letterSpacing:0.5 }}>Unit Price</th>
                <th style={{ padding:'8px 10px', textAlign:'right', fontSize:10, textTransform:'uppercase', letterSpacing:0.5 }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((it, i) => (
                <tr key={i} style={{ borderBottom:'1px solid #e5e7eb', background: i % 2 === 1 ? '#f9fafb' : '#fff' }}>
                  <td style={{ padding:'8px 10px', fontSize:12, color:'#6b7280' }}>{i + 1}</td>
                  <td style={{ padding:'8px 10px', fontSize:12 }}>{it.description || '—'}</td>
                  <td style={{ padding:'8px 10px', fontSize:12, textAlign:'center' }}>{it.qty}</td>
                  <td style={{ padding:'8px 10px', fontSize:12, textAlign:'right' }}>AED {parseFloat(it.price || 0).toFixed(2)}</td>
                  <td style={{ padding:'8px 10px', fontSize:12, textAlign:'right', fontWeight:600 }}>AED {((parseFloat(it.price) || 0) * (parseInt(it.qty) || 0)).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:24 }}>
            <table style={{ width:240 }}>
              <tbody>
                <tr style={{ borderTop:'2px solid #1e40af' }}>
                  <td style={{ padding:'8px 8px', fontSize:14, fontWeight:700, color:'#1e40af' }}>TOTAL</td>
                  <td style={{ padding:'8px 8px', fontSize:14, fontWeight:700, color:'#1e40af', textAlign:'right' }}>AED {total.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {doc.notes && (
            <div style={{ clear:'both', marginTop:16, paddingTop:12, borderTop:'1px solid #e5e7eb' }}>
              <p style={{ fontSize:9, textTransform:'uppercase', letterSpacing:1, color:'#9ca3af', marginBottom:4 }}>Notes / Terms</p>
              <p style={{ fontSize:11, color:'#374151' }}>{doc.notes}</p>
            </div>
          )}
          <div style={{ marginTop:20, padding:'10px 14px', background:'#f0f7ff', borderRadius:8, border:'1px solid #bfdbfe' }}>
            <p style={{ fontSize:9, textTransform:'uppercase', letterSpacing:1, color:'#9ca3af', marginBottom:6 }}>Payment / Bank Details</p>
            <table style={{ fontSize:11, color:'#374151', borderCollapse:'collapse', width:'100%' }}>
              <tbody>
                <tr><td style={{ paddingRight:16, color:'#6b7280', paddingBottom:3, width:120 }}>Bank</td><td style={{ fontWeight:600 }}>{BANK.bank}</td></tr>
                <tr><td style={{ paddingRight:16, color:'#6b7280', paddingBottom:3 }}>Account Name</td><td style={{ fontWeight:600 }}>{BANK.name}</td></tr>
                <tr><td style={{ paddingRight:16, color:'#6b7280', paddingBottom:3 }}>Account No.</td><td style={{ fontWeight:600, fontFamily:'monospace' }}>{BANK.account}</td></tr>
                <tr><td style={{ paddingRight:16, color:'#6b7280' }}>IBAN</td><td style={{ fontWeight:600, fontFamily:'monospace' }}>{BANK.iban}</td></tr>
              </tbody>
            </table>
          </div>
          {signature && (
            <div style={{ marginTop:16, display:'flex', justifyContent:'flex-end' }}>
              <div style={{ textAlign:'center' }}>
                <img src={signature} alt="Signature" style={{ height:60, display:'block', marginBottom:4 }} />
                <div style={{ borderTop:'1px solid #d1d5db', paddingTop:4, fontSize:10, color:'#9ca3af' }}>Authorised Signature</div>
              </div>
            </div>
          )}
          <div style={{ marginTop:40, borderTop:'1px solid #e5e7eb', paddingTop:10 }}>
            <p style={{ textAlign:'center', fontSize:10, color:'#9ca3af' }}>{COMPANY.name} · {COMPANY.address} · {COMPANY.email}</p>
            <p style={{ textAlign:'right', fontSize:9, color:'#d1d5db', marginTop:4 }}>Prepared by: {preparedBy}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PENDING DUES ───────────────────────────────────────────────
function PendingDues({ transactions }) {
  const pending = useMemo(() =>
    transactions.filter(tx => ['Pending','Partial','Advance'].includes(tx.status) && !tx.is_muted)
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [transactions]);
  const totalDue = pending.reduce((s, tx) => s + (tx.pending_amount || tx.deducted || 0), 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3">
          <p className="text-[10px] text-amber-400/70 uppercase tracking-wide">Pending Count</p>
          <p className="text-2xl font-bold text-amber-400 font-mono">{pending.length}</p>
        </div>
        <div className="rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3">
          <p className="text-[10px] text-red-400/70 uppercase tracking-wide">Total Due</p>
          <p className="text-xl font-bold text-red-400 font-mono">{totalDue.toFixed(0)} AED</p>
        </div>
      </div>
      {pending.length === 0 ? (
        <div className="py-12 text-center text-white/25 text-sm">No pending transactions 🎉</div>
      ) : (
        <div className="space-y-2">
          {pending.map(tx => (
            <div key={tx.id} className="rounded-xl border border-amber-500/15 bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{tx.customer_name}</p>
                  <p className="text-[10px] text-white/40 font-mono">{tx.auto_ref}</p>
                  <p className="text-xs text-white/50 mt-0.5 truncate">{tx.service_display}</p>
                </div>
                <div className="text-right shrink-0">
                  <Badge className={`text-[9px] border mb-1 ${STATUS_COLORS[tx.status] || ''}`}>{tx.status}</Badge>
                  <p className="text-sm font-bold font-mono text-amber-400">{(tx.pending_amount || tx.deducted || 0).toFixed(2)} AED</p>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-2 text-[10px] text-white/30">
                <Calendar className="w-3 h-3" />
                <span>{moment(tx.date).format('DD MMM YYYY')}</span>
                {tx.due_date && <span className={moment(tx.due_date).isBefore(moment(),'day') ? 'text-red-400 font-semibold' : 'text-amber-400'}>Due: {moment(tx.due_date).format('DD MMM')}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── TRANSACTION PENDING BREAKDOWN ──────────────────────────────
function TransactionPendingBreakdown({ transactions }) {
  const [expanded, setExpanded] = useState(null);
  const pending = useMemo(() =>
    transactions.filter(tx => ['Pending', 'Partial', 'Advance'].includes(tx.status) && !tx.is_muted)
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [transactions]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Total', pending.length, 'text-orange-400', 'border-orange-500/20 bg-orange-500/[0.06]'],
          ['Due', pending.reduce((s, t) => s + (t.pending_amount||0), 0).toFixed(0) + ' AED', 'text-red-400', 'border-red-500/20 bg-red-500/[0.06]'],
          ['Partial', pending.filter(t => t.status==='Partial').reduce((s, t) => s + (t.partial_amount||0), 0).toFixed(0) + ' AED', 'text-blue-400', 'border-blue-500/20 bg-blue-500/[0.06]'],
        ].map(([l, v, c, bx]) => (
          <div key={l} className={`rounded-xl border p-2.5 ${bx}`}>
            <p className="text-[9px] text-white/40 uppercase tracking-wide">{l}</p>
            <p className={`text-base font-bold font-mono ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      {pending.length === 0 ? (
        <div className="py-12 text-center text-white/25 text-sm">No pending transactions 🎉</div>
      ) : (
        <div className="space-y-2">
          {pending.map(tx => (
            <div key={tx.id} className="rounded-xl border border-orange-500/15 bg-card overflow-hidden">
              <button className="w-full text-left p-3" onClick={() => setExpanded(expanded === tx.id ? null : tx.id)}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{tx.customer_name}</p>
                    <p className="text-[10px] text-white/40 font-mono">{tx.auto_ref}</p>
                    <p className="text-xs text-white/50 mt-0.5 truncate">{tx.service_display}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge className={`text-[9px] border mb-1 ${STATUS_COLORS[tx.status] || ''}`}>{tx.status}</Badge>
                    <p className="text-sm font-bold font-mono text-orange-400">{(tx.pending_amount || 0).toFixed(2)} AED</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-white/30">
                  <Calendar className="w-3 h-3" />
                  <span>{moment(tx.date).format('DD MMM YYYY')}</span>
                  {tx.due_date && <span className={moment(tx.due_date).isBefore(moment(),'day') ? 'text-red-400 font-semibold' : 'text-amber-400'}>Due: {moment(tx.due_date).format('DD MMM')}</span>}
                  <span className="ml-auto text-white/20">{expanded === tx.id ? '▲' : '▼'}</span>
                </div>
              </button>
              {expanded === tx.id && (
                <div className="border-t border-white/[0.06] px-3 pb-3 pt-2 space-y-1.5 bg-white/[0.02]">
                  {[['Service Amount', tx.service_amount, 'text-white'], ['Total Received', tx.received, 'text-emerald-400'], ['Partial Paid', tx.partial_amount, 'text-blue-400'], ['Pending Due', tx.pending_amount, 'text-red-400'], ['Govt Fee', tx.deducted, 'text-yellow-400']].filter(([, v]) => v && Number(v) > 0).map(([l, v, c]) => (
                    <div key={l} className="flex items-center justify-between text-xs">
                      <span className="text-white/40">{l}</span>
                      <span className={`font-mono font-semibold ${c}`}>{Number(v || 0).toFixed(2)} AED</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── ATTENDANCE REPORT ───────────────────────────────────────────
function AttendanceReport({ user, attendanceStatus, checkinTime, onAttendance, checkingIn }) {
  const [confirmCheckout, setConfirmCheckout] = useState(false);
  const [period, setPeriod] = useState(moment().format('YYYY-MM'));

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['staff-logs', user?.email, period],
    queryFn: () => base44.entities.StaffLog.filter({ staff_email: user?.email }, '-timestamp', 200),
    enabled: !!user?.email,
  });

  const periodLogs = useMemo(() => {
    const start = moment(period, 'YYYY-MM').startOf('month').format('YYYY-MM-DD');
    const end = moment(period, 'YYYY-MM').endOf('month').format('YYYY-MM-DD');
    return logs.filter(l => l.date >= start && l.date <= end);
  }, [logs, period]);

  const byDate = useMemo(() => {
    const map = {};
    periodLogs.forEach(l => { if (!map[l.date]) map[l.date] = []; map[l.date].push(l); });
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [periodLogs]);

  const workDays = byDate.filter(([, dl]) => dl.some(l => l.event === 'login')).length;
  const isCheckedIn = attendanceStatus === 'in';

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-cyan-500/10 to-blue-500/5 p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs text-white/40 uppercase tracking-widest">Today's Status</p>
            <p className={`text-lg font-bold mt-0.5 ${isCheckedIn ? 'text-emerald-400' : 'text-white/40'}`}>
              {isCheckedIn ? '● Online' : '○ Not checked in'}
            </p>
            {isCheckedIn && checkinTime && <p className="text-[10px] text-white/30 font-mono mt-0.5">Since {moment(checkinTime).format('HH:mm')}</p>}
          </div>
          <div className="flex gap-2">
            {!isCheckedIn && (
              <button onClick={onAttendance} disabled={checkingIn} className="sp-pill-btn sp-pill-primary gap-1.5">
                {checkingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />} Check In
              </button>
            )}
            {isCheckedIn && (
              <button onClick={() => setConfirmCheckout(true)} disabled={checkingIn} className="sp-pill-btn gap-1.5 bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20">
                {checkingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />} Check Out
              </button>
            )}
          </div>
        </div>
        {confirmCheckout && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/[0.08] p-3 mt-2">
            <p className="text-sm font-semibold text-red-300 mb-2">Confirm Check Out?</p>
            <p className="text-xs text-white/40 mb-3">This will record your leaving time as {moment().format('HH:mm')}.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmCheckout(false)} className="flex-1 rounded-lg border border-white/10 bg-white/5 text-xs text-white/50 py-1.5 hover:text-white transition-colors">Cancel</button>
              <button onClick={() => { setConfirmCheckout(false); onAttendance(); }} className="flex-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold py-1.5 transition-colors">Yes, Check Out</button>
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Attendance History</p>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/30">{workDays} days</span>
          <input type="month" value={period} onChange={e => setPeriod(e.target.value)} className="h-8 rounded-xl border border-white/10 bg-white/5 px-2 text-xs text-white outline-none focus:border-cyan-500/50" />
        </div>
      </div>
      {isLoading ? (
        <div className="py-8 text-center text-white/25"><Loader2 className="w-4 h-4 animate-spin mx-auto" /></div>
      ) : byDate.length === 0 ? (
        <div className="py-8 text-center text-white/25 text-sm">No attendance records</div>
      ) : (
        <div className="space-y-2">
          {byDate.map(([date, dayLogs]) => {
            const login = dayLogs.find(l => l.event === 'login');
            const logout = [...dayLogs].reverse().find(l => l.event === 'logout');
            const isToday = date === moment().format('YYYY-MM-DD');
            return (
              <div key={date} className={`rounded-xl border bg-card p-3 ${isToday ? 'border-cyan-500/30' : 'border-border/40'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-white">{moment(date).format('ddd, DD MMM YYYY')}{isToday && <span className="ml-2 text-[10px] text-cyan-400">Today</span>}</p>
                    <div className="flex items-center gap-3 mt-1">
                      {login && <div className="flex items-center gap-1 text-[10px] text-emerald-400"><LogIn className="w-2.5 h-2.5" /><span>{moment(login.timestamp).format('HH:mm')}</span></div>}
                      {logout && <div className="flex items-center gap-1 text-[10px] text-red-400"><LogOut className="w-2.5 h-2.5" /><span>{moment(logout.timestamp).format('HH:mm')}</span>{logout.logout_type === 'auto' && <span className="text-white/25">(auto)</span>}</div>}
                      {login && logout && (
                        <div className="flex items-center gap-1 text-[10px] text-white/30">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{(() => { const diff = moment(logout.timestamp).diff(moment(login.timestamp), 'minutes'); return `${Math.floor(diff / 60)}h ${diff % 60}m`; })()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {login ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <XCircle className="w-4 h-4 text-red-400/40 shrink-0" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── SERVICES MANAGER ───────────────────────────────────────────
function ServicesManager() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [editItem, setEditItem] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newSvc, setNewSvc] = useState({ main_category: '', sub_category: '', service_type: '', received_price: 0, deducted_price: 0 });
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const { data: categories = [] } = useQuery({ queryKey: ['service-categories'], queryFn: () => base44.entities.ServiceCategory.list() });
  const filtered = useMemo(() => categories.filter(c => !search || [c.main_category, c.sub_category, c.service_type].some(f => f?.toLowerCase().includes(search.toLowerCase()))), [categories, search]);

  const handleSaveEdit = async () => {
    if (!editItem) return;
    setSaving(true);
    await base44.entities.ServiceCategory.update(editItem.id, { main_category: editItem.main_category, sub_category: editItem.sub_category, service_type: editItem.service_type, received_price: Number(editItem.received_price || 0), deducted_price: Number(editItem.deducted_price || 0) });
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    setSaving(false);
    setEditItem(null);
  };

  const handleAdd = async () => {
    if (!newSvc.main_category || !newSvc.sub_category || !newSvc.service_type) return;
    setSaving(true);
    await base44.entities.ServiceCategory.create({ ...newSvc, received_price: Number(newSvc.received_price || 0), deducted_price: Number(newSvc.deducted_price || 0) });
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    setNewSvc({ main_category: '', sub_category: '', service_type: '', received_price: 0, deducted_price: 0 });
    setShowAdd(false);
    setSaving(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
          <Input placeholder="Search services..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 text-xs h-9" />
        </div>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="gap-1 h-9 text-xs bg-emerald-600 hover:bg-emerald-500 text-white border-0"><Plus className="w-3.5 h-3.5" /> Add</Button>
      </div>
      {showAdd && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input value={newSvc.main_category} onChange={e => setNewSvc(p => ({ ...p, main_category: e.target.value }))} placeholder="Main category" className="text-xs h-8" />
            <Input value={newSvc.sub_category} onChange={e => setNewSvc(p => ({ ...p, sub_category: e.target.value }))} placeholder="Sub category" className="text-xs h-8" />
            <Input value={newSvc.service_type} onChange={e => setNewSvc(p => ({ ...p, service_type: e.target.value }))} placeholder="Service type" className="text-xs h-8 col-span-2" />
            <Input type="number" value={newSvc.received_price} onChange={e => setNewSvc(p => ({ ...p, received_price: e.target.value }))} placeholder="Price (AED)" className="text-xs h-8 font-mono" />
            <Input type="number" value={newSvc.deducted_price} onChange={e => setNewSvc(p => ({ ...p, deducted_price: e.target.value }))} placeholder="Govt fee (AED)" className="text-xs h-8 font-mono" />
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-500 text-white border-0" onClick={handleAdd} disabled={saving}>{saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save</Button>
          </div>
        </div>
      )}
      {deleteConfirm && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/[0.08] p-3">
          <p className="text-sm font-semibold text-red-300 mb-1">Delete this service?</p>
          <div className="flex gap-2 mt-2">
            <button onClick={() => setDeleteConfirm(null)} className="flex-1 rounded-lg border border-white/10 bg-white/5 text-xs text-white/50 py-1.5 hover:text-white">Cancel</button>
            <button onClick={async () => { await base44.entities.ServiceCategory.delete(deleteConfirm); queryClient.invalidateQueries({ queryKey: ['service-categories'] }); setDeleteConfirm(null); }} className="flex-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold py-1.5">Delete</button>
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        {filtered.map(svc => (
          <div key={svc.id} className="rounded-xl border border-border/40 bg-card p-3">
            {editItem?.id === svc.id ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input value={editItem.main_category} onChange={e => setEditItem(p => ({ ...p, main_category: e.target.value }))} placeholder="Main" className="text-xs h-8" />
                  <Input value={editItem.sub_category} onChange={e => setEditItem(p => ({ ...p, sub_category: e.target.value }))} placeholder="Sub" className="text-xs h-8" />
                  <Input value={editItem.service_type} onChange={e => setEditItem(p => ({ ...p, service_type: e.target.value }))} placeholder="Type" className="text-xs h-8 col-span-2" />
                  <Input type="number" value={editItem.received_price} onChange={e => setEditItem(p => ({ ...p, received_price: e.target.value }))} placeholder="Price" className="text-xs h-8 font-mono" />
                  <Input type="number" value={editItem.deducted_price} onChange={e => setEditItem(p => ({ ...p, deducted_price: e.target.value }))} placeholder="Govt fee" className="text-xs h-8 font-mono" />
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditItem(null)}>Cancel</Button>
                  <Button size="sm" className="h-7 text-xs bg-cyan-600 hover:bg-cyan-500 text-white border-0" onClick={handleSaveEdit} disabled={saving}>{saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wide">{svc.main_category}</span>
                    <span className="text-white/20">›</span>
                    <span className="text-[10px] text-white/60">{svc.sub_category}</span>
                    <span className="text-white/20">›</span>
                    <span className="text-xs font-semibold text-white">{svc.service_type}</span>
                  </div>
                  <div className="flex gap-3 mt-0.5 text-[10px] text-white/35 font-mono">
                    <span className="text-emerald-400">AED {Number(svc.received_price||0).toFixed(2)}</span>
                    {svc.deducted_price > 0 && <span className="text-red-400">Govt: {Number(svc.deducted_price||0).toFixed(2)}</span>}
                  </div>
                </div>
                <button onClick={() => setEditItem({ ...svc })} className="w-7 h-7 rounded-lg flex items-center justify-center bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-400 transition-colors"><Pencil className="w-3 h-3" /></button>
                <button onClick={() => setDeleteConfirm(svc.id)} className="w-7 h-7 rounded-lg flex items-center justify-center bg-red-500/10 hover:bg-red-500/25 text-red-400 transition-colors"><Trash2 className="w-3 h-3" /></button>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && <div className="py-10 text-center text-white/25 text-sm">No services found</div>}
      </div>
    </div>
  );
}

// ── MY SALARY ─────────────────────────────────────────────────
function MySalary({ transactions, user }) {
  const [period, setPeriod] = useState(moment().format('YYYY-MM'));
  const periodStart = moment(period, 'YYYY-MM').startOf('month').format('YYYY-MM-DD');
  const periodEnd   = moment(period, 'YYYY-MM').endOf('month').format('YYYY-MM-DD');

  const DEFAULT_TIERS = [{ threshold: 5000, commission: 300 }, { threshold: 10000, commission: 600 }, { threshold: 15000, commission: 900 }];

  const { data: salaryRecords = [] } = useQuery({
    queryKey: ['staff-salary', user?.email],
    queryFn: () => base44.entities.StaffSalary.filter({ staff_email: user?.email }),
    enabled: !!user?.email,
  });
  const record = salaryRecords[0] || null;
  const baseSalary = Number(record?.base_salary || 0);
  const tiers = record?.commission_tiers?.length ? record.commission_tiers : DEFAULT_TIERS;
  const allDeductions = record?.deductions || [];
  const deductions = useMemo(() => allDeductions.filter(d => !d.date || (d.date >= periodStart && d.date <= periodEnd)), [allDeductions, periodStart, periodEnd]);
  const periodProfit = useMemo(() => transactions.filter(tx => { const d = (tx.date||'').slice(0,10); return d >= periodStart && d <= periodEnd && !tx.is_muted; }).reduce((s, tx) => s + Number(tx.profit||0), 0), [transactions, periodStart, periodEnd]);

  const sorted = [...tiers].sort((a, b) => a.threshold - b.threshold);
  const reached = sorted.filter(t => periodProfit >= t.threshold);
  const earnedCommission = reached.length > 0 ? reached[reached.length - 1].commission : 0;
  const totalDeductions = deductions.reduce((s, d) => s + Number(d.amount||0), 0);
  const netPayable = baseSalary + earnedCommission - totalDeductions;
  const nextTier = sorted.find(t => periodProfit < t.threshold) || null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Salary Breakdown</p>
        <input type="month" value={period} onChange={e => setPeriod(e.target.value)} className="h-8 rounded-xl border border-white/10 bg-white/5 px-2 text-xs text-white outline-none focus:border-cyan-500/50" />
      </div>
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-cyan-500/10 to-blue-500/5 p-4 space-y-2">
        {[['Base Salary', baseSalary, 'text-cyan-300', '+'], ['Commission', earnedCommission, 'text-emerald-400', '+'], ['Deductions', totalDeductions, 'text-red-400', '−']].map(([l, v, c, pfx]) => (
          <div key={l} className="flex items-center justify-between text-sm">
            <span className="text-white/50">{l}</span>
            <span className={`font-mono font-semibold ${c}`}>{pfx} {money(v)} AED</span>
          </div>
        ))}
        <div className="h-px bg-white/10 my-1" />
        <div className="flex items-center justify-between">
          <span className="text-sm font-black text-white">Net Payable</span>
          <span className={`text-2xl font-black font-mono ${netPayable >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{money(netPayable)} <span className="text-xs font-normal text-white/40">AED</span></span>
        </div>
      </div>
      <div className="rounded-xl border border-border/40 bg-card p-4 space-y-2">
        <div className="flex items-center gap-1.5 mb-2"><TrendingUp className="w-3.5 h-3.5 text-emerald-400" /><span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Commission Progress</span></div>
        <div className="flex items-center justify-between mb-1 text-xs"><span className="text-white/50">Period Profit</span><span className="font-mono font-bold text-emerald-400">{money(periodProfit)} AED</span></div>
        {nextTier ? (
          <>
            <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(100, (periodProfit/nextTier.threshold)*100)}%` }} />
            </div>
            <p className="text-[10px] text-white/30">{money(periodProfit)} / {money(nextTier.threshold)} AED → next +{money(nextTier.commission)} AED</p>
          </>
        ) : <p className="text-[10px] text-emerald-400 font-semibold">🎯 All commission tiers reached!</p>}
        <div className="space-y-1 mt-2">
          {tiers.map((tier, i) => {
            const ok = periodProfit >= tier.threshold;
            return (
              <div key={i} className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${ok ? 'border-emerald-500/30 bg-emerald-500/[0.07]' : 'border-white/[0.05] bg-white/[0.02]'}`}>
                <div className="flex items-center gap-2">
                  {ok ? <BadgeCheck className="w-3 h-3 text-emerald-400 shrink-0" /> : <div className="w-3 h-3 rounded-full border border-white/20 shrink-0" />}
                  <span className={`text-xs ${ok ? 'text-emerald-300 font-semibold' : 'text-white/40'}`}>Profit ≥ {money(tier.threshold)} AED</span>
                </div>
                <span className={`text-xs font-mono font-bold ${ok ? 'text-emerald-400' : 'text-white/30'}`}>+{money(tier.commission)} AED</span>
              </div>
            );
          })}
        </div>
      </div>
      {deductions.length > 0 && (
        <div className="rounded-xl border border-border/40 bg-card p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 mb-2"><BadgeMinus className="w-3.5 h-3.5 text-red-400" /><span className="text-[10px] font-black uppercase tracking-widest text-red-400">Deductions ({deductions.length})</span></div>
          {deductions.map(d => (
            <div key={d.id} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-red-500/10 bg-red-500/[0.04]">
              <div className="flex-1 min-w-0"><p className="text-xs text-red-300 font-semibold truncate">{d.description}</p>{d.date && <p className="text-[10px] text-white/25">{moment(d.date).format('DD MMM YYYY')}</p>}</div>
              <span className="text-xs font-mono font-bold text-red-400 shrink-0">−{money(d.amount)} AED</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── MY DOCUMENTS ───────────────────────────────────────────────
function MyDocuments() {
  return (
    <div className="rounded-xl border border-border/40 bg-card p-2">
      <InvoiceHistory />
    </div>
  );
}

// ── HUB CARD ──────────────────────────────────────────────────
function HubCard({ card, onClick }) {
  const Icon = card.icon;
  return (
    <button onClick={onClick} className={`relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${card.color} p-4 text-left transition-all duration-200 ${card.glow} hover:shadow-lg hover:border-white/20 hover:-translate-y-0.5 w-full`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white">{card.label}</p>
          <p className="text-[10px] text-white/45 mt-0.5 truncate">{card.desc}</p>
        </div>
        <ChevronRight className="w-4 h-4 text-white/25 shrink-0" />
      </div>
    </button>
  );
}

// ── MAIN EXPORT ───────────────────────────────────────────────
export default function StaffHubTab({ transactions, user, attendanceStatus, checkinTime, onAttendance, checkingIn }) {
  const [activeSection, setActiveSection] = useState(null);

  if (activeSection) {
    const card = HUB_CARDS.find(c => c.id === activeSection);
    return (
      <div className="p-4 space-y-3">
        <button onClick={() => setActiveSection(null)} className="flex items-center gap-2 text-xs text-white/50 hover:text-white transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Hub
        </button>
        <div className="flex items-center gap-2 mb-1">
          {card && <card.icon className="w-4 h-4 text-white/60" />}
          <h2 className="text-sm font-bold text-white">{card?.label}</h2>
        </div>

        {activeSection === 'customers' && <MyCustomers transactions={transactions} />}
        {activeSection === 'invoices' && (
          <Tabs defaultValue="invoice" className="space-y-3">
            <TabsList className="bg-secondary border border-border/50 h-9">
              <TabsTrigger value="invoice" className="text-xs gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white"><FileText className="w-3 h-3" /> Invoice</TabsTrigger>
              <TabsTrigger value="quotation" className="text-xs gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white"><ClipboardList className="w-3 h-3" /> Quotation</TabsTrigger>
              <TabsTrigger value="history" className="text-xs gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white"><History className="w-3 h-3" /> History</TabsTrigger>
            </TabsList>
            <TabsContent value="invoice"><DocForm type="invoice" /></TabsContent>
            <TabsContent value="quotation"><DocForm type="quotation" /></TabsContent>
            <TabsContent value="history"><InvoiceHistory /></TabsContent>
          </Tabs>
        )}
        {activeSection === 'pending' && <PendingDues transactions={transactions} />}
        {activeSection === 'txn_pending' && <TransactionPendingBreakdown transactions={transactions} />}
        {activeSection === 'services' && <ServicesManager />}
        {activeSection === 'salary' && <MySalary transactions={transactions} user={user} />}
        {activeSection === 'documents' && <MyDocuments />}
        {activeSection === 'attendance' && (
          <AttendanceReport
            user={user}
            attendanceStatus={attendanceStatus}
            checkinTime={checkinTime}
            onAttendance={onAttendance}
            checkingIn={checkingIn}
          />
        )}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center"><FolderOpen className="w-4 h-4 text-white/60" /></div>
        <div>
          <h2 className="text-sm font-bold text-white">My Hub</h2>
          <p className="text-[10px] text-white/35">All your tools in one place</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {HUB_CARDS.map(card => <HubCard key={card.id} card={card} onClick={() => setActiveSection(card.id)} />)}
      </div>
    </div>
  );
}