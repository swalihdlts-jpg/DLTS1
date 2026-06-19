import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  CreditCard, User, Banknote, Building2,
  AlertCircle, Plus, X, FileText,
  Loader2, Zap, UserCheck, Hash, PenLine, Trash2,
  Sparkles, ExternalLink
} from 'lucide-react';
import CustomerInfoSection from './CustomerInfoSection';
import { cn } from '@/lib/utils';
import moment from 'moment';
import { useAuth } from '@/lib/AuthContext';
import VendorSection from './VendorSection';
import ServiceQuickAddForm from './ServiceQuickAddForm';

const F = "h-9 bg-[#07101F] border border-[#1E2A3D] text-white placeholder:text-slate-500 text-sm rounded-xl focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 transition-all duration-150";
const ST = "h-9 bg-[#07101F] border border-[#1E2A3D] text-white text-sm rounded-xl focus:border-cyan-500 transition-all data-[placeholder]:text-slate-500";
const LB = "text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block";
const SEC = "space-y-3";

// Section divider component
const SectionDivider = ({ icon: Icon, label, color = 'text-slate-400', iconColor = 'text-slate-400', borderColor = 'border-white/10' }) => (
  <div className="flex items-center gap-3 pt-2 pb-1">
    {Icon && <Icon className={cn('w-3.5 h-3.5 shrink-0', iconColor)} />}
    <span className={cn('text-[10px] font-black uppercase tracking-[0.2em]', color)}>{label}</span>
    <div className={cn('flex-1 h-px', borderColor.includes('border-') ? '' : 'bg-white/10')} style={{ background: 'rgba(255,255,255,0.09)' }} />
  </div>
);

const STATUS_OPTS = ['Paid', 'Pending', 'Partial', 'Advance', 'Cancelled', 'Refunded'];
const PAYMENT_MODES = ['Cash', 'Bank', 'Split'];
const STATUS_LABELS = { Paid: 'Payment completed', Pending: 'Customer has not paid yet', Partial: 'Partial payment received', Advance: 'Advance received', Cancelled: 'Cancelled / reversed', Refunded: 'Refunded / reversed' };
const STATUS_COLORS = { Paid: 'text-emerald-400', Pending: 'text-amber-400', Partial: 'text-blue-400', Advance: 'text-orange-400', Cancelled: 'text-red-400', Refunded: 'text-purple-400' };
const emptyPaymentRow = () => ({ mode: 'Cash', amount: 0, reference_number: '', notes: '' });
const makeAdvanceRef = () => `ADV-${moment().format('YYMMDD')}-${String(Date.now()).slice(-4)}`;

async function fetchNextTxnNumber() {
  try {
    const res = await base44.functions.invoke('getNextTxnNumber', {});
    return res.data?.next_ref || null;
  } catch {
    return null;
  }
}

const emptyForm = {
  customer_name: '', emirates_id: '', mobile: '',
  main_category: '', sub_category: '', service_type: '',
  service_amount: 0, received: 0,
  cash_amount: 0, bank_amount: 0, card_amount: 0, online_amount: 0, cheque_amount: 0, other_amount: 0,
  partial_amount: 0, pending_amount: 0, payment_breakdown: [emptyPaymentRow()],
  received_date: new Date().toISOString().slice(0, 10), due_date: '', reminder_enabled: false,
  deducted: 0, deducted_paid: 0, govt_fee_payment_source: 'Bank',
  vendor_expense: 0, vendor_expense_payment_source: 'Bank', vendors: [],
  medical_fee: 0, medical_fee_payment_source: 'Bank',
  courier_fee: 0, courier_fee_payment_source: 'Cash',
  external_expense: 0, external_expense_payment_source: 'Bank',
  service_expense: 0, service_expense_payment_source: 'Cash',
  expense_notes: '',
  fees_paid_from_bank: false,
  status: 'Paid', tx_status: 'Done', payment_mode: 'Cash',
  advance_amount: 0, refund_reason: '', refund_payment_mode: 'Cash', refund_notes: '',
  staff: '', walk_in_type: 'walkin', notes: '', reference_number: '',
  auto_ref: '',
  is_recurring: false, recurring_period: 'Monthly',
};

function parseVendorRows(rows) {
  if (!rows) return [];
  if (Array.isArray(rows)) return rows;
  try { return JSON.parse(rows); } catch { return []; }
}

export default function TransactionForm({ open, onOpenChange, editData, draftData, onSubmit, onDraftSaved }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isDeduction = editData?.transaction_type === 'GOVT_FEE_DEDUCTION';
  const [form, setForm] = useState(emptyForm);
  const [vendors, setVendors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState(null);
  const [loadingRef, setLoadingRef] = useState(false);
  const [govtFeeConfirm, setGovtFeeConfirm] = useState(false);
  const [payingFee, setPayingFee] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddForm, setQuickAddForm] = useState({ main_category: '', sub_category: '', service_type: '', received_price: 0, deducted_price: 0 });
  const [savingQuickAdd, setSavingQuickAdd] = useState(false);
  const categoryRef = useRef(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['service-categories'],
    queryFn: () => base44.entities.ServiceCategory.list(),
  });

  const { data: allTransactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 200),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;

    if (editData) {
      setForm({
        ...emptyForm,
        ...editData,
        fees_paid_from_bank: editData.deducted_paid > 0 && editData.deducted_paid >= editData.deducted,
      });
      setVendors(parseVendorRows(editData.vendors));
      setCurrentDraftId(null);
    } else if (draftData) {
      setForm({
        ...emptyForm,
        ...draftData,
        fees_paid_from_bank: draftData.fees_paid_from_bank || false,
      });
      setVendors(parseVendorRows(draftData.vendors));
      setCurrentDraftId(draftData.id);
    } else {
      setForm({ ...emptyForm, staff: user?.full_name || '', auto_ref: '' });
      setVendors([]);
      setCurrentDraftId(null);
      setLoadingRef(true);
      const tryFetch = async (attempts = 3) => {
        for (let i = 0; i < attempts; i++) {
          const ref = await fetchNextTxnNumber();
          if (ref) { setForm(f => ({ ...f, auto_ref: ref })); return; }
        }
        setForm(f => ({ ...f, auto_ref: '' }));
      };
      tryFetch().finally(() => setLoadingRef(false));
    }
  }, [editData, draftData, open, user?.full_name]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const mainCategories = [...new Set(categories.map(c => c.main_category))];
  const subCategories = [...new Set(categories.filter(c => c.main_category === form.main_category).map(c => c.sub_category))];
  const serviceTypes = categories.filter(c => c.main_category === form.main_category && c.sub_category === form.sub_category);

  const handleServiceType = (val) => {
    const svc = serviceTypes.find(s => s.service_type === val);
    const serviceAmount = svc?.received_price ?? form.service_amount ?? form.received;
    setForm(f => ({
      ...f,
      service_type: val,
      service_amount: serviceAmount,
      received: serviceAmount,
      deducted: svc?.deducted_price || 0,
      govt_fee_payment_source: 'Bank', // always bank
    }));
  };

  const selectedService = serviceTypes.find(s => s.service_type === form.service_type);
  const selectedMainLogo = categories.find(c => c.main_category === form.main_category && c.main_category_logo_url)?.main_category_logo_url;
  const selectedSubLogo = categories.find(c => c.main_category === form.main_category && c.sub_category === form.sub_category && c.sub_category_logo_url)?.sub_category_logo_url;

  const isPaid = form.status === 'Paid';
  const isPending = form.status === 'Pending';
  const isPartial = form.status === 'Partial';
  const isAdvance = form.status === 'Advance';
  const isReversal = ['Cancelled', 'Refunded'].includes(form.status);
  const serviceAmount = parseFloat(form.service_amount || form.received) || 0;
  const partialRows = Array.isArray(form.payment_breakdown) && form.payment_breakdown.length ? form.payment_breakdown : [emptyPaymentRow()];
  const partialPaid = partialRows.reduce((s, row) => s + (parseFloat(row.amount) || 0), 0);
  const availableAdvances = allTransactions.filter(tx => tx.status === 'Advance' && Number(tx.advance_remaining_amount || tx.advance_amount || 0) > 0);
  const selectedAdvance = !isAdvance && form.reference_number
    ? availableAdvances.find(tx => tx.reference_number === form.reference_number || tx.auto_ref === form.reference_number)
    : null;
  const selectedAdvanceAmount = Number(selectedAdvance?.advance_remaining_amount || selectedAdvance?.advance_amount || 0);
  const advanceUsedAmount = selectedAdvance ? Math.min(selectedAdvanceAmount, serviceAmount) : 0;
  const customerReceived = isPaid ? (parseFloat(form.received) || 0) : isPartial ? partialPaid : isAdvance ? (parseFloat(form.advance_amount) || 0) : 0;
  const partialPending = isPartial ? Math.max(0, serviceAmount - partialPaid) : 0;
  const pendingDue = isPending ? serviceAmount : partialPending;
  const vendorRowsTotal = vendors.reduce((sum, v) => sum + (parseFloat(v.cost) || 0), 0);
  const vendorPending = vendors.some(v => v.status === 'Pending');
  const vendorPrimary = vendors[0] || null;
  const effectiveDeducted = isAdvance ? 0 : (parseFloat(form.deducted) || 0);
  const effectiveVendorTotal = isAdvance ? 0 : vendorRowsTotal;
  const expenseTotal = effectiveDeducted + effectiveVendorTotal;
  const profitBase = isReversal || isAdvance ? 0 : serviceAmount;
  const profit = form.is_muted ? 0 : profitBase - expenseTotal;
  const canSubmit = !!form.customer_name && !!form.emirates_id && !submitting;
  // emirates_id field doubles as SEQ# when it starts with SEQ-

  const updatePaymentRow = (index, key, value) => {
    setForm(f => ({
      ...f,
      payment_breakdown: partialRows.map((row, i) => i === index ? { ...row, [key]: value } : row)
    }));
  };

  const addPaymentRow = () => setForm(f => ({ ...f, payment_breakdown: [...partialRows, emptyPaymentRow()] }));
  const removePaymentRow = (index) => setForm(f => ({ ...f, payment_breakdown: partialRows.filter((_, i) => i !== index) }));

  const handlePayGovtFee = async (paymentDate) => {
    if (!editData?.id) return;
    setPayingFee(true);
    const payDateISO = paymentDate ? new Date(paymentDate + 'T00:00:00').toISOString() : new Date().toISOString();
    const res = await base44.functions.invoke('payGovtFee', { transaction_id: editData.id, payment_date: payDateISO });
    setPayingFee(false);
    setGovtFeeConfirm(false);
    if (res.data?.success) {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      setForm(f => ({ ...f, govt_fee_status: 'Paid' }));
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    const serviceDisplay = [form.sub_category, form.service_type].filter(Boolean).join(' - ');
    const advanceRef = isAdvance ? (form.reference_number || makeAdvanceRef()) : form.reference_number;
    const modeTotals = PAYMENT_MODES.reduce((acc, mode) => {
      const key = `${mode.toLowerCase()}_amount`;
      acc[key] = isPartial
        ? partialRows.filter(row => row.mode === mode).reduce((s, row) => s + (parseFloat(row.amount) || 0), 0)
        : form.payment_mode === mode ? Math.max(0, customerReceived - advanceUsedAmount) : 0;
      return acc;
    }, {});

    await onSubmit({
      ...form,
      ...modeTotals,
      staff: form.staff || user?.full_name || editData?.staff || '',
      reference_number: advanceRef,
      linked_txn_id: selectedAdvance?.id || form.linked_txn_id || '',
      linked_txn_ref: selectedAdvance?.reference_number || selectedAdvance?.auto_ref || form.linked_txn_ref || '',
      advance_used_amount: advanceUsedAmount,
      service_amount: serviceAmount,
      received: isPaid ? customerReceived : isPending ? serviceAmount : (isAdvance ? form.advance_amount : serviceAmount),
      deducted_paid: form.govt_fee_status === 'Paid' ? (parseFloat(form.deducted) || 0) : 0,
      service_display: serviceDisplay,
      profit,
      vendors,
      vendor_id: vendorPrimary?.vendor_id || vendorPrimary?.id || form.vendor_id || '',
      vendor_name: vendorPrimary?.name || form.vendor_name || '',
      vendor_expense: vendorRowsTotal,
      vendor_payment_status: vendorRowsTotal > 0 ? (vendorPending ? 'Unpaid' : 'Paid') : 'Unpaid',
      vendor_expense_payment_source: vendorPrimary?.payment_mode || form.vendor_expense_payment_source || 'Bank',
      partial_amount: isPartial ? partialPaid : 0,
      pending_amount: isPending ? serviceAmount : partialPending,
      date: editData?.date || new Date().toISOString(),
      received_date: moment(form.received_date).isValid() ? moment(form.received_date).startOf('day').toISOString() : new Date().toISOString(),
      govt_fee_status: form.deducted > 0 ? (form.govt_fee_status === 'Paid' ? 'Paid' : 'Pending') : 'None',
      medical_fee: 0,
      courier_fee: 0,
      external_expense: 0,
      service_expense: 0,
      advance_remaining_amount: isAdvance ? (parseFloat(form.advance_amount) || 0) : 0,
    }, currentDraftId);
    setSubmitting(false);
  };

  const saveDraftRecord = async () => {
    if (!form.customer_name && !form.emirates_id) return false;
    const serviceDisplay = [form.sub_category, form.service_type].filter(Boolean).join(' - ');
    const draftPayload = {
      ...form,
      service_display: serviceDisplay,
      received: serviceAmount,
      service_amount: serviceAmount,
      vendors,
      vendor_id: vendorPrimary?.vendor_id || vendorPrimary?.id || form.vendor_id || '',
      vendor_name: vendorPrimary?.name || form.vendor_name || '',
      vendor_expense: vendorRowsTotal,
      vendor_payment_status: vendorRowsTotal > 0 ? (vendorPending ? 'Unpaid' : 'Paid') : 'Unpaid',
      vendor_expense_payment_source: vendorPrimary?.payment_mode || form.vendor_expense_payment_source || 'Bank',
      created_by_email: user?.email,
      created_by_name: user?.full_name,
    };
    if (currentDraftId) {
      await base44.entities.TransactionDraft.update(currentDraftId, draftPayload);
    } else {
      const created = await base44.entities.TransactionDraft.create(draftPayload);
      setCurrentDraftId(created.id);
    }
    if (onDraftSaved) onDraftSaved();
    return true;
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    const saved = await saveDraftRecord();
    setSavingDraft(false);
    if (saved) onOpenChange(false);
  };

  const handleQuickAddService = async () => {
    if (!quickAddForm.main_category || !quickAddForm.sub_category || !quickAddForm.service_type) return;
    setSavingQuickAdd(true);
    await base44.entities.ServiceCategory.create(quickAddForm);
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    // Auto-select the newly created service
    setForm(f => ({
      ...f,
      main_category: quickAddForm.main_category,
      sub_category: quickAddForm.sub_category,
      service_type: quickAddForm.service_type,
      service_amount: quickAddForm.received_price || 0,
      received: quickAddForm.received_price || 0,
      deducted: quickAddForm.deducted_price || 0,
    }));
    setQuickAddForm({ main_category: '', sub_category: '', service_type: '', received_price: 0, deducted_price: 0 });
    setShowQuickAdd(false);
    setSavingQuickAdd(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="!fixed !left-1/2 !top-1/2 !-translate-x-1/2 !-translate-y-1/2 flex flex-col !w-[90vw] !max-w-[1000px] max-h-[90vh] overflow-hidden bg-[#0F172A]/95 border border-white/10 shadow-[0_30px_100px_rgba(0,0,0,0.82)] backdrop-blur-2xl p-0 gap-0 !rounded-2xl"
          style={{ scrollbarWidth: 'thin' }}
        >
          <DialogTitle className="sr-only">{editData ? 'Edit Transaction' : 'New Transaction'}</DialogTitle>

          <div className="shrink-0 flex items-start justify-between px-6 py-4 bg-[#0F172A]/70 backdrop-blur-xl border-b border-white/10">
            <div>
              <h2 className="text-lg font-extrabold text-white tracking-tight">
                {isDeduction ? `Govt Fee Deduction — ${editData?.auto_ref}` : editData ? 'Edit Transaction' : currentDraftId ? 'Continue Draft' : 'New Transaction'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isDeduction ? 'Bank deduction — read only, no revenue or profit' : editData ? 'Update existing record' : currentDraftId ? 'Resuming from saved draft — same reference number' : 'Fill in customer, service & payment details'}
                {form.auto_ref && !editData && <span className="ml-2 font-mono font-bold text-cyan-400">· {form.auto_ref}</span>}
              </p>
              {loadingRef && !form.auto_ref && <div className="mt-1 text-[10px] text-slate-500 animate-pulse">Generating TXN #...</div>}
            </div>

          </div>

          <div className="flex-1 overflow-y-auto px-6 pb-24 pt-5 space-y-4">
            {isDeduction && (
              <>
                <div className="rounded-xl border border-slate-600/40 bg-slate-800/50 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Deduction Details</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-red-500/20 bg-red-500/[0.06] px-4 py-3">
                    <span className="text-sm text-slate-400 font-medium">Bank Deduction</span>
                    <span className="text-2xl font-bold font-mono text-red-400">−{(editData?.bank_deduction_amount || 0).toFixed(2)} <span className="text-sm font-normal">AED</span></span>
                  </div>
                  {editData?.linked_txn_ref && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>Linked to:</span>
                      <span className="font-mono font-bold text-slate-300">{editData.linked_txn_ref}</span>
                    </div>
                  )}
                  <div className="text-xs text-slate-600 italic">{editData?.notes}</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] px-3 py-2.5">
                    <div className="text-[10px] text-slate-600 mb-1 uppercase tracking-wider">Date</div>
                    <div className="text-sm text-slate-300 font-mono">{moment(editData?.date).format('DD MMM YYYY HH:mm')}</div>
                  </div>
                  <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] px-3 py-2.5">
                    <div className="text-[10px] text-slate-600 mb-1 uppercase tracking-wider">Payment Mode</div>
                    <div className="text-sm text-slate-300">Bank Transfer</div>
                  </div>
                </div>

                <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] px-3 py-2.5">
                  <div className="text-[10px] text-slate-600 mb-1 uppercase tracking-wider">Service</div>
                  <div className="text-sm text-slate-400 italic">{editData?.service_display}</div>
                </div>

                <div className="flex justify-end pt-2 border-t border-[#1E2D42]">
                  <Button variant="ghost" onClick={() => onOpenChange(false)} className="gap-1.5 text-slate-400 hover:text-white hover:bg-white/[0.06] border border-[#2D3748]">
                    <X className="w-4 h-4" /> Close
                  </Button>
                </div>
              </>
            )}

            {!isDeduction && (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_0.8fr] gap-6 items-start">
                  <div className="space-y-6">

                    {/* ── SECTION 1: CUSTOMER INFORMATION ── */}
                    <div className="space-y-3">
                      <SectionDivider icon={User} label="Customer Information" iconColor="text-blue-400" color="text-blue-300" />
                      <CustomerInfoSection
                        form={form}
                        setForm={setForm}
                        allTransactions={allTransactions}
                        editData={editData}
                        categoryRef={categoryRef}
                      />
                    </div>

                    {/* ── SECTION 2: SERVICE DETAILS ── */}
                    <div className={cn("space-y-3", selectedAdvance && "opacity-50 pointer-events-none select-none")}>
                      <SectionDivider icon={Zap} label="Service Details" iconColor="text-violet-400" color="text-violet-300" />
                      {selectedAdvance && (
                        <div className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.07] px-3 py-2.5">
                          <AlertCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="text-[11px] text-cyan-300 font-semibold">Advance payment applied. Service details and expenses are locked.</span>
                        </div>
                      )}
                      <div className="flex justify-end">
                        <button type="button" onClick={() => { setShowQuickAdd(v => !v); setQuickAddForm(q => ({ ...q, main_category: form.main_category || '', sub_category: form.sub_category || '' })); }}
                          className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border border-violet-500/40 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20 transition-all">
                          <Plus className="w-3 h-3" /> Quick Add
                        </button>
                      </div>
                      {showQuickAdd && (
                        <ServiceQuickAddForm
                          initialCategory={form.main_category}
                          initialSubCategory={form.sub_category}
                          onClose={() => setShowQuickAdd(false)}
                          onSaved={(saved) => {
                            setForm(f => ({
                              ...f,
                              main_category: saved.main_category,
                              sub_category: saved.sub_category,
                              service_type: saved.service_type,
                              service_amount: saved.received_price || 0,
                              received: saved.received_price || 0,
                              deducted: saved.deducted_price || 0,
                            }));
                            setShowQuickAdd(false);
                          }}
                        />
                      )}
                      {(selectedMainLogo || selectedSubLogo) && (
                        <div className="flex gap-3 rounded-xl border border-violet-500/20 bg-violet-500/[0.05] p-3">
                          {selectedMainLogo && <img src={selectedMainLogo} alt="Main category logo" className="h-12 w-12 rounded-xl border border-white/10 object-contain bg-black/20" />}
                          {selectedSubLogo && <img src={selectedSubLogo} alt="Sub category logo" className="h-12 w-12 rounded-xl border border-white/10 object-contain bg-black/20" />}
                          <div><p className="text-xs font-bold text-violet-200">Selected Service Logos</p><p className="text-[10px] text-slate-500">Shown from the Services List setup</p></div>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={cn(LB, "text-violet-300")}>Category</label>
                          <Select value={form.main_category} onValueChange={v => { set('main_category', v); set('sub_category', ''); set('service_type', ''); }}>
                            <SelectTrigger ref={categoryRef} className={cn(ST, "border-violet-500/20")}><SelectValue placeholder="Select category" /></SelectTrigger>
                            <SelectContent className="bg-[#1E293B] border-[#2D3748]">{mainCategories.map(c => <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className={cn(LB, "text-violet-300")}>Sub Category</label>
                          <Select value={form.sub_category} onValueChange={v => { set('sub_category', v); set('service_type', ''); }} disabled={!form.main_category}>
                            <SelectTrigger className={cn(ST, "border-violet-500/20", !form.main_category && "opacity-50")}><SelectValue placeholder="Select sub" /></SelectTrigger>
                            <SelectContent className="bg-[#1E293B] border-[#2D3748]">{subCategories.map(c => <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className={cn(LB, "text-violet-300")}>Service Type</label>
                          <div className="flex gap-2">
                            <Select value={form.service_type} onValueChange={handleServiceType} disabled={!form.sub_category}>
                              <SelectTrigger className={cn(ST, "border-violet-500/20", !form.sub_category && "opacity-50")}><SelectValue placeholder="Select type" /></SelectTrigger>
                              <SelectContent className="bg-[#1E293B] border-[#2D3748]">{serviceTypes.map(c => <SelectItem key={c.id} value={c.service_type} className="text-white">{c.service_type}</SelectItem>)}</SelectContent>
                            </Select>
                            {selectedService?.service_link && (
                              <a href={selectedService.service_link} target="_blank" rel="noopener noreferrer"
                                onClick={() => { if (!editData && (form.customer_name || form.emirates_id)) saveDraftRecord(); }}
                                className="shrink-0 flex items-center gap-1 px-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-all text-[10px] font-bold whitespace-nowrap">
                                <ExternalLink className="w-3 h-3" /> Start Service
                              </a>
                            )}
                          </div>
                        </div>
                        <div>
                          <label className={LB}>Staff</label>
                          {user?.role === 'admin' ? (
                            <StaffSelector value={form.staff} onChange={v => set('staff', v)} />
                          ) : (
                            <div className="h-9 px-3 flex items-center rounded-xl border border-[#1E2A3D] bg-[#07101F] text-sm text-slate-300 font-medium">{user?.full_name || '—'}</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ── SECTION 3: PAYMENT ── */}
                    <div className="space-y-3">
                      <SectionDivider icon={Banknote} label="Payment" iconColor="text-emerald-400" color="text-emerald-300" />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={LB}>Transaction Total (AED)</label>
                          <Input type="number" min="0" value={form.service_amount || form.received}
                            onChange={e => { const v = parseFloat(e.target.value) || 0; setForm(f => ({ ...f, service_amount: v, received: v })); }}
                            className={cn(F, "font-mono")} />
                        </div>
                        <div>
                          <label className={cn(LB, "text-emerald-400")}>Amount Received (AED)</label>
                          <Input
                            type="number" min="0"
                            value={form.received}
                            onChange={e => set('received', parseFloat(e.target.value) || 0)}
                            onBlur={e => {
                              const val = parseFloat(e.target.value) || 0;
                              const svc = parseFloat(form.service_amount || 0);
                              if (val === 0) {
                                setForm(f => ({ ...f, received: val, status: 'Pending' }));
                              } else if (svc > 0 && val < svc) {
                                setForm(f => ({ ...f, received: val, status: 'Partial', partial_amount: val, pending_amount: svc - val, payment_breakdown: [{ mode: f.payment_mode || 'Cash', amount: val, reference_number: '', notes: '' }] }));
                              } else if (val >= svc && svc > 0) {
                                setForm(f => ({ ...f, received: val, status: 'Paid' }));
                              }
                            }}
                            className={cn(F, "font-mono border-emerald-500/40")}
                          />
                          {isPartial && <p className="text-[10px] mt-1 text-blue-400">Partial payment detected. Remaining: {(serviceAmount - (parseFloat(form.received) || 0)).toFixed(2)} AED</p>}
                        </div>
                        <div>
                          <label className={LB}>Payment Status</label>
                          <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v, payment_mode: v === 'Pending' ? f.payment_mode : (f.payment_mode || 'Cash') }))} disabled={isPartial}>
                            <SelectTrigger className={cn(ST, isPartial && "opacity-60 cursor-not-allowed")}><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                              {STATUS_OPTS.map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          {form.status && <p className={cn("text-[10px] mt-1", STATUS_COLORS[form.status])}>{STATUS_LABELS[form.status]}</p>}
                        </div>
                        <div>
                          <label className={LB}>Payment Mode</label>
                          {isPending ? (
                            <div className={cn(ST, "flex items-center px-3 text-slate-500 opacity-60 cursor-not-allowed")}>Inactive</div>
                          ) : (
                            <Select value={form.payment_mode} onValueChange={v => set('payment_mode', v)}>
                              <SelectTrigger className={ST}><SelectValue /></SelectTrigger>
                              <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                                {PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode} className="text-white">{mode}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Transaction Status</label>
                            {form.tx_status === 'Done' && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">Done</span>}
                          </div>
                          <Select value={form.tx_status} onValueChange={v => set('tx_status', v)}>
                            <SelectTrigger className={ST}><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                              <SelectItem value="Done" className="text-white">Done</SelectItem>
                              <SelectItem value="Pending" className="text-white">Pending</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {isAdvance && (
                          <div>
                            <label className={cn(LB, "text-orange-400")}>Due Date</label>
                            <Input
                              type="date"
                              value={form.due_date || ''}
                              onChange={e => set('due_date', e.target.value)}
                              className={cn(F, "border-orange-500/30")} />
                          </div>
                        )}
                        {(isPending || isPartial) && (
                          <div>
                            <label className={cn(LB, "text-amber-400")}>Due Date</label>
                            <Input
                              type="date"
                              value={form.due_date || ''}
                              onChange={e => {
                                const val = e.target.value;
                                const isOverdue = val && moment(val).isBefore(moment(), 'day');
                                setForm(f => ({ ...f, due_date: val, status: isOverdue ? 'Pending' : f.status }));
                              }}
                              className={cn(F, "border-amber-500/30")} />
                            {form.due_date && moment(form.due_date).isBefore(moment(), 'day') && (
                              <p className="text-[10px] mt-1 text-red-400">⚠ Due date has passed — status set to Pending</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Split payment breakdown */}
                      {isPaid && form.payment_mode === 'Split' && (
                        <div className="grid grid-cols-2 gap-3 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.04] p-3">
                          <div>
                            <label className={cn(LB, "text-amber-300")}>Cash Received (AED)</label>
                            <Input type="number" min="0" value={form.cash_amount || ''} onChange={e => { const cash = parseFloat(e.target.value) || 0; const total = parseFloat(form.received || form.service_amount || 0); setForm(f => ({ ...f, cash_amount: cash, bank_amount: Math.max(0, total - cash) })); }} className={cn(F, "font-mono border-amber-500/30")} placeholder="0.00" />
                          </div>
                          <div>
                            <label className={cn(LB, "text-teal-300")}>Bank Received (AED)</label>
                            <Input type="number" min="0" value={form.bank_amount || ''} onChange={e => { const bank = parseFloat(e.target.value) || 0; const total = parseFloat(form.received || form.service_amount || 0); setForm(f => ({ ...f, bank_amount: bank, cash_amount: Math.max(0, total - bank) })); }} className={cn(F, "font-mono border-teal-500/30")} placeholder="0.00" />
                          </div>
                          {((form.cash_amount || 0) + (form.bank_amount || 0)).toFixed(2) !== parseFloat(form.received || 0).toFixed(2) && (
                            <div className="col-span-2 text-[10px] text-amber-400">⚠ Cash + Bank = {((form.cash_amount || 0) + (form.bank_amount || 0)).toFixed(2)} AED (should equal {parseFloat(form.received || 0).toFixed(2)} AED)</div>
                          )}
                        </div>
                      )}

                      {isPending && (
                        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-3 space-y-2">
                          <div className="flex items-start gap-2 text-xs text-amber-300"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />Pending means customer has not paid. No customer collection or payment mode will be posted.</div>
                          <div className="flex justify-between rounded-md bg-[#0A1628] border border-amber-500/20 px-3 py-2">
                            <span className="text-xs font-semibold text-amber-300">Customer Due</span>
                            <span className="font-mono font-bold text-amber-300">{pendingDue.toFixed(2)} AED</span>
                          </div>
                        </div>
                      )}

                      {isPartial && (
                        <div className="rounded-xl border border-blue-500/30 bg-blue-500/[0.05] p-3 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Multi-Payment Breakdown</p>
                            <Button type="button" size="sm" variant="outline" onClick={addPaymentRow} className="h-7 text-[11px] border-blue-500/30 text-blue-300">+ Row</Button>
                          </div>
                          {partialRows.map((row, index) => (
                            <div key={index} className="grid grid-cols-12 gap-2 items-end">
                              <div className="col-span-3">
                                <label className={LB}>Mode</label>
                                <Select value={row.mode} onValueChange={v => updatePaymentRow(index, 'mode', v)}><SelectTrigger className={ST}><SelectValue /></SelectTrigger><SelectContent className="bg-[#1E293B] border-[#2D3748]">{PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode} className="text-white">{mode}</SelectItem>)}</SelectContent></Select>
                              </div>
                              <div className="col-span-3"><label className={LB}>Amount</label><Input type="number" min="0" value={row.amount} onChange={e => updatePaymentRow(index, 'amount', parseFloat(e.target.value) || 0)} className={cn(F, "font-mono")} /></div>
                              <div className="col-span-3"><label className={LB}>Reference</label><Input value={row.reference_number || ''} onChange={e => updatePaymentRow(index, 'reference_number', e.target.value)} className={F} /></div>
                              <div className="col-span-2"><label className={LB}>Notes</label><Input value={row.notes || ''} onChange={e => updatePaymentRow(index, 'notes', e.target.value)} className={F} /></div>
                              <div className="col-span-1"><Button type="button" variant="ghost" size="icon" onClick={() => removePaymentRow(index)} disabled={partialRows.length === 1} className="h-9 w-9 text-red-400"><Trash2 className="w-3.5 h-3.5" /></Button></div>
                            </div>
                          ))}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div><label className={cn(LB, "text-emerald-400")}>Paid</label><div className={cn(F, "flex items-center px-3 font-mono text-emerald-400")}>{partialPaid.toFixed(2)} AED</div></div>
                            <div><label className={cn(LB, "text-amber-400")}>Remaining</label><div className={cn(F, "flex items-center px-3 font-mono text-amber-400")}>{partialPending.toFixed(2)} AED</div></div>
                          </div>
                        </div>
                      )}

                      {isAdvance && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-orange-500/25 bg-orange-500/[0.05] p-3">
                          <div><label className={cn(LB, "text-orange-400")}>Advance Amount</label><Input type="number" min="0" value={form.advance_amount} onChange={e => set('advance_amount', parseFloat(e.target.value) || 0)} className={cn(F, "font-mono border-orange-500/40")} /></div>
                          <div><label className={LB}>Received Date</label><Input type="date" value={form.received_date?.slice(0, 10)} onChange={e => set('received_date', e.target.value)} className={F} /></div>
                          <div className="sm:col-span-2"><label className={cn(LB, "text-orange-400")}>Advance Reference</label><Input value={form.reference_number || ''} onChange={e => set('reference_number', e.target.value)} placeholder="Auto generated when saved" className={cn(F, "font-mono border-orange-500/30")} /></div>
                        </div>
                      )}

                      {!isAdvance && availableAdvances.length > 0 && (
                        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3 space-y-2">
                          <label className={cn(LB, "text-cyan-300")}>Use Advance Reference</label>
                          <Select value={form.reference_number || 'none'} onValueChange={v => set('reference_number', v === 'none' ? '' : v)}>
                            <SelectTrigger className={ST}><SelectValue placeholder="Select advance reference" /></SelectTrigger>
                            <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                              <SelectItem value="none" className="text-white">No advance</SelectItem>
                              {availableAdvances.map(tx => (
                                <SelectItem key={tx.id} value={tx.reference_number || tx.auto_ref} className="text-white">
                                  {(tx.reference_number || tx.auto_ref)} — {tx.customer_name} — {(Number(tx.advance_remaining_amount || tx.advance_amount || 0)).toFixed(2)} AED
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {selectedAdvance && <div className="text-[10px] text-cyan-300 font-semibold">Using {advanceUsedAmount.toFixed(2)} AED from advance. This will not add cash/bank again.</div>}
                        </div>
                      )}

                      {isReversal && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-red-500/25 bg-red-500/[0.05] p-3">
                          <div><label className={cn(LB, "text-red-400")}>Refund Reason</label><Input value={form.refund_reason || ''} onChange={e => set('refund_reason', e.target.value)} className={F} /></div>
                          <div><label className={cn(LB, "text-red-400")}>Refund Mode</label><Select value={form.refund_payment_mode || 'Cash'} onValueChange={v => set('refund_payment_mode', v)}><SelectTrigger className={ST}><SelectValue /></SelectTrigger><SelectContent className="bg-[#1E293B] border-[#2D3748]">{PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode} className="text-white">{mode}</SelectItem>)}</SelectContent></Select></div>
                          <div><label className={LB}>Refund Notes</label><Input value={form.refund_notes || ''} onChange={e => set('refund_notes', e.target.value)} className={F} /></div>
                        </div>
                      )}
                    </div>

                    {/* ── SECTION 4: SERVICE EXPENSES ── */}
                    <div className={cn("space-y-3", (selectedAdvance || isAdvance) && "opacity-50 pointer-events-none select-none")}>
                      <SectionDivider icon={Building2} label="Service Expenses" iconColor="text-orange-400" color="text-orange-300" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <GovtFeeInput label="Government Fee" value={form.deducted} onAmount={v => set('deducted', v)} />
                        <div className="rounded-xl border border-[#1E2A3D] bg-[#07101F] p-3 flex items-center justify-between gap-3">
                          <div>
                            <label className={cn(LB, "text-orange-300 mb-0")}>Govt Fee Status</label>
                            <p className="text-[10px] text-slate-500">Unchecked = Unpaid / Pending</p>
                          </div>
                          <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                            <Checkbox checked={form.govt_fee_status === 'Paid'} onCheckedChange={checked => setForm(f => ({ ...f, govt_fee_status: checked ? 'Paid' : 'Pending' }))} />
                            Paid
                          </label>
                        </div>
                      </div>
                      <VendorSection vendors={vendors} onChange={setVendors} />
                    </div>

                    {/* ── SECTION 5: NOTES ── */}
                    <div className="space-y-3">
                      <SectionDivider icon={FileText} label="Notes" iconColor="text-slate-400" color="text-slate-400" />
                      <div className="relative">
                        <FileText className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
                        <Textarea placeholder="Remarks or additional notes..." value={form.notes} onChange={e => set('notes', e.target.value)} className={cn(F, "min-h-[80px] pl-9 py-2 resize-none")} />
                      </div>
                    </div>

                    {/* Mute Profit toggle */}
                    <div className={cn("flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 border transition-colors", form.is_muted ? "border-amber-500/40 bg-amber-500/[0.07]" : "border-white/10 bg-white/[0.03]")}>
                      <div>
                        <Label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider cursor-pointer">Mute Profit</Label>
                        <p className="text-[10px] text-slate-500 mt-0.5">{form.is_muted ? 'Profit hidden from all reports & analytics' : 'Profit visible in reports'}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn("text-xs font-bold", form.is_muted ? "text-amber-400" : "text-slate-500")}>{form.is_muted ? 'Muted' : 'Active'}</span>
                        <Switch checked={!!form.is_muted} onCheckedChange={v => set('is_muted', v)} />
                      </div>
                    </div>
                  </div>

                  <div className="lg:sticky lg:top-0 rounded-2xl border border-white/10 bg-[#0B1728]/86 p-5 shadow-[0_18px_60px_rgba(0,0,0,0.38)] backdrop-blur-xl">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">SUMMARY</span>
                    <div className="mt-4 space-y-2">
                      <SummaryRow label="Service Total" value={isAdvance ? 0 : serviceAmount} color="text-white" />
                      <SummaryRow label="Customer Collection" value={customerReceived} color={isAdvance ? "text-orange-400" : "text-white"} />
                      {(isPending || isPartial) && pendingDue > 0 && <SummaryRow label="Due Balance" value={pendingDue} color="text-amber-400" />}
                      {!isAdvance && effectiveDeducted > 0 && <SummaryRow label="Govt Fee" value={effectiveDeducted} color="text-red-400" minus />}
                      {!isAdvance && effectiveVendorTotal > 0 && <SummaryRow label="Vendor Expense" value={effectiveVendorTotal} color="text-purple-400" minus />}
                      {!isAdvance && <SummaryRow label="Discount" value={0} color="text-red-400" minus />}
                      {!isAdvance && <SummaryRow label="VAT" value={0} color="text-white" />}
                    </div>
                    <div className="border-t border-[#24324A] pt-4 mt-4">
                      <span className="text-xs text-slate-400">{isAdvance ? 'Advance Held' : 'Net Profit'}</span>
                      <div className={cn("mt-1 text-3xl font-extrabold font-mono", isAdvance ? "text-orange-400" : selectedAdvance ? "text-slate-500" : profit >= 0 ? "text-emerald-400" : "text-red-400")}>{isAdvance ? (parseFloat(form.advance_amount) || 0).toFixed(2) : selectedAdvance ? '0.00' : profit.toFixed(2)}</div>
                      <p className="text-[10px] text-slate-400 mt-0.5">AED</p>
                      <p className="text-[10px] text-slate-500 mt-3 leading-relaxed">Net profit = customer collection − government fee − service expenses</p>
                    </div>
                  </div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 z-30 flex flex-wrap justify-end gap-2.5 border-t border-white/10 bg-[#0F172A]/78 px-6 py-3 backdrop-blur-xl">
                  <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-9 rounded-xl gap-1.5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.06]">
                    Cancel
                  </Button>
                  {!editData && (
                    <Button variant="ghost" onClick={handleSaveDraft} disabled={savingDraft || (!form.customer_name && !form.emirates_id)} className="h-9 rounded-xl gap-1.5 border border-[#24324A] text-white hover:bg-white/[0.06] hover:text-white">
                      {savingDraft ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving Draft...</> : <><PenLine className="w-4 h-4" /> {currentDraftId ? 'Update Draft' : 'Save as Draft'}</>}
                    </Button>
                  )}
                  <Button
                    onClick={handleSubmit}
                    disabled={!canSubmit}
                    className={cn(
                      "h-9 rounded-full gap-1.5 btn-lightning text-white font-bold px-7 border-0 min-w-[170px]",
                      canSubmit ? "bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 shadow-[0_0_22px_rgba(6,182,212,0.45)]" : "bg-slate-700 opacity-50 cursor-not-allowed"
                    )}
                  >
                    {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <><Plus className="w-4 h-4" /> {editData ? 'Update Transaction' : currentDraftId ? 'Submit Transaction' : 'Add Transaction'}</>}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <GovtFeeConfirmDialog
        open={govtFeeConfirm}
        onOpenChange={setGovtFeeConfirm}
        deducted={form.deducted}
        autoRef={editData?.auto_ref}
        customerName={editData?.customer_name}
        onConfirm={handlePayGovtFee}
        loading={payingFee}
      />
    </>
  );
}

function GovtFeeConfirmDialog({ open, onOpenChange, deducted, autoRef, customerName, onConfirm, loading }) {
  const today = new Date().toISOString().slice(0, 10);
  const [paymentDate, setPaymentDate] = useState(today);

  useEffect(() => {
    if (open) setPaymentDate(today);
  }, [open, today]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-orange-400">
            <Banknote className="w-4 h-4" /> Pay Govt Fee
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] px-3 py-2.5 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Customer</span>
                  <span className="text-white font-semibold">{customerName}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Original TXN</span>
                  <span className="text-white font-mono font-bold">{autoRef}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Govt Fee Amount</span>
                  <span className="text-red-400 font-mono font-bold">{(deducted || 0).toFixed(2)} AED</span>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">Payment Date</label>
                <input type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} className="w-full h-10 bg-[#0A1628] border border-[#2D3748] text-white text-sm rounded-lg px-3 focus:border-blue-500 focus:outline-none" />
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                <span className="text-xs text-amber-400">
                  This will create a new bank deduction transaction dated <strong>{paymentDate}</strong> and deduct <strong>{(deducted || 0).toFixed(2)} AED</strong> from bank balance.
                </span>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => onConfirm(paymentDate)} disabled={loading || !paymentDate} className="bg-red-600 hover:bg-red-700 text-white">
            {loading ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Processing...</> : 'Confirm & Create Deduction'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ExpenseInput({ label, value, source, onAmount, onSource }) {
  return (
    <div className="rounded-xl border border-[#1E2A3D] bg-[#07101F] p-3 space-y-2">
      <label className={cn(LB, "text-orange-300")}>{label}</label>
      <Input type="number" min="0" value={value || 0} onChange={e => onAmount(parseFloat(e.target.value) || 0)} className={cn(F, "font-mono")} />
      <Select value={source || 'Bank'} onValueChange={onSource}>
        <SelectTrigger className={ST}><SelectValue /></SelectTrigger>
        <SelectContent className="bg-[#1E293B] border-[#2D3748]">
          {PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode} className="text-white">{mode}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function GovtFeeInput({ label, value, onAmount }) {
  return (
    <div className="rounded-xl border border-[#1E2A3D] bg-[#07101F] p-3 space-y-2">
      <label className={cn(LB, "text-orange-300")}>{label}</label>
      <Input type="number" min="0" value={value || 0} onChange={e => onAmount(parseFloat(e.target.value) || 0)} className={cn(F, "font-mono")} />
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
        <span className="text-[10px] font-bold text-blue-400">Payment Source: Bank (Always)</span>
      </div>
    </div>
  );
}

function SummaryRow({ label, value, color, minus }) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-slate-500">{label}</span>
      <span className={cn("font-mono font-semibold", color)}>
        {minus ? '-' : ''}{Number(value || 0).toFixed(2)} AED
      </span>
    </div>
  );
}

function StaffSelector({ value, onChange }) {
  const { data: users = [] } = useQuery({
    queryKey: ['staff-users'],
    queryFn: () => base44.entities.User.list(),
  });
  const staffList = users.filter(u => u.full_name);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={ST}><SelectValue placeholder="Select staff" /></SelectTrigger>
      <SelectContent className="bg-[#1E293B] border-[#2D3748]">
        {staffList.map(u => <SelectItem key={u.id} value={u.full_name} className="text-white">{u.full_name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}