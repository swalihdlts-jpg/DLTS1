import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Save, X, Banknote, Building2, Calculator, AlertCircle, CheckCircle2, Zap, ExternalLink, Plus, ArrowRight, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import CustomerSearchBar from './CustomerSearchBar';

// ── Quick Service Picker ──
function QuickServicePicker({ categories, onSelect }) {
  const [search, setSearch] = React.useState('');
  const [expanded, setExpanded] = React.useState(false);

  const filtered = React.useMemo(() => {
    if (!search.trim()) return categories.slice(0, 12);
    const q = search.toLowerCase();
    return categories.filter(c =>
      c.service_type?.toLowerCase().includes(q) ||
      c.sub_category?.toLowerCase().includes(q) ||
      c.main_category?.toLowerCase().includes(q)
    ).slice(0, 20);
  }, [categories, search]);

  if (categories.length === 0) return null;

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-primary/70" />
          <p className="text-[10px] font-bold text-primary/60 uppercase tracking-widest">Quick Service Select</p>
        </div>
        <button type="button" onClick={() => setExpanded(v => !v)} className="text-[10px] text-primary/50 hover:text-primary transition-colors">
          {expanded ? 'Show less' : `Show all (${categories.length})`}
        </button>
      </div>
      <input
        type="text"
        placeholder="Search services..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full h-7 text-xs rounded-md border border-border bg-background/50 px-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
      />
      <div className={cn('flex flex-wrap gap-1.5', !expanded && !search && 'max-h-16 overflow-hidden')}>
        {filtered.map((svc, i) => (
          <button
            key={i}
            type="button"
            onClick={() => { onSelect(svc); setSearch(''); }}
            className="text-[11px] px-2.5 py-1 rounded-full border border-primary/20 bg-primary/[0.06] text-primary/80 hover:bg-primary/20 hover:text-primary transition-colors font-medium whitespace-nowrap"
          >
            {svc.service_type}
            {svc.received_price > 0 && <span className="ml-1 text-emerald-400/70">{svc.received_price}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

const emptyForm = {
  customer_name: '', emirates_id: '', mobile: '',
  main_category: '', sub_category: '', service_type: '',
  received: 0, cash_amount: 0, bank_amount: 0,
  deducted: 0, deducted_paid: 0,
  status: 'Paid', tx_status: 'Done', payment_mode: 'Cash',
  staff: '', walk_in_type: 'walkin', notes: '',
  is_recurring: false, recurring_period: 'Monthly',
};

export default function TransactionFormWrapper({ open, onOpenChange, editData, onSubmit }) {
  const { user } = useAuth();
  const [form, setForm] = useState(emptyForm);
  // step 1 = customer info, step 2 = full form (only for new transactions)
  const [step, setStep] = useState(1);
  const [savingDraft, setSavingDraft] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['service-categories'],
    queryFn: () => base44.entities.ServiceCategory.list(),
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) {
      if (editData) {
        setForm({
          ...emptyForm,
          customer_name: editData.customer_name || '',
          emirates_id: editData.emirates_id || '',
          mobile: editData.mobile || '',
          main_category: editData.main_category || '',
          sub_category: editData.sub_category || '',
          service_type: editData.service_type || '',
          received: editData.received || 0,
          cash_amount: editData.cash_amount || 0,
          bank_amount: editData.bank_amount || 0,
          deducted: editData.deducted || 0,
          deducted_paid: editData.deducted_paid || 0,
          status: editData.status || 'Paid',
          tx_status: editData.tx_status || 'Done',
          payment_mode: editData.payment_mode || 'Cash',
          staff: editData.staff || '',
          walk_in_type: editData.walk_in_type || 'walkin',
          notes: editData.notes || '',
          is_recurring: editData.is_recurring || false,
          recurring_period: editData.recurring_period || 'Monthly',
        });
        setStep(2); // edit mode goes straight to full form
      } else {
        setForm(emptyForm);
        setStep(1);
      }
    }
  }, [editData, open]);

  const [addSvcOpen, setAddSvcOpen] = useState(false);
  const [addSvcForm, setAddSvcForm] = useState({ main_category: '', sub_category: '', service_type: '', service_link: '', received_price: 0, deducted_price: 0 });

  const saveNewService = async () => {
    if (!addSvcForm.main_category || !addSvcForm.sub_category || !addSvcForm.service_type) return;
    await base44.entities.ServiceCategory.create(addSvcForm);
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    setForm(f => ({
      ...f,
      main_category: addSvcForm.main_category,
      sub_category: addSvcForm.sub_category,
      service_type: addSvcForm.service_type,
      received: addSvcForm.received_price || f.received,
      deducted: addSvcForm.deducted_price || f.deducted,
    }));
    setAddSvcOpen(false);
    setAddSvcForm({ main_category: '', sub_category: '', service_type: '', service_link: '', received_price: 0, deducted_price: 0 });
  };

  const mainCategories = [...new Set(categories.map(c => c.main_category))];
  const subCategories = [...new Set(categories.filter(c => c.main_category === form.main_category).map(c => c.sub_category))];
  const serviceTypes = categories.filter(c => c.main_category === form.main_category && c.sub_category === form.sub_category);
  const selectedServiceObj = serviceTypes.find(s => s.service_type === form.service_type);

  const handleServiceTypeChange = (val) => {
    const svc = serviceTypes.find(s => s.service_type === val);
    setForm(f => ({
      ...f,
      service_type: val,
      received: svc?.received_price ?? f.received,
      deducted: svc?.deducted_price ?? f.deducted,
    }));
  };

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const setSplitCash = (val) => {
    const cash = parseFloat(val) || 0;
    setForm(f => ({ ...f, cash_amount: cash, received: cash + f.bank_amount }));
  };
  const setSplitBank = (val) => {
    const bank = parseFloat(val) || 0;
    setForm(f => ({ ...f, bank_amount: bank, received: f.cash_amount + bank }));
  };

  const isSplit = form.payment_mode === 'Split';
  const totalReceived = isSplit ? (form.cash_amount + form.bank_amount) : form.received;
  const profit = totalReceived - form.deducted;
  const deductedPending = Math.max(0, form.deducted - form.deducted_paid);
  const feesFullyPaid = form.deducted > 0 && form.deducted_paid >= form.deducted;

  // Step 1 → save draft + go to step 2
  const handleEnter = async () => {
    if (!form.customer_name || !form.mobile) return;
    setSavingDraft(true);
    try {
      await base44.entities.TransactionDraft.create({
        customer_name: form.customer_name,
        emirates_id: form.emirates_id,
        mobile: form.mobile,
        created_by_email: user?.email || '',
        created_by_name: user?.full_name || '',
      });
      queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });
    } catch (_) {}
    setSavingDraft(false);
    setStep(2);
  };

  const handleSubmit = () => {
    if (!form.customer_name || !form.mobile) return;
    const serviceDisplay = [form.sub_category, form.service_type].filter(Boolean).join(' - ');
    onSubmit({
      ...form,
      staff: user?.full_name || editData?.staff || '',
      received: totalReceived,
      service_display: serviceDisplay,
      profit,
      date: editData?.date || new Date().toISOString(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            {editData ? 'Edit Transaction' : step === 1 ? 'New Transaction — Customer Info' : 'New Transaction — Service & Payment'}
          </DialogTitle>
        </DialogHeader>

        {/* ── STEP 1: Customer Info only ── */}
        {step === 1 && (
          <div className="grid gap-4">
            {/* Search & Autofill */}
            <CustomerSearchBar
              onAutofill={({ customer_name, emirates_id, mobile }) => {
                setForm(f => ({ ...f, customer_name, emirates_id, mobile }));
              }}
            />

            <div className="rounded-lg border border-border/50 bg-white/[0.03] p-4 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <User className="w-4 h-4 text-primary/60" />
                <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Customer Info</p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Emirates ID</Label>
                  <Input
                    placeholder="784-XXXX-XXXXXXX-X"
                    value={form.emirates_id}
                    onChange={e => set('emirates_id', e.target.value)}
                    className="h-11 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Customer Name <span className="text-red-400">*</span></Label>
                  <Input
                    placeholder="Full name"
                    value={form.customer_name}
                    onChange={e => set('customer_name', e.target.value)}
                    className="h-11 text-sm"
                    onKeyDown={e => e.key === 'Enter' && form.customer_name && form.mobile && handleEnter()}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Mobile <span className="text-red-400">*</span></Label>
                  <Input
                    placeholder="+971..."
                    value={form.mobile}
                    onChange={e => set('mobile', e.target.value)}
                    className="h-11 text-sm"
                    onKeyDown={e => e.key === 'Enter' && form.customer_name && form.mobile && handleEnter()}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-border">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                <X className="w-4 h-4 mr-1" /> Cancel
              </Button>
              <Button
                onClick={handleEnter}
                disabled={!form.customer_name || !form.mobile || savingDraft}
                className="bg-primary px-6 gap-2"
              >
                {savingDraft ? 'Saving...' : <>Enter <ArrowRight className="w-4 h-4" /></>}
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Service & Payment ── */}
        {step === 2 && (
          <div className="grid gap-4">

            {/* Customer summary pill */}
            {!editData && (
              <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/[0.05] px-3 py-2">
                <User className="w-3.5 h-3.5 text-primary/60 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold text-white">{form.customer_name}</span>
                  {form.mobile && <span className="ml-2 text-xs text-white/40">{form.mobile}</span>}
                  {form.emirates_id && <span className="ml-2 text-xs text-white/30">{form.emirates_id}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-[10px] text-primary/50 hover:text-primary transition-colors border border-primary/20 rounded-full px-2 py-0.5"
                >
                  Edit
                </button>
              </div>
            )}

            {/* Quick Service Picker */}
            <QuickServicePicker categories={categories} onSelect={(svc) => {
              setForm(f => ({
                ...f,
                main_category: svc.main_category,
                sub_category: svc.sub_category,
                service_type: svc.service_type,
                received: svc.received_price ?? f.received,
                deducted: svc.deducted_price ?? f.deducted,
              }));
            }} />

            {/* Service */}
            <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold text-primary/60 uppercase tracking-widest">Service</p>
                <button
                  type="button"
                  onClick={() => setAddSvcOpen(true)}
                  className="flex items-center gap-1 text-[10px] font-bold text-primary/60 hover:text-primary border border-primary/20 rounded-full px-2 py-0.5 hover:bg-primary/10 transition-colors"
                >
                  <Plus className="w-2.5 h-2.5" /> Add Service
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Category</Label>
                  <Select value={form.main_category} onValueChange={v => { set('main_category', v); set('sub_category', ''); set('service_type', ''); }}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {mainCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Sub Category</Label>
                  <Select value={form.sub_category} onValueChange={v => { set('sub_category', v); set('service_type', ''); }}>
                    <SelectTrigger><SelectValue placeholder="Select sub" /></SelectTrigger>
                    <SelectContent>
                      {subCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-white/70">Service Type</Label>
                  <Select value={form.service_type} onValueChange={handleServiceTypeChange}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {serviceTypes.map(c => <SelectItem key={c.id} value={c.service_type}>{c.service_type}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {/* Auto-generated service link button */}
              {selectedServiceObj?.service_link && (
                <a
                  href={selectedServiceObj.service_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 mt-1 w-full rounded-lg border border-cyan-500/30 bg-cyan-500/[0.07] px-3 py-2.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/15 hover:text-cyan-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Start Service: {selectedServiceObj.service_link}</span>
                </a>
              )}
            </div>

            {/* Quick Add Service Dialog */}
            <Dialog open={addSvcOpen} onOpenChange={setAddSvcOpen}>
              <DialogContent className="sm:max-w-md bg-[#0F172A] border border-[#2D3748]">
                <DialogHeader><DialogTitle className="text-white text-sm">Quick Add Service</DialogTitle></DialogHeader>
                <div className="grid gap-3">
                  {[
                    { key: 'main_category', label: 'Main Category', ph: 'TASHEEL' },
                    { key: 'sub_category', label: 'Sub Category', ph: 'VISA' },
                    { key: 'service_type', label: 'Service Type', ph: 'URGENT' },
                  ].map(f => (
                    <div key={f.key} className="space-y-1">
                      <Label className="text-xs text-slate-400">{f.label}</Label>
                      <Input value={addSvcForm[f.key]} onChange={e => setAddSvcForm(p => ({ ...p, [f.key]: e.target.value.toUpperCase() }))} placeholder={f.ph} className="bg-[#1E293B] border-[#2D3748] text-white text-xs" />
                    </div>
                  ))}
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-400 flex items-center gap-1"><ExternalLink className="w-3 h-3" /> Service Link (optional)</Label>
                    <Input value={addSvcForm.service_link} onChange={e => setAddSvcForm(p => ({ ...p, service_link: e.target.value }))} placeholder="https://..." className="bg-[#1E293B] border-[#2D3748] text-white font-mono text-xs" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Customer Price (AED)</Label>
                      <Input type="number" value={addSvcForm.received_price} onChange={e => setAddSvcForm(p => ({ ...p, received_price: parseFloat(e.target.value) || 0 }))} className="bg-[#1E293B] border-[#2D3748] text-white text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Govt Fees (AED)</Label>
                      <Input type="number" value={addSvcForm.deducted_price} onChange={e => setAddSvcForm(p => ({ ...p, deducted_price: parseFloat(e.target.value) || 0 }))} className="bg-[#1E293B] border-[#2D3748] text-white text-xs" />
                    </div>
                  </div>
                  <Button onClick={saveNewService} className="bg-primary text-white text-xs">
                    <Save className="w-3.5 h-3.5 mr-1" /> Save & Select
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {/* Staff & Walk-in & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Staff (Auto)</Label>
                <div className="h-9 px-3 flex items-center rounded-md border border-border bg-muted text-sm text-muted-foreground font-medium">
                  {user?.full_name || '—'}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Walk-in Type</Label>
                <Select value={form.walk_in_type} onValueChange={v => set('walk_in_type', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="walkin">Walk-in</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Notes</Label>
                <Input placeholder="Remarks..." value={form.notes} onChange={e => set('notes', e.target.value)} />
              </div>
            </div>

            {/* Payment Mode + Status — trimmed options */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Payment Mode</Label>
                <Select value={form.payment_mode} onValueChange={v => set('payment_mode', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">💵 Cash</SelectItem>
                    <SelectItem value="Bank">🏦 Bank</SelectItem>
                    <SelectItem value="Split">⚡ Split (Cash + Bank)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Payment Status</Label>
                <Select value={form.status} onValueChange={v => set('status', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Paid">✅ Paid</SelectItem>
                    <SelectItem value="Pending">⏳ Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Amount Received */}
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-400" />
                <p className="text-[10px] font-bold text-emerald-400/80 uppercase tracking-widest">Amount Received from Customer</p>
              </div>
              {isSplit ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-amber-400/80">💵 Cash Portion (AED)</Label>
                      <Input type="number" min="0" value={form.cash_amount} onChange={e => setSplitCash(e.target.value)} className="font-mono text-base" placeholder="0.00" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-cyan-400/80">🏦 Bank Portion (AED)</Label>
                      <Input type="number" min="0" value={form.bank_amount} onChange={e => setSplitBank(e.target.value)} className="font-mono text-base" placeholder="0.00" />
                    </div>
                  </div>
                  <div className="flex justify-between items-center bg-emerald-500/10 rounded-md px-3 py-2 border border-emerald-500/20">
                    <span className="text-xs font-semibold text-emerald-400">Total Received</span>
                    <span className="font-bold font-mono text-emerald-400">{totalReceived.toFixed(2)} AED</span>
                  </div>
                </div>
              ) : (
                <Input type="number" min="0" value={form.received} onChange={e => set('received', parseFloat(e.target.value) || 0)} className="font-mono text-base" placeholder="0.00" />
              )}
            </div>

            {/* Government Fees */}
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-400" />
                <p className="text-[10px] font-bold text-amber-400/80 uppercase tracking-widest">Government Fees</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Calculator className="w-3.5 h-3.5 text-amber-400" />
                    <Label className="text-xs font-semibold text-white/70">Total Fees (AED)</Label>
                  </div>
                  <div className="text-[10px] text-white/35 font-medium -mt-1 mb-1.5">📊 For profit calculation only</div>
                  <Input type="number" min="0" value={form.deducted} onChange={e => set('deducted', parseFloat(e.target.value) || 0)} className="font-mono text-base" placeholder="0.00" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Building2 className="w-3.5 h-3.5 text-red-400" />
                    <Label className="text-xs font-semibold text-white/70">Fees Paid from Bank (AED)</Label>
                  </div>
                  <div className="text-[10px] text-white/35 font-medium -mt-1 mb-1.5">🏦 Actually deducted from bank now</div>
                  <Input type="number" min="0" value={form.deducted_paid} onChange={e => set('deducted_paid', parseFloat(e.target.value) || 0)} className="font-mono text-base" placeholder="0.00" />
                </div>
              </div>
              {form.deducted > 0 && (
                <div className={cn('flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold border', feesFullyPaid ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20')}>
                  {feesFullyPaid
                    ? <><CheckCircle2 className="w-3.5 h-3.5" /> All fees paid from bank</>
                    : <><AlertCircle className="w-3.5 h-3.5" /> Fees pending: {deductedPending.toFixed(2)} AED</>
                  }
                </div>
              )}
            </div>

            {/* Profit Summary */}
            <div className={cn('rounded-lg p-3 flex items-center justify-between border', profit >= 0 ? 'bg-emerald-500/[0.08] border-emerald-500/25' : 'bg-red-500/[0.08] border-red-500/25')}>
              <div>
                <p className="text-xs font-semibold text-white/50 uppercase tracking-wide">Net Profit</p>
                <p className="text-[10px] text-white/30">Received − Total Fees</p>
              </div>
              <span className={cn('text-2xl font-bold font-mono', profit >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {profit.toFixed(2)} <span className="text-sm font-normal">AED</span>
              </span>
            </div>

            {/* Recurring */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={form.is_recurring} onCheckedChange={v => set('is_recurring', v)} />
                <Label className="text-sm font-medium">Recurring Service</Label>
              </div>
              {form.is_recurring && (
                <Select value={form.recurring_period} onValueChange={v => set('recurring_period', v)}>
                  <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Weekly', 'Monthly', 'Quarterly', 'Yearly'].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                <X className="w-4 h-4 mr-1" /> Cancel
              </Button>
              <Button onClick={handleSubmit} className="bg-primary px-6">
                <Save className="w-4 h-4 mr-1" /> {editData ? 'Update' : 'Add Transaction'}
              </Button>
            </div>

          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}