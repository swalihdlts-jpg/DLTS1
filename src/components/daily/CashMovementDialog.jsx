import React, { useState, useEffect } from 'react';
import moment from 'moment';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Loader2, Wallet, Info, Plus, ChevronDown, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Search, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';

const TYPE_INFO = {
  cash_in: {
    label: 'Cash In',
    icon: ArrowDownToLine,
    color: 'text-emerald-400',
    ledger: 'CREDIT: Cash Ledger (cash increases)',
    effect: 'Cash received directly into the till. Increases cash on hand. Not counted as a transaction.',
  },
  cash_out: {
    label: 'Cash Out',
    icon: ArrowUpFromLine,
    color: 'text-rose-400',
    ledger: 'DEBIT: Cash Ledger (cash decreases)',
    effect: 'Cash paid out directly from the till. Reduces cash on hand. Validated against current cash balance.',
  },
  cash_transfer: {
    label: 'Cash Transfer',
    icon: ArrowLeftRight,
    color: 'text-amber-400',
    ledger: 'DEBIT: Cash Ledger (internal transfer)',
    effect: 'Cash moved between staff or safe. Records from/to names for tracking purposes.',
  },
};

export default function CashMovementDialog({ open, onOpenChange, date, onSave, cashOnHand = 0 }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [collapsed, setCollapsed] = useState(true);
  const [type, setType] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [movDate, setMovDate] = useState(moment().format('YYYY-MM-DD'));
  const [fromName, setFromName] = useState('');
  const [toName, setToName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Staff selector state
  const [staffList, setStaffList] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null); // { full_name, email }

  // Transaction linking state
  const [txnNumber, setTxnNumber] = useState('');
  const [fetchedTx, setFetchedTx] = useState(null);
  const [loadingTxn, setLoadingTxn] = useState(false);
  const [txnError, setTxnError] = useState('');

  useEffect(() => {
    if (!open) { resetForm(); return; }
    setMovDate(date || moment().format('YYYY-MM-DD'));
    setSelectedStaff({ full_name: user?.full_name || '', email: user?.email || '' });
    if (isAdmin) {
      base44.entities.User.list().then(users => setStaffList(users.filter(u => u.full_name)));
    }
  }, [open, date]);

  const resetForm = () => {
    setType(''); setAmount(''); setDescription('');
    setMovDate(moment().format('YYYY-MM-DD'));
    setFromName(''); setToName('');
    setError(''); setSaving(false);
    setCollapsed(true);
    setTxnNumber(''); setFetchedTx(null); setLoadingTxn(false); setTxnError('');
    setSelectedStaff(null);
  };

  const handleTypeChange = (value) => {
    setType(value); setError('');
    setTxnNumber(''); setFetchedTx(null); setTxnError('');
  };

  const searchTransaction = async () => {
    if (!txnNumber.trim()) return;
    setLoadingTxn(true); setTxnError(''); setFetchedTx(null);
    const results = await base44.entities.Transaction.filter({ auto_ref: txnNumber.trim().toUpperCase() });
    setLoadingTxn(false);
    if (!results || results.length === 0) { setTxnError('Transaction not found.'); return; }
    const tx = results[0];
    if (['Cancelled', 'Refunded'].includes(tx.status)) { setTxnError(`Transaction is ${tx.status} — cannot link.`); return; }
    if (type === 'cash_out') {
      const linkAmount = tx.pending_amount > 0 ? tx.pending_amount : tx.service_amount;
      if (!linkAmount || linkAmount <= 0) { setTxnError('No outstanding amount on this transaction.'); return; }
      setFetchedTx(tx);
      setAmount(String(linkAmount));
      setDescription(`Cash payment for ${tx.customer_name} — ${tx.auto_ref}`);
    } else if (type === 'cash_in') {
      if (!['Pending', 'Partial'].includes(tx.status)) { setTxnError(`Transaction is already ${tx.status}.`); return; }
      const linkAmount = tx.pending_amount > 0 ? tx.pending_amount : tx.service_amount;
      if (!linkAmount || linkAmount <= 0) { setTxnError('No pending amount on this transaction.'); return; }
      setFetchedTx(tx);
      setAmount(String(linkAmount));
      setDescription(`Cash received for ${tx.customer_name} — ${tx.auto_ref}`);
    }
  };

  const isSameDay = (tx) => {
    if (!tx) return true;
    return moment(tx.created_date).format('YYYY-MM-DD') === movDate;
  };

  const staffName = selectedStaff?.full_name || user?.full_name || '';
  const staffEmail = selectedStaff?.email || user?.email || '';

  const handleSave = async () => {
    setSaving(true); setError('');
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) { setError('Enter a valid amount'); setSaving(false); return; }
    if (type === 'cash_out' && val > Number(cashOnHand || 0)) {
      setError(`Cannot exceed cash on hand (${Number(cashOnHand).toFixed(2)} AED)`);
      setSaving(false); return;
    }
    if (type === 'cash_transfer' && (!fromName.trim() || !toName.trim())) {
      setError('Enter both From and To names'); setSaving(false); return;
    }
    const saveDate = moment(movDate).isValid() ? moment(movDate).toISOString() : moment().toISOString();

    // Update linked transaction if any
    if (fetchedTx && (type === 'cash_in' || type === 'cash_out')) {
      if (isSameDay(fetchedTx)) {
        await base44.entities.Transaction.update(fetchedTx.id, { status: 'Paid', payment_mode: 'Cash' });
      } else {
        await base44.entities.Transaction.update(fetchedTx.id, {
          notes: (fetchedTx.notes ? fetchedTx.notes + ' | ' : '') + `Cash paid on ${moment(movDate).format('DD MMM YYYY')}`
        });
      }
    }

    await onSave({
      type, amount: val, description, date: saveDate, fromName, toName,
      linkedTxId: fetchedTx?.id,
      adjusted_by: staffName,
      adjusted_by_email: staffEmail,
    });
    setSaving(false);
    onOpenChange(false);
  };

  const typeInfo = TYPE_INFO[type];
  const showTxLink = type === 'cash_in' || type === 'cash_out';

  if (!open) return null;

  return (
    <div className="service-card-pro group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.065] backdrop-blur-xl hover:border-amber-200/35 hover:shadow-amber-400/20">
      <div className="absolute inset-0 bg-gradient-to-br from-amber-300/20 via-yellow-500/10 to-slate-950/30 opacity-100" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-50" />

      {/* Header */}
      <div
        className="relative z-10 flex items-center justify-between px-5 py-4 cursor-pointer border-b border-amber-500/15"
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white shadow-[0_0_24px_rgba(245,158,11,0.22)]">
            <Wallet className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <p className="text-base font-black text-white">Cash Movement</p>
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
                className="h-8 rounded-full px-4 gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-[#0d1a2d] border border-white/10 shadow-2xl rounded-xl min-w-[220px]">
              {[
                { value: 'cash_in', emoji: '💵', label: 'Cash In', sub: 'Receive cash directly' },
                { value: 'cash_out', emoji: '💸', label: 'Cash Out', sub: 'Pay out from till' },
                { value: 'cash_transfer', emoji: '🔄', label: 'Cash Transfer', sub: 'Between staff/safe' },
              ].map(opt => (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={e => { e.stopPropagation(); handleTypeChange(opt.value); setCollapsed(false); }}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 cursor-pointer rounded-lg mx-1 my-0.5',
                    type === opt.value ? 'bg-amber-500/20 text-amber-300' : 'text-white hover:bg-white/10'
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
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-amber-200">
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', !collapsed && 'rotate-180')} />
          </div>
        </div>
      </div>

      {/* Form body */}
      {!collapsed && (
        <div className="relative z-10 px-5 py-4 space-y-4">

          {/* Ledger info */}
          {typeInfo && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5">
              <div className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-amber-300 uppercase tracking-wide">Ledger Effect</span>
              </div>
              <p className="text-xs font-mono text-white/70">{typeInfo.ledger}</p>
              <p className="text-xs text-white/50">{typeInfo.effect}</p>
            </div>
          )}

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

          {type && (
            <div className="space-y-4">

              {/* Transaction Link section for Cash In / Cash Out */}
              {showTxLink && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-3">
                  <p className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                    Link to a Pending Transaction <span className="text-white/30 normal-case font-normal">(optional)</span>
                  </p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="TXN-20260617-0001"
                      value={txnNumber}
                      onChange={e => { setTxnNumber(e.target.value.toUpperCase()); setTxnError(''); setFetchedTx(null); }}
                      onKeyDown={e => e.key === 'Enter' && searchTransaction()}
                      className="bg-[#07101F] border-[#1E2A3D] text-white font-mono text-sm flex-1"
                    />
                    <Button
                      size="sm"
                      onClick={searchTransaction}
                      disabled={loadingTxn || !txnNumber.trim()}
                      className="bg-amber-600 hover:bg-amber-700 text-white border-0 shrink-0"
                    >
                      {loadingTxn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    </Button>
                  </div>

                  {txnError && (
                    <div className="flex items-center gap-1.5 text-xs text-red-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {txnError}
                    </div>
                  )}

                  {fetchedTx && (
                    <div className="bg-slate-800/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-emerald-400">Transaction Found</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <p className="text-white/40 uppercase tracking-wide text-[9px]">Customer</p>
                          <p className="text-white font-semibold truncate">{fetchedTx.customer_name}</p>
                        </div>
                        <div>
                          <p className="text-white/40 uppercase tracking-wide text-[9px]">Amount</p>
                          <p className="text-emerald-400 font-mono font-bold">
                            {(fetchedTx.pending_amount > 0 ? fetchedTx.pending_amount : fetchedTx.service_amount || 0).toFixed(2)}
                          </p>
                        </div>
                        <div>
                          <p className="text-white/40 uppercase tracking-wide text-[9px]">Service</p>
                          <p className="text-white/80 truncate">{fetchedTx.service_display || fetchedTx.service_type || '—'}</p>
                        </div>
                      </div>
                      {!isSameDay(fetchedTx) && (
                        <div className="flex items-center gap-1 text-xs text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Different date — only a note will be added, status will not change
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Transaction Date</label>
                <Input type="date" value={movDate} onChange={e => setMovDate(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Amount (AED)</label>
                {type === 'cash_out' && (
                  <p className="text-xs text-amber-400">Cash on Hand: <span className="font-mono font-bold">{Number(cashOnHand || 0).toFixed(2)} AED</span></p>
                )}
                <Input
                  type="number" placeholder="0.00"
                  className="bg-[#07101F] border-[#1E2A3D] text-white font-mono text-lg"
                  value={amount}
                  onChange={e => { setAmount(e.target.value); setError(''); }}
                />
                {error && <p className="text-xs text-red-400 font-semibold">{error}</p>}
              </div>

              {type === 'cash_transfer' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">From</label>
                    <Input placeholder="e.g. John" value={fromName} onChange={e => setFromName(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">To</label>
                    <Input placeholder="e.g. Safe" value={toName} onChange={e => setToName(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Description (Optional)</label>
                <Textarea rows={2} placeholder="Reference or notes..." value={description} onChange={e => setDescription(e.target.value)} className="bg-[#07101F] border-[#1E2A3D] text-white" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {type && (
        <div className="relative z-10 flex justify-end gap-2 px-5 py-3 border-t border-white/10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={handleSave}
            disabled={saving || !type}
            className="bg-amber-600 hover:bg-amber-700 text-white border-0"
          >
            {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : 'Save Movement'}
          </Button>
        </div>
      )}
    </div>
  );
}