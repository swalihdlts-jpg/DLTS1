import React, { useState, useEffect } from 'react';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Loader2, Search, CheckCircle2, AlertCircle, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Banknote, Info, Plus, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const TYPE_INFO = {
  deposit: {
    label: 'Deposit (Cash → Bank)',
    icon: ArrowDownToLine,
    color: 'text-teal-400',
    ledger: 'DEBIT: Cash Ledger  |  CREDIT: Bank Ledger',
    effect: 'Moves cash into bank. Reduces cash on hand, increases bank balance. Not counted as income.',
  },
  transfer: {
    label: 'Transfer (Bank → Out)',
    icon: ArrowUpFromLine,
    color: 'text-red-400',
    ledger: 'DEBIT: Bank Ledger (bank decreases)',
    effect: 'Money paid out from bank. Reduces bank balance.',
  },
  receiving: {
    label: 'Receiving (Bank In)',
    icon: ArrowLeftRight,
    color: 'text-emerald-400',
    ledger: 'CREDIT: Bank Ledger (bank increases)',
    effect: 'Money received into bank account. Increases bank balance.',
  },
  govt_fee_payment: {
    label: 'Govt Fee Payment',
    icon: Banknote,
    color: 'text-orange-400',
    ledger: 'DEBIT: Bank Ledger (bank decreases)',
    effect: 'Pays a pending government fee from bank. Reduces bank balance and marks transaction as paid.',
  },
};

export default function BankMovementDialog({ open, onOpenChange, date, onSave, cashOnHand = 0 }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [collapsed, setCollapsed] = useState(true);
  const [type, setType] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [movDate, setMovDate] = useState(moment().format('YYYY-MM-DD'));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Staff selector state
  const [staffList, setStaffList] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null); // { full_name, email }

  const [transferTxnNumber, setTransferTxnNumber] = useState('');
  const [transferFetchedTx, setTransferFetchedTx] = useState(null);
  const [transferLoadingTxn, setTransferLoadingTxn] = useState(false);
  const [transferTxnError, setTransferTxnError] = useState('');

  const [isAdvance, setIsAdvance] = useState(false);
  const [advanceCustomerName, setAdvanceCustomerName] = useState('');
  const [advanceMobile, setAdvanceMobile] = useState('');
  const [advanceNotes, setAdvanceNotes] = useState('');

  const [txnNumber, setTxnNumber] = useState('');
  const [fetchedTx, setFetchedTx] = useState(null);
  const [paymentDate, setPaymentDate] = useState(moment().format('YYYY-MM-DD'));
  const [loadingTxn, setLoadingTxn] = useState(false);
  const [txnError, setTxnError] = useState('');

  useEffect(() => {
    if (!open) { resetForm(); return; }
    setMovDate(date || moment().format('YYYY-MM-DD'));
    // Set default staff to current user
    setSelectedStaff({ full_name: user?.full_name || '', email: user?.email || '' });
    // Load staff list for admin
    if (isAdmin) {
      base44.entities.User.list().then(users => setStaffList(users.filter(u => u.full_name)));
    }
  }, [open, date]);

  const resetForm = () => {
    setType(''); setAmount(''); setDescription('');
    setMovDate(moment().format('YYYY-MM-DD'));
    setError(''); setSaving(false);
    setTransferTxnNumber(''); setTransferFetchedTx(null);
    setTransferLoadingTxn(false); setTransferTxnError('');
    setIsAdvance(false); setAdvanceCustomerName(''); setAdvanceMobile(''); setAdvanceNotes('');
    setTxnNumber(''); setFetchedTx(null);
    setPaymentDate(moment().format('YYYY-MM-DD'));
    setLoadingTxn(false); setTxnError('');
    setCollapsed(true);
    setSelectedStaff(null);
  };

  const handleTypeChange = (value) => {
    setType(value); setError(''); setTxnError(''); setTransferTxnError('');
    setTransferFetchedTx(null); setFetchedTx(null);
  };

  const handleSearchTransferTxn = async () => {
    if (!transferTxnNumber.trim()) { setTransferTxnError('Enter transaction number'); return; }
    setTransferLoadingTxn(true); setTransferTxnError(''); setTransferFetchedTx(null);
    const results = await base44.entities.Transaction.filter({ auto_ref: transferTxnNumber.trim().toUpperCase() }, '-created_date', 1);
    const data = results?.[0];
    if (!data) { setTransferTxnError('Transaction not found'); setTransferLoadingTxn(false); return; }
    if (data.govt_fee_status === 'Paid') { setTransferTxnError('Govt fee already paid for this transaction'); setTransferLoadingTxn(false); return; }
    if (!data.deducted || Number(data.deducted) <= 0) { setTransferTxnError('No pending govt fee on this transaction'); setTransferLoadingTxn(false); return; }
    if (['Cancelled', 'Refunded'].includes(data.status)) { setTransferTxnError(`Cannot process ${data.status} transaction`); setTransferLoadingTxn(false); return; }
    setTransferFetchedTx(data);
    setAmount(String(data.deducted));
    setDescription(`Govt fee payment for ${data.customer_name} — ${data.auto_ref}`);
    setTransferLoadingTxn(false);
  };

  const handleSearchTxn = async () => {
    if (!txnNumber.trim()) { setTxnError('Enter transaction number'); return; }
    setLoadingTxn(true); setTxnError(''); setFetchedTx(null);
    const results = await base44.entities.Transaction.filter({ auto_ref: txnNumber.trim().toUpperCase() }, '-created_date', 1);
    const data = results?.[0];
    if (!data) { setTxnError('Transaction not found'); setLoadingTxn(false); return; }
    if (data.govt_fee_status === 'Paid') { setTxnError('Government fee already paid'); setLoadingTxn(false); return; }
    if (data.fees_paid_from_bank === true) { setTxnError('Bank already deducted'); setLoadingTxn(false); return; }
    if (!data.deducted || Number(data.deducted) <= 0) { setTxnError('No government fee available'); setLoadingTxn(false); return; }
    if (['Cancelled', 'Refunded'].includes(data.status)) { setTxnError(`Cannot process ${data.status} transaction`); setLoadingTxn(false); return; }
    setFetchedTx(data);
    setDescription(`Govt fee payment for ${data.customer_name || 'Customer'}`);
    setLoadingTxn(false);
  };

  const staffName = selectedStaff?.full_name || user?.full_name || '';
  const staffEmail = selectedStaff?.email || user?.email || '';

  const handleSave = async () => {
    setSaving(true); setError(''); setTxnError(''); setTransferTxnError('');

    if (type === 'govt_fee_payment') {
      if (!fetchedTx) { setTxnError('Please search valid transaction'); setSaving(false); return; }
      const govtFeeAmount = Number(fetchedTx.deducted || 0);
      if (govtFeeAmount <= 0) { setTxnError('Invalid government fee amount'); setSaving(false); return; }
      const movement = await onSave({
        type: 'govt_fee_payment',
        amount: govtFeeAmount,
        description: description || `Govt fee payment for ${fetchedTx.customer_name || 'Customer'}`,
        date: moment(paymentDate).toISOString(),
        linked_txn_id: fetchedTx.id,
        customer_name: fetchedTx.customer_name || '',
        transaction_number: fetchedTx.auto_ref || '',
        staff: staffName,
        staff_email: staffEmail,
      });
      await base44.entities.Transaction.update(fetchedTx.id, {
        govt_fee_status: 'Paid',
        govt_fee_paid_date: moment(paymentDate).toISOString(),
        deducted_paid: govtFeeAmount,
        govt_fee_payment_source: 'Bank',
        govt_fee_bank_movement_id: movement?.id || null,
        fees_paid_from_bank: true,
      });
      setSaving(false);
      onOpenChange(false);
      return;
    }

    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) { setError('Enter valid amount'); setSaving(false); return; }
    if (type === 'deposit' && val > Number(cashOnHand || 0)) {
      setError(`Cannot deposit more than cash on hand (${Number(cashOnHand).toFixed(2)} AED)`);
      setSaving(false); return;
    }

    const saveDate = moment(movDate).isValid() ? moment(movDate).toISOString() : moment(date).toISOString();

    if (type === 'transfer') {
      await onSave({
        type: 'transfer', amount: val, description, date: saveDate,
        linked_txn_id: transferFetchedTx?.id || null,
        linked_txn_ref: transferFetchedTx?.auto_ref || null,
        staff: staffName, staff_email: staffEmail,
      });
      if (transferFetchedTx) {
        await base44.entities.Transaction.update(transferFetchedTx.id, {
          govt_fee_status: 'Paid', govt_fee_paid_date: saveDate,
          deducted_paid: Number(transferFetchedTx.deducted || 0),
          govt_fee_payment_source: 'Bank', fees_paid_from_bank: true,
        });
      }
      setSaving(false); onOpenChange(false); return;
    }

    if (type === 'receiving') {
      await onSave({
        type: 'receiving', amount: val, description, date: saveDate,
        is_advance: isAdvance,
        advance_customer_name: isAdvance ? advanceCustomerName : '',
        advance_mobile: isAdvance ? advanceMobile : '',
        advance_notes: isAdvance ? advanceNotes : '',
        staff: staffName, staff_email: staffEmail,
      });
      setSaving(false); onOpenChange(false); return;
    }

    await onSave({ type, amount: val, description, date: saveDate, staff: staffName, staff_email: staffEmail });
    setSaving(false); onOpenChange(false);
  };

  const isGovtFeeType = type === 'govt_fee_payment';
  const typeInfo = TYPE_INFO[type];

  if (!open) return null;

  return (
    <div className="service-card-pro group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.065] backdrop-blur-xl hover:border-teal-200/35 hover:shadow-teal-400/20">
      <div className="absolute inset-0 bg-gradient-to-br from-teal-300/28 via-cyan-500/14 to-slate-950/30 opacity-100" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-50" />

      {/* Header */}
      <div
        className="relative z-10 flex items-center justify-between px-5 py-4 cursor-pointer border-b border-teal-500/15"
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white shadow-[0_0_24px_rgba(45,212,191,0.22)]">
            <Banknote className="w-4 h-4 text-teal-300" />
          </div>
          <div>
            <p className="text-base font-black text-white">Bank Movement</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
              {type ? TYPE_INFO[type]?.label : 'Select movement type'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                onClick={e => e.stopPropagation()}
                className="h-8 rounded-full px-4 gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-[#0d1a2d] border border-white/10 shadow-2xl rounded-xl min-w-[220px]">
              {[
                { value: 'deposit', emoji: '💰', label: 'Deposit', sub: 'Cash → Bank' },
                { value: 'transfer', emoji: '📤', label: 'Transfer', sub: 'Bank → Out' },
                { value: 'receiving', emoji: '📥', label: 'Receiving', sub: 'Bank In' },
              ].map(opt => (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={e => { e.stopPropagation(); handleTypeChange(opt.value); setCollapsed(false); }}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 cursor-pointer rounded-lg mx-1 my-0.5',
                    type === opt.value ? 'bg-teal-500/20 text-teal-300' : 'text-white hover:bg-white/10'
                  )}
                >
                  <span className="text-base">{opt.emoji}</span>
                  <div>
                    <p className="text-sm font-semibold leading-none">{opt.label}</p>
                    <p className="text-[11px] text-white/40 mt-0.5">{opt.sub}</p>
                  </div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-teal-200">
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', !collapsed && 'rotate-180')} />
          </div>
        </div>
      </div>

      {/* Form body */}
      {!collapsed && (
        <div className="relative z-10 px-5 py-4 space-y-4">

          {/* Staff field */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Staff</label>
            {isAdmin ? (
              <Select
                value={selectedStaff?.full_name || ''}
                onValueChange={v => {
                  const found = staffList.find(u => u.full_name === v);
                  setSelectedStaff(found ? { full_name: found.full_name, email: found.email } : { full_name: v, email: '' });
                }}
              >
                <SelectTrigger className="bg-[#07101F] border-[#1E2A3D] text-white">
                  <SelectValue placeholder="Select staff..." />
                </SelectTrigger>
                <SelectContent>
                  {staffList.map(u => (
                    <SelectItem key={u.id} value={u.full_name}>{u.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={user?.full_name || ''} readOnly className="bg-[#07101F] border-[#1E2A3D] text-white/60 cursor-default" />
            )}
          </div>

          {/* Ledger info */}
          {typeInfo && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-1.5">
              <div className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="text-xs font-bold text-blue-300 uppercase tracking-wide">Ledger Effect</span>
              </div>
              <p className="text-xs font-mono text-white/70">{typeInfo.ledger}</p>
              <p className="text-xs text-white/50">{typeInfo.effect}</p>
            </div>
          )}

          {/* GOVT FEE PAYMENT */}
          {isGovtFeeType && (
            <div className="space-y-4 border-l-2 border-orange-500 bg-orange-500/5 p-4 rounded-r-lg">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Transaction Number</label>
                <div className="flex gap-2">
                  <Input placeholder="TXN-20260510-0003" value={txnNumber} disabled={loadingTxn}
                    onChange={e => { setTxnNumber(e.target.value.toUpperCase()); setTxnError(''); setFetchedTx(null); }}
                    onKeyDown={e => e.key === 'Enter' && handleSearchTxn()}
                    className="bg-[#07101F] border-[#1E2A3D] text-white" />
                  <Button type="button" size="icon" variant="outline" disabled={loadingTxn} onClick={handleSearchTxn}>
                    {loadingTxn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>
                {txnError && <p className="text-sm text-red-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{txnError}</p>}
              </div>
              {fetchedTx && (
                <div className="bg-slate-800/50 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400 text-sm"><CheckCircle2 className="w-4 h-4" /><span>Transaction Found</span></div>
                  <div className="grid grid-cols-2 gap-1.5 text-sm">
                    <span className="text-slate-400">Customer</span><span className="text-white font-medium">{fetchedTx.customer_name}</span>
                    <span className="text-slate-400">Govt Fee</span><span className="text-red-400 font-bold text-lg">{Number(fetchedTx.deducted || 0).toFixed(2)} AED</span>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Payment Date</label>
                <Input type="date" value={paymentDate} max={moment().format('YYYY-MM-DD')} onChange={e => setPaymentDate(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Notes (Optional)</label>
                <Textarea rows={2} placeholder="Optional notes..." value={description} onChange={e => setDescription(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
            </div>
          )}

          {/* TRANSFER */}
          {type === 'transfer' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Transaction Date</label>
                <Input type="date" value={movDate} onChange={e => setMovDate(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Amount (AED)</label>
                <Input type="number" placeholder="0.00" className="bg-[#07101F] border-[#1E2A3D] text-white font-mono text-lg" value={amount}
                  onChange={e => { setAmount(e.target.value); setError(''); }} />
                {error && <p className="text-xs text-red-400 font-semibold">{error}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Description</label>
                <Textarea rows={2} placeholder="Reference or notes..." value={description} onChange={e => setDescription(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="border border-orange-500/30 rounded-lg p-3 space-y-3 bg-orange-500/5">
                <p className="text-xs font-semibold text-orange-400 uppercase tracking-wide">Optional: Also Pay a Pending Govt Fee</p>
                <div className="flex gap-2">
                  <Input placeholder="TXN-20260510-0003 (optional)" value={transferTxnNumber} disabled={transferLoadingTxn}
                    onChange={e => { setTransferTxnNumber(e.target.value.toUpperCase()); setTransferTxnError(''); setTransferFetchedTx(null); }}
                    onKeyDown={e => e.key === 'Enter' && handleSearchTransferTxn()}
                    className="bg-[#07101F] border-[#1E2A3D] text-white" />
                  <Button type="button" size="icon" variant="outline" disabled={transferLoadingTxn} onClick={handleSearchTransferTxn}>
                    {transferLoadingTxn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>
                {transferTxnError && <p className="text-sm text-red-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{transferTxnError}</p>}
                {transferFetchedTx && (
                  <div className="bg-slate-800/50 rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-sm"><CheckCircle2 className="w-4 h-4" /><span>Will mark as Paid</span></div>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      <span className="text-slate-400">Customer</span><span className="text-white">{transferFetchedTx.customer_name}</span>
                      <span className="text-slate-400">Govt Fee</span><span className="text-red-400 font-bold">{Number(transferFetchedTx.deducted || 0).toFixed(2)} AED</span>
                    </div>
                    <Badge className="text-[10px] bg-orange-500/10 text-orange-400 border-orange-500/30">Amount auto-filled from govt fee</Badge>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* RECEIVING */}
          {type === 'receiving' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Transaction Date</label>
                <Input type="date" value={movDate} onChange={e => setMovDate(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Amount (AED)</label>
                <Input type="number" placeholder="0.00" className="bg-[#07101F] border-[#1E2A3D] text-white font-mono text-lg" value={amount}
                  onChange={e => { setAmount(e.target.value); setError(''); }} />
                {error && <p className="text-xs text-red-400 font-semibold">{error}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Description</label>
                <Textarea rows={2} placeholder="Reference or notes..." value={description} onChange={e => setDescription(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="border border-emerald-500/30 rounded-lg p-3 space-y-3 bg-emerald-500/5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-emerald-400">Is this an Advance Payment?</p>
                    <p className="text-[11px] text-slate-400">Record as customer advance — appears in Transactions as advance record.</p>
                  </div>
                  <Switch checked={isAdvance} onCheckedChange={setIsAdvance} />
                </div>
                {isAdvance && (
                  <div className="space-y-3 pt-1 border-t border-emerald-500/20">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider block">Customer Name *</label>
                      <Input placeholder="Customer full name" value={advanceCustomerName} onChange={e => setAdvanceCustomerName(e.target.value.toUpperCase())} className="bg-[#07101F] border-[#1E2A3D] text-white" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider block">Mobile</label>
                      <Input placeholder="05XXXXXXXX" value={advanceMobile} onChange={e => setAdvanceMobile(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider block">Notes</label>
                      <Input placeholder="Advance reference / notes" value={advanceNotes} onChange={e => setAdvanceNotes(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DEPOSIT */}
          {type === 'deposit' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Transaction Date</label>
                <Input type="date" value={movDate} onChange={e => setMovDate(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Amount (AED)</label>
                <p className="text-xs text-amber-400">Max Deposit: <span className="font-mono font-bold">{Number(cashOnHand || 0).toFixed(2)} AED</span> (Cash on Hand)</p>
                <Input type="number" placeholder="0.00" className="bg-[#07101F] border-[#1E2A3D] text-white font-mono text-lg" value={amount}
                  onChange={e => { setAmount(e.target.value); setError(''); }} />
                {error && <p className="text-xs text-red-400 font-semibold">{error}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Description</label>
                <Textarea rows={2} placeholder="Reference or notes..." value={description} onChange={e => setDescription(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
            </div>
          )}

        </div>
      )}

      {/* Actions — only show when type is selected */}
      {type && <div className="relative z-10 flex justify-end gap-2 px-5 py-3 border-t border-white/10">
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button
          onClick={handleSave}
          disabled={saving || !type || (isGovtFeeType && (!fetchedTx || loadingTxn)) || (type === 'receiving' && isAdvance && !advanceCustomerName.trim())}
          className="bg-teal-600 hover:bg-teal-700 text-white border-0"
        >
          {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : isGovtFeeType ? 'Confirm & Deduct' : 'Save Movement'}
        </Button>
      </div>}
    </div>
  );
}