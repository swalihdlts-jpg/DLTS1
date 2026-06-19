import React, { useState, useRef, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { FileText, Plus, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Share2, Camera, GripVertical, Settings2, ChevronDown, Trash2, Wallet, TrendingDown, CreditCard, CircleDollarSign, Eye } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Banknote, Landmark } from 'lucide-react';
import moment from 'moment';
import { useToast } from '@/components/ui/use-toast';
import { computeDailyBalances, computeDailyLedgerBalances } from '@/lib/accounting';
import { useAuth } from '@/lib/AuthContext';
import TransactionForm from '@/components/transactions/TransactionForm';
import BankMovementDialogComponent from '@/components/daily/BankMovementDialog';
import { writeAuditLog } from '@/lib/accounting';

const statusStyles = {
  Paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  Pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  Partial: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  Advance: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
  Cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
  Refunded: 'bg-purple-500/10 text-purple-400 border-purple-500/30'
};

const movementTypeConfig = {
  deposit: { label: 'Deposit (Cash→Bank)', icon: ArrowDownToLine, color: 'text-teal-600', sign: +1 },
  transfer: { label: 'Transfer (Bank→Out)', icon: ArrowUpFromLine, color: 'text-red-500', sign: -1 },
  receiving: { label: 'Receiving (Bank In)', icon: ArrowLeftRight, color: 'text-emerald-600', sign: +1 },
  govt_fee_payment: { label: 'Govt Fee Payment', icon: Banknote, color: 'text-orange-500', sign: -1 }
};

// Compute running balance for each visible row in the ledger grid
// Formula: previous balance + received - deducted, starting from Opening Bank
function getDailySequenceSortKey(item) {
  const timeKey = moment(item.date || item.created_date).valueOf();
  if (item._type !== 'tx') return timeKey;

  const explicitSeq = Number(item.txn_sequence || 0);
  if (explicitSeq > 0) return moment(item.date || item.created_date).startOf('day').valueOf() + explicitSeq;

  const refSeq = String(item.auto_ref || '').match(/(\d+)$/)?.[1];
  if (refSeq) return moment(item.date || item.created_date).startOf('day').valueOf() + Number(refSeq);

  return timeKey;
}

function getBankPaymentAmount(tx) {
  if (!['Paid', 'Partial', 'Advance'].includes(tx.status)) return 0;
  if (tx.payment_mode === 'Bank') {
    if (tx.status === 'Partial') return Number(tx.partial_amount || 0);
    if (tx.status === 'Advance') return Number(tx.advance_amount || tx.received || 0);
    return Number(tx.received || 0);
  }
  if (tx.payment_mode === 'Split') return Number(tx.bank_amount || 0);
  return 0;
}

function computeRunningBalances(items, openingBankBalance) {
  let bal = openingBankBalance;
  return items.map((item) => {
    if (item._type === 'mov') {
      if (item.type === 'deposit') bal += Number(item.amount || 0);
      if (item.type === 'transfer') bal -= Number(item.amount || 0);
      if (item.type === 'receiving') bal += Number(item.amount || 0);
      if (item.type === 'govt_fee_payment') bal -= Number(item.amount || 0);
    } else {
      const tx = item;
      const paidGovtFee = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
      bal += getBankPaymentAmount(tx) - paidGovtFee;
    }
    return bal;
  });
}

// ─── Opening Balance Override Dialog — sets BOTH cash and bank ─────────────
function OpeningBalanceDialog({ open, onOpenChange, date, openingCash, openingBank, onSave }) {
  const [cashVal, setCashVal] = useState('');
  const [bankVal, setBankVal] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) {
      setCashVal(openingCash.toFixed(2));
      setBankVal(openingBank.toFixed(2));
    }
  }, [open, openingCash, openingBank]);

  const handleSave = async () => {
    setSaving(true);
    await onSave({ type: 'cash', value: parseFloat(cashVal) || 0 });
    await onSave({ type: 'bank', value: parseFloat(bankVal) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-primary" />
            Set Opening Balances
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">
          Override carry-forward opening balances for{' '}
          <span className="font-semibold text-foreground">{moment(date).format('DD MMM YYYY')}</span>.
        </p>
        <div className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label className="text-amber-400 font-semibold">Opening Cash (AED)</Label>
            <Input
              type="number"
              placeholder="0.00"
              value={cashVal}
              onChange={(e) => setCashVal(e.target.value)}
              className="font-mono text-lg"
              autoFocus />
            
          </div>
          <div className="space-y-1.5">
            <Label className="text-teal-400 font-semibold">Opening Bank (AED)</Label>
            <Input
              type="number"
              placeholder="0.00"
              value={bankVal}
              onChange={(e) => setBankVal(e.target.value)}
              className="font-mono text-lg" />
            
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button className="flex-1" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Both'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>);

}

export default function DailyReport() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(moment().format('YYYY-MM-DD'));
  const [movementDialog, setMovementDialog] = useState(false);
  const [openingDialog, setOpeningDialog] = useState(false);
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const reportRef = useRef(null);
  // manualOrder: null = use default chronological sort; array = custom drag order of item keys
  const [manualOrder, setManualOrder] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportFilter, setReportFilter] = useState('all');
  const [bankMovCollapsed, setBankMovCollapsed] = useState(true);
  const [cashMovCollapsed, setCashMovCollapsed] = useState(true);
  const [ledgerCollapsed, setLedgerCollapsed] = useState(true);
  const [txCollapsed, setTxCollapsed] = useState(true);

  const [ledgerViewOpen, setLedgerViewOpen] = useState(false);
  const [txViewOpen, setTxViewOpen] = useState(false);
  const [cashMovViewOpen, setCashMovViewOpen] = useState(false);
  const [snapshotThemeDialog, setSnapshotThemeDialog] = useState(null); // null | 'bank' | 'tx'
  const ledgerContentRef = useRef(null);
  const txContentRef = useRef(null);
  const [handoverDialog, setHandoverDialog] = useState(false);
  const [handoverPerson, setHandoverPerson] = useState('');
  const [handoverAmount, setHandoverAmount] = useState('');
  const [drawerRemaining, setDrawerRemaining] = useState('');
  const [consolidatedFilter, setConsolidatedFilter] = useState('all');
  const [consolidatedCollapsed, setConsolidatedCollapsed] = useState(true);
  const [consolidatedViewOpen, setConsolidatedViewOpen] = useState(false);
  const consolidatedContentRef = useRef(null);

  useEffect(() => {
    if (!snapshotThemeDialog) return;
    const ref = snapshotThemeDialog === 'bank' ? ledgerContentRef.current : snapshotThemeDialog === 'consolidated' ? consolidatedContentRef.current : txContentRef.current;
    const filename = snapshotThemeDialog === 'bank' ? 'bank-ledger' : snapshotThemeDialog === 'consolidated' ? 'consolidated-report' : 'transactions';
    if (ref) captureAndShareSnapshot(ref, filename);
    setSnapshotThemeDialog(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotThemeDialog]);

  const captureAndShareSnapshot = async (targetRef, filename) => {
    const { default: html2canvas } = await import('html2canvas');

    // Clone the element so we can mutate styles without affecting the live DOM
    const clone = targetRef.cloneNode(true);

    // Remove all overflow/height constraints so the full content renders
    clone.querySelectorAll('*').forEach((el) => {
      el.style.overflow = 'visible';
      el.style.maxHeight = 'none';
      el.style.height = 'auto';
    });

    // Apply solid backgrounds and resolve computed colors on the clone
    clone.style.cssText = `
      position: fixed;
      top: 0; left: 0;
      background: #0d1424;
      color: #f1f5f9;
      font-family: Inter, sans-serif;
      width: ${targetRef.offsetWidth}px;
      z-index: -9999;
      pointer-events: none;
      overflow: visible;
      height: auto;
    `;

    // Walk every element and resolve its computed color/background into inline styles
    const live = targetRef.querySelectorAll('*');
    const cloned = clone.querySelectorAll('*');
    live.forEach((el, i) => {
      const cs = window.getComputedStyle(el);
      const c = cloned[i];
      if (!c) return;

      // Remove backdrop-filter (not supported by html2canvas)
      c.style.backdropFilter = 'none';
      c.style.webkitBackdropFilter = 'none';

      // Resolve color
      const color = cs.getPropertyValue('color');
      if (color) c.style.color = color;

      // Resolve background — skip fully transparent ones to preserve transparency where intended
      const bg = cs.getPropertyValue('background-color');
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        c.style.backgroundColor = bg;
      }

      // Resolve border color
      const bc = cs.getPropertyValue('border-top-color');
      if (bc) c.style.borderColor = bc;
    });

    document.body.appendChild(clone);

    // Small delay to let the browser paint the clone
    await new Promise((r) => setTimeout(r, 120));

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#0d1424',
      logging: false,
      windowWidth: clone.scrollWidth,
      windowHeight: clone.scrollHeight,
    });

    document.body.removeChild(clone);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `${filename}-${date}.png`;
    link.href = dataUrl;
    link.click();
    toast({ title: 'Snapshot saved', description: 'Image downloaded successfully.', duration: 3000 });
  };

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500)
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['bankMovements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 500)
  });

  const { data: ledgerEntries = [] } = useQuery({
    queryKey: ['accounting-ledger'],
    queryFn: () => base44.entities.AccountingLedger.list('-entry_date', 5000)
  });

  // Balance adjustments — same query key as Dashboard so cache is shared
  const { data: allAdjustments = [] } = useQuery({
    queryKey: ['balance-adjustments'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-created_date', 500)
  });

  const { data: allPettyExpenses = [] } = useQuery({
    queryKey: ['petty-expenses'],
    queryFn: () => base44.entities.PettyExpense.list('-date', 500)
  });

  // ── Centralized daily balances (same engine as Dashboard) ──
  const legacyDailyBal = useMemo(
    () => computeDailyBalances(transactions, movements, allAdjustments, date),
    [transactions, movements, allAdjustments, date]
  );
  const dailyBal = legacyDailyBal;

  const openingCashBalance = dailyBal.openingCash;
  const openingBankBalance = dailyBal.openingBank;
  const closingCashBalance = dailyBal.closingCash;
  const closingBankBalance2 = dailyBal.closingBank; // renamed to avoid clash with timeline-based closing
  const openingOverride = { cash: dailyBal.cashOverride, bank: dailyBal.bankOverride };

  const saveOpeningOverride = async ({ type, value }) => {
    const tag = `__opening__${date}__`;
    const key = `${tag}${type}`;
    const exist = allAdjustments.find((a) => a.reason?.startsWith(key));
    const payload = {
      balance_type: type, direction: 'credit', amount: value,
      reason: key, balance_before: 0, balance_after: value,
      adjusted_by: user?.full_name || 'Admin', adjusted_by_email: user?.email || '',
      date: new Date().toISOString()
    };
    if (exist) await base44.entities.BalanceAdjustment.update(exist.id, payload);else
    await base44.entities.BalanceAdjustment.create(payload);
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    toast({ title: `Opening ${type} balance saved`, duration: 3000 });
  };

  const addMovement = useMutation({
    mutationFn: async (data) => {
      if (data.type === 'govt_fee_payment') {
        // BankMovementDialog already handles marking TXN as paid, just create the movement
        const mov = await base44.entities.BankMovement.create({
          type: 'govt_fee_payment',
          amount: data.amount,
          description: data.description,
          date: data.date
        });
        return mov;
      }

      if (data.type === 'deposit') {
        const mov = await base44.entities.BankMovement.create({
          type: 'deposit', amount: data.amount, description: data.description, date: data.date
        });
        const stamp = moment(data.date || new Date()).format('YYYYMMDD-HHmmss');
        await base44.entities.Transaction.create({
          date: data.date || new Date().toISOString(),
          auto_ref: `DEP-${stamp}`,
          customer_name: 'Bank Deposit',
          mobile: 'N/A',
          main_category: 'Bank Movement',
          sub_category: 'Deposit',
          service_type: 'Cash to Bank',
          service_display: 'Cash Deposit to Bank',
          reference_number: data.description || '',
          staff: user?.full_name || user?.email || 'Admin',
          service_amount: data.amount,
          received: data.amount,
          bank_amount: data.amount,
          payment_mode: 'Bank',
          status: 'Paid',
          tx_status: 'Done',
          profit: 0,
          is_muted: true,
          notes: 'Muted deposit record — shown in Transactions only, not counted as income or profit'
        });
        return mov;
      }

      if (data.type === 'transfer') {
        const mov = await base44.entities.BankMovement.create({
          type: 'transfer', amount: data.amount, description: data.description, date: data.date
        });
        // BankMovementDialog handles marking linked TXN's govt fee as paid
        return mov;
      }

      if (data.type === 'receiving') {
        const mov = await base44.entities.BankMovement.create({
          type: 'receiving', amount: data.amount, description: data.description, date: data.date
        });
        // If marked as advance, create a Transaction record too
        if (data.is_advance && data.advance_customer_name) {
          const stamp = moment(data.date || new Date()).format('YYYYMMDD-HHmmss');
          await base44.entities.Transaction.create({
            date: data.date || new Date().toISOString(),
            auto_ref: `RCV-${stamp}`,
            customer_name: data.advance_customer_name,
            mobile: data.advance_mobile || 'N/A',
            main_category: 'Bank Receiving',
            sub_category: 'Advance',
            service_type: 'Bank In',
            service_display: 'Receiving — Bank In (Advance)',
            reference_number: data.description || '',
            staff: user?.full_name || user?.email || 'Admin',
            service_amount: data.amount,
            received: data.amount,
            advance_amount: data.amount,
            advance_remaining_amount: data.amount,
            bank_amount: data.amount,
            payment_mode: 'Bank',
            status: 'Advance',
            tx_status: 'Done',
            profit: 0,
            notes: data.advance_notes || data.description || 'Bank Receiving — Advance'
          });
        }
        return mov;
      }

      return await base44.entities.BankMovement.create(data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setManualOrder(null);
      const msgs = {
        govt_fee_payment: `Govt fee paid for ${variables.customer_name}`,
        deposit: 'Deposit recorded',
        transfer: variables.linked_txn_ref ? `Transfer recorded & govt fee marked paid (${variables.linked_txn_ref})` : 'Transfer recorded',
        receiving: variables.is_advance ? `Advance recorded for ${variables.advance_customer_name}` : 'Receiving recorded'
      };
      toast({ title: msgs[variables.type] || 'Bank movement saved', duration: 3000 });
    },
    onError: (err) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  });

  const deleteMovement = useMutation({
    mutationFn: async (mov) => {
      await base44.entities.BankMovement.delete(mov.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      setManualOrder(null);
      toast({ title: 'Movement deleted', duration: 3000 });
    }
  });

  // Helper: get YYYY-MM-DD from a transaction/movement date field safely
  const txDate = (t) => {
    const d = t.date || t.created_date;
    if (!d) return '';
    return moment(d).format('YYYY-MM-DD');
  };

  // Day-scoped data
  const dayTx = useMemo(() => transactions.filter((t) => txDate(t) === date), [transactions, date]);
  const dayMovements = useMemo(() => movements.filter((m) => txDate(m) === date), [movements, date]);

  // Cash on hand for deposit cap = today's closing cash from the centralized engine
  const cashOnHand = closingCashBalance;

  // Day-level aggregates — exclude GOVT_FEE_DEDUCTION from all revenue stats
  const regularDayTx = useMemo(() => dayTx.filter((t) => t.transaction_type !== 'GOVT_FEE_DEDUCTION' && !t.is_muted), [dayTx]);
  const deductionDayTx = useMemo(() => dayTx.filter((t) => t.transaction_type === 'GOVT_FEE_DEDUCTION'), [dayTx]);
  const completed = useMemo(() => regularDayTx.filter((t) => ['Paid', 'Partial'].includes(t.status)), [regularDayTx]);
  const pending = useMemo(() => regularDayTx.filter((t) => t.status === 'Pending'), [regularDayTx]);
  const advances = useMemo(() => regularDayTx.filter((t) => t.status === 'Advance'), [regularDayTx]);
  const profitRows = useMemo(() => regularDayTx.filter((t) => !['Advance', 'Cancelled', 'Refunded'].includes(t.status)), [regularDayTx]);

  const cashReceived = useMemo(() => completed.reduce((s, t) => {
    const collected = t.status === 'Partial' ? t.partial_amount || 0 : t.received || 0;
    if (t.payment_mode === 'Cash') return s + collected;
    if (t.payment_mode === 'Split') return s + (t.cash_amount || 0);
    return s;
  }, 0), [completed]);

  const bankReceived = useMemo(() => completed.reduce((s, t) => {
    const collected = t.status === 'Partial' ? t.partial_amount || 0 : t.received || 0;
    if (t.payment_mode === 'Bank') return s + collected;
    if (t.payment_mode === 'Split') return s + (t.bank_amount || 0);
    return s;
  }, 0), [completed]);

  const totalDeducted = useMemo(() => profitRows.reduce((s, t) => s + (t.deducted || 0), 0), [profitRows]);
  const totalProfit = useMemo(() => profitRows.reduce((s, t) => s + (t.profit ?? Number(t.service_amount || t.received || 0) - (Number(t.deducted || 0) + Number(t.vendor_expense || 0) + Number(t.medical_fee || 0) + Number(t.courier_fee || 0) + Number(t.external_expense || 0) + Number(t.service_expense || 0))), 0), [profitRows]);
  const totalPending = useMemo(() => pending.reduce((s, t) => s + (t.received || 0), 0), [pending]);
  const totalAdvance = useMemo(() => advances.reduce((s, t) => s + (t.received || 0), 0), [advances]);

  const dayDeposits = dailyBal.dayDeposits;
  const dayTransfers = dailyBal.dayTransfers;
  const dayReceiving = dailyBal.dayReceiving;

  // Opening balance adjustment for the selected date
  const todayOpeningAdj = useMemo(() => {
    const tag = `__opening__${date}__bank`;
    return allAdjustments.find((a) => a.reason?.startsWith(tag));
  }, [allAdjustments, date]);

  // Build chronological timeline — transactions + bank movements for live bank running balance.
  // Formula: opening bank - deducted - transfer + receiving + deposit + bank payment received.
  const chronologicalItems = [
  ...regularDayTx.map((t) => ({ _type: 'tx', _key: `tx-${t.id}`, ...t })),
  ...dayMovements.map((m) => ({ _type: 'mov', _key: `mov-${m.id}`, ...m }))].

  map((item) => ({ ...item, _sortKey: getDailySequenceSortKey(item) })).
  sort((a, b) => a._sortKey - b._sortKey);

  // Apply manual order if set
  let timelineItems = chronologicalItems;
  if (manualOrder) {
    const itemMap = {};
    chronologicalItems.forEach((item) => {itemMap[item._key] = item;});
    // Rebuild from manualOrder keys, including any new items not in the order at the end
    const orderedItems = manualOrder.map((k) => itemMap[k]).filter(Boolean);
    const newItems = chronologicalItems.filter((item) => !manualOrder.includes(item._key));
    timelineItems = [...orderedItems, ...newItems];
  }

  // Timeline running balances (for per-row bank column in the table)
  const runningBalances = computeRunningBalances(timelineItems, openingBankBalance);
  const currentBankBalance = runningBalances.length > 0 ? runningBalances[runningBalances.length - 1] : openingBankBalance;
  const timelineRows = useMemo(
    () => timelineItems.map((item, index) => ({ ...item, _bankBal: runningBalances[index] })),
    [timelineItems, runningBalances]
  );
  const filteredTimelineItems = useMemo(() => {
    if (reportFilter === 'transactions') return timelineRows.filter((item) => item._type === 'tx');
    if (reportFilter === 'cash') return timelineRows.filter((item) => item._type === 'tx' && ['Paid', 'Partial'].includes(item.status) && (item.payment_mode === 'Cash' || item.payment_mode === 'Split' && Number(item.cash_amount || 0) > 0));
    if (reportFilter === 'bank') return timelineRows.filter((item) => item._type === 'tx' && ['Paid', 'Partial'].includes(item.status) && (item.payment_mode === 'Bank' || item.payment_mode === 'Split' && Number(item.bank_amount || 0) > 0));
    if (reportFilter === 'profit') return timelineRows.filter((item) => item._type === 'tx' && !['Advance', 'Cancelled', 'Refunded'].includes(item.status));
    if (reportFilter === 'pending') return timelineRows.filter((item) => item._type === 'tx' && item.status === 'Pending');
    if (reportFilter === 'govt') return timelineRows.filter((item) => item._type === 'tx' && Number(item.deducted || 0) > 0);
    if (reportFilter === 'advance') return timelineRows.filter((item) => item._type === 'tx' && item.status === 'Advance');
    return timelineRows;
  }, [timelineRows, reportFilter]);
  const reportFilterLabels = {
    all: 'All Recent Transactions',
    transactions: 'Recent Transactions',
    cash: 'Cash Received Transactions',
    bank: 'Bank Received Transactions',
    profit: 'Profit Transactions',
    pending: 'Pending Transactions',
    govt: 'Govt Fee Transactions',
    advance: 'Advance Transactions'
  };
  const showReport = (filter = 'all') => {
    setReportFilter(filter);
    setTxCollapsed(false);
    // Scroll to the transactions section smoothly
    setTimeout(() => {
      document.getElementById('tx-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };
  // Authoritative closing bank comes from centralized engine (matches Dashboard)
  const closingBankBalance = closingBankBalance2;

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const newItems = Array.from(timelineItems);
    const [removed] = newItems.splice(result.source.index, 1);
    newItems.splice(result.destination.index, 0, removed);
    setManualOrder(newItems.map((i) => i._key));
  };

  // Format number with commas and 2 decimal places
  const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Compute diff string e.g. (+6,220.00) or (-500.00)
  const fmtDiff = (closing, opening) => {
    const diff = closing - opening;
    return diff >= 0 ? `(+${fmt(diff)})` : `(-${fmt(Math.abs(diff))})`;
  };

  const buildReportText = (person, handAmt, drawerAmt) => {
    const DIV = '━━━━━━━━━━━━━━━━━━━';
    // Petty expenses for the selected date
    const dayPetty = allPettyExpenses.filter(e => moment(e.date).format('YYYY-MM-DD') === date);
    const pettyTotal = dayPetty.reduce((s, e) => s + Number(e.amount || 0), 0);
    const pettyCash = dayPetty.filter(e => e.payment_mode === 'Cash').reduce((s, e) => s + Number(e.amount || 0), 0);
    const pettyBank = dayPetty.filter(e => e.payment_mode === 'Bank').reduce((s, e) => s + Number(e.amount || 0), 0);
    // Total bank debit = sum of all Bank Debit (−) entries in the ledger (matches what the table shows)
    const totalBankDebitPaid = timelineRows.reduce((s, item) => {
      if (item._type === 'mov') {
        const cfg = movementTypeConfig[item.type];
        return s + (cfg?.sign < 0 ? Number(item.amount || 0) : 0);
      }
      const govtDebit = item.govt_fee_status === 'Paid' ? Number(item.deducted_paid || item.deducted || 0) : 0;
      return s + govtDebit;
    }, 0);
    // Net profit includes petty expenses
    const netProfit = cashReceived + bankReceived - totalBankDebitPaid - pettyTotal;
    // Closing balances adjusted for petty expenses
    const adjClosingCash = openingCashBalance + cashReceived - pettyCash;
    const adjClosingBank = currentBankBalance;
    return [
    `📊 *Daily Report — ${moment(date).format('D MMM YYYY')}*`,
    DIV,
    `💵 Cash Received: ${fmt(cashReceived)} AED`,
    `🏦 Bank Received: ${fmt(bankReceived)} AED`,
    `🏛 Govt Fees Paid: ${fmt(totalBankDebitPaid)} AED`,
    `⏳ Pending: ${fmt(totalPending)} AED`,
    `📈 Net Profit: ${fmt(netProfit)} AED`,
    `📋 Expenses: ${fmt(pettyTotal)} AED`,
    DIV,
    `💰 Cash: ${fmt(openingCashBalance)} → ${fmt(adjClosingCash)} AED (+${fmt(cashReceived)} -💸${fmt(pettyCash)})`,
    `🏦 Bank: ${fmt(openingBankBalance)} → ${fmt(adjClosingBank)} AED (+${fmt(bankReceived)} -🏛${fmt(totalBankDebitPaid)})`,
    DIV,
    `🤝 Handover: ${fmt(handAmt)} AED → ${person || '—'}`,
    `💼 Drawer Remaining: ${fmt(drawerAmt)} AED`,
    DIV].
    join('\n');
  };

  const openHandoverDialog = () => {
    // Pre-fill handover with closing cash, drawer remaining = 0
    setHandoverAmount(closingCashBalance.toFixed(2));
    setDrawerRemaining('0.00');
    setHandoverPerson('');
    setHandoverDialog(true);
  };

  const sendWhatsAppSnapshot = () => {
    const text = encodeURIComponent(buildReportText(handoverPerson, parseFloat(handoverAmount) || 0, parseFloat(drawerRemaining) || 0));
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const copyReportText = () => {
    const text = buildReportText(handoverPerson, parseFloat(handoverAmount) || 0, parseFloat(drawerRemaining) || 0);
    navigator.clipboard.writeText(text);
    toast({ title: 'Report copied to clipboard', duration: 2000 });
  };




  return (
    <div className="services-professional-bg service-come-in min-h-full p-4 lg:p-6 space-y-6 text-white" ref={reportRef}>
      {/* Header — same style as DLTS Control Hub */}
      <div className="rounded-[2.2rem] border border-white/10 bg-white/[0.055] p-6 shadow-[0_22px_60px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.32em] text-amber-300/80">DLTS Control Hub</p>
          <h1 className="mt-1 text-3xl font-black text-white">Daily Report</h1>
          <p className="mt-1 text-sm text-white/55">Detailed daily business summary</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Input type="date" value={date} onChange={(e) => {setDate(e.target.value);setManualOrder(null);}} className="w-40" />
          <Button variant="outline" size="sm" onClick={() => {setDate(moment().format('YYYY-MM-DD'));setManualOrder(null);}} className="!rounded-full px-4">Today</Button>
          {manualOrder &&
          <Button variant="ghost" size="sm" onClick={() => setManualOrder(null)} className="text-xs text-amber-400 border border-amber-500/30 !rounded-full">
              Reset Order
            </Button>
          }
        </div>
      </div>



      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Opening Bank Balance */}
        <div className="relative group cursor-pointer rounded-[1.4rem] border border-white/10 bg-[#0d1424] overflow-hidden transition-all duration-300 hover:border-teal-400/40 hover:shadow-[0_0_32px_rgba(45,212,191,0.18)]"
        onClick={() => showReport('all')}>
          <div className="absolute inset-0 bg-gradient-to-br from-teal-500/[0.07] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/60 to-transparent opacity-60" />
          <div className="relative z-10 p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-teal-500/30 bg-teal-500/10 shadow-[0_0_18px_rgba(45,212,191,0.25)]">
                <Wallet className="w-4 h-4 text-teal-300" />
              </div>
              {!todayOpeningAdj ?
              <button
                onClick={(e) => {e.stopPropagation();setOpeningDialog(true);}}
                className="shrink-0 w-7 h-7 rounded-full bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/40 flex items-center justify-center text-teal-300 transition-colors"
                title="Set opening balance">
                  <Plus className="w-3.5 h-3.5" />
                </button> :

              <div className="shrink-0 w-7 h-7 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center" title="Set">
                  <span className="text-[9px] text-teal-400 font-bold">✓</span>
                </div>
              }
            </div>
            <p className="text-sm font-bold text-white leading-tight">Opening Bank Balance</p>
            <p className="text-lg font-extrabold font-mono text-teal-300 mt-0.5">{openingBankBalance.toFixed(2)} <span className="text-xs font-normal text-teal-500">AED</span></p>
            <p className="text-[10px] text-white/30 mt-2 font-semibold tracking-widest uppercase">VIEW →</p>
          </div>
        </div>

        {/* Current Bank Balance */}
        <div className="relative group cursor-pointer rounded-[1.4rem] border border-white/10 bg-[#0d1424] overflow-hidden transition-all duration-300 hover:border-cyan-400/40 hover:shadow-[0_0_32px_rgba(34,211,238,0.18)]"
        onClick={() => showReport('all')}>
          <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/[0.07] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent opacity-60" />
          <div className="relative z-10 p-5">
            <div className="mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/10 shadow-[0_0_18px_rgba(34,211,238,0.22)]">
                <Landmark className="w-4 h-4 text-cyan-300" />
              </div>
            </div>
            <p className="text-sm font-bold text-white leading-tight">Current Bank Balance</p>
            <p className="text-lg font-extrabold font-mono text-cyan-300 mt-0.5">{currentBankBalance.toFixed(2)} <span className="text-xs font-normal text-cyan-500">AED</span></p>
            <p className="text-[10px] text-white/30 mt-2 font-semibold tracking-widest uppercase">VIEW →</p>
          </div>
        </div>

        {/* Govt Fees */}
        <div className="relative group cursor-pointer rounded-[1.4rem] border border-white/10 bg-[#0d1424] overflow-hidden transition-all duration-300 hover:border-red-400/40 hover:shadow-[0_0_32px_rgba(248,113,113,0.18)]"
        onClick={() => showReport('govt')}>
          <div className="absolute inset-0 bg-gradient-to-br from-red-500/[0.07] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-400/60 to-transparent opacity-60" />
          <div className="relative z-10 p-5">
            <div className="mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 shadow-[0_0_18px_rgba(248,113,113,0.22)]">
                <TrendingDown className="w-4 h-4 text-red-300" />
              </div>
            </div>
            <p className="text-sm font-bold text-white leading-tight">Govt Fees</p>
            <p className="text-lg font-extrabold font-mono text-red-300 mt-0.5">{totalDeducted.toFixed(2)} <span className="text-xs font-normal text-red-500">AED</span></p>
            <p className="text-[10px] text-white/30 mt-2 font-semibold tracking-widest uppercase">VIEW →</p>
          </div>
        </div>

        {/* Advance */}
        <div className="relative group cursor-pointer rounded-[1.4rem] border border-white/10 bg-[#0d1424] overflow-hidden transition-all duration-300 hover:border-orange-400/40 hover:shadow-[0_0_32px_rgba(251,146,60,0.18)]"
        onClick={() => showReport('advance')}>
          <div className="absolute inset-0 bg-gradient-to-br from-orange-500/[0.07] to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/60 to-transparent opacity-60" />
          <div className="relative z-10 p-5">
            <div className="mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-orange-500/30 bg-orange-500/10 shadow-[0_0_18px_rgba(251,146,60,0.22)]">
                <CircleDollarSign className="w-4 h-4 text-orange-300" />
              </div>
            </div>
            <p className="text-sm font-bold text-white leading-tight">Advance</p>
            <p className="text-lg font-extrabold font-mono text-orange-300 mt-0.5">{totalAdvance.toFixed(2)} <span className="text-xs font-normal text-orange-500">AED</span></p>
            <p className="text-[10px] text-white/30 mt-2 font-semibold tracking-widest uppercase">VIEW →</p>
          </div>
        </div>
      </div>

      {/* Opening Balance Dialog */}
      <OpeningBalanceDialog
        open={openingDialog}
        onOpenChange={setOpeningDialog}
        date={date}
        openingCash={openingCashBalance}
        openingBank={openingBankBalance}
        onSave={saveOpeningOverride} />
      



      {/* Sync indicator */}
      


      




      {/* ── Consolidated Daily Report ── */}
      {(() => {
        // Helper: cash credit from a transaction (cash payments received)
        const getTxCashCredit = (tx) => {
          if (!['Paid','Partial','Advance'].includes(tx.status)) return 0;
          if (tx.payment_mode === 'Cash') return tx.status === 'Advance' ? 0 : Number(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
          if (tx.payment_mode === 'Split') return Number(tx.cash_amount || 0);
          return 0;
        };
        const getTxProfit = (tx) => ['Paid','Partial'].includes(tx.status) ? Number(tx.profit || 0) : 0;

        // Cash movements for this day
        const parseCashMovType = (reason) => {
          if (!reason?.startsWith('__cash_movement__')) return null;
          // format: __cash_movement__cash_in — <description>
          const afterPrefix = reason.slice('__cash_movement__'.length);
          // type is the word before the first space or dash
          return afterPrefix.split(/[\s—]/)[0].trim(); // 'cash_in' | 'cash_out' | 'cash_transfer'
        };
        const parseCashMovDesc = (reason) => {
          if (!reason?.startsWith('__cash_movement__')) return '';
          // format: __cash_movement__cash_in — <description>
          const afterPrefix = reason.slice('__cash_movement__'.length);
          const dashIdx = afterPrefix.indexOf(' — ');
          if (dashIdx === -1) return '';
          return afterPrefix.slice(dashIdx + 3).trim(); // everything after ' — '
        };
        const dayCashMovRows = allAdjustments.filter(a =>
          a.reason?.startsWith('__cash_movement__') &&
          moment(a.date || a.created_date).format('YYYY-MM-DD') === date
        ).map(a => {
          const movType = parseCashMovType(a.reason);
          const desc = parseCashMovDesc(a.reason);
          const cashCredit = movType === 'cash_in' ? Number(a.amount || 0) : 0;
          const cashDebit = movType === 'cash_out' ? Number(a.amount || 0) : 0;
          return { _rowType: 'cash_mov', item: a, movType, desc, cashCredit, cashDebit, credit: 0, debit: 0, profit: 0, bal: 0 };
        });

        // Build consolidated rows — bank movements + transactions + cash movements, sorted by time
        const allConsolidatedRows = [];
        for (const item of timelineRows) {
          if (item._type === 'mov') {
            const cfg = movementTypeConfig[item.type];
            const credit = cfg?.sign > 0 ? Number(item.amount || 0) : 0;
            const debit = cfg?.sign < 0 ? Number(item.amount || 0) : 0;
            allConsolidatedRows.push({ _rowType: 'mov', item, credit, debit, cashCredit: 0, cashDebit: 0, profit: 0, bal: item._bankBal, _sortKey: moment(item.date || item.created_date).valueOf() });
          } else {
            const tx = item;
            const bankCredit = getBankPaymentAmount(tx);
            const govtDebit = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
            allConsolidatedRows.push({ _rowType: 'tx', item: tx, credit: bankCredit, debit: govtDebit, cashCredit: getTxCashCredit(tx), cashDebit: 0, profit: getTxProfit(tx), bal: item._bankBal, _sortKey: moment(item.date || item.created_date).valueOf() });
          }
        }
        // Compute running balance for cash movement rows too
        let cashRunBal = openingBankBalance; // reuse last bank bal as base
        // We compute a separate running cash balance to track balance column
        for (const r of dayCashMovRows) {
         allConsolidatedRows.push({ ...r, _sortKey: moment(r.item.date || r.item.created_date).valueOf() });
        }
        allConsolidatedRows.sort((a, b) => a._sortKey - b._sortKey);
        // Recompute running balance for the full sorted list (bank bal tracks bank movements, cash movs don't affect it)
        let runningBal = openingBankBalance;
        for (const r of allConsolidatedRows) {
         if (r._rowType === 'mov') {
           runningBal = r.bal; // already computed from timelineRows
         } else if (r._rowType === 'tx') {
           runningBal = r.bal;
         }
         // cash_mov rows keep the current bank balance (they don't affect bank)
         if (r._rowType === 'cash_mov') r.bal = runningBal;
        }
        const consolidatedRows = allConsolidatedRows;

        // Tab definitions with filter fn, count, tooltip, showOpening
        const tabDefs = [
          { key: 'all',       label: 'All',              tooltip: 'Show all rows including opening balance',              showOpening: true,  fn: () => true },
          { key: 'cash_rcv',  label: 'Cash Activity',    tooltip: 'Rows with cash credit or debit',                       showOpening: false, fn: (r) => r.cashCredit > 0 || r.cashDebit > 0 },
          { key: 'bank_act',  label: 'Bank Activity',    tooltip: 'Rows with bank credit or debit movement',              showOpening: true,  fn: (r) => r.credit > 0 || r.debit > 0 },
          { key: 'govt_fee',  label: 'Govt Fee Paid',    tooltip: 'Rows where a government fee was deducted from bank',   showOpening: false, fn: (r) => r._rowType === 'tx' && r.debit > 0 },
          { key: 'profit_pos',label: 'Profit > 0',       tooltip: 'Rows where profit is greater than zero',               showOpening: false, fn: (r) => r._rowType === 'tx' && r.profit > 0 },
          { key: 'pending',   label: 'Pending',          tooltip: 'Rows where payment status is Pending',                 showOpening: false, fn: (r) => r._rowType === 'tx' && r.item.status === 'Pending' },
        ];

        const activeTab = tabDefs.find(t => t.key === consolidatedFilter) || tabDefs[0];
        const filteredRows = consolidatedRows.filter(activeTab.fn);
        const showOpeningRow = activeTab.showOpening;

        // Day totals (always full day)
        const dayTotalCashCredit = consolidatedRows.reduce((s, r) => s + (r.cashCredit || 0), 0);
        const dayTotalCashDebit = consolidatedRows.reduce((s, r) => s + (r.cashDebit || 0), 0);
        const dayTotalCredit = consolidatedRows.reduce((s, r) => s + r.credit, 0);
        const dayTotalDebit = consolidatedRows.reduce((s, r) => s + r.debit, 0);
        const dayTotalProfit = consolidatedRows.reduce((s, r) => s + r.profit, 0);

        // Filtered totals
        const filtTotalCashCredit = filteredRows.reduce((s, r) => s + (r.cashCredit || 0), 0);
        const filtTotalCashDebit = filteredRows.reduce((s, r) => s + (r.cashDebit || 0), 0);
        const filtTotalCredit = filteredRows.reduce((s, r) => s + r.credit, 0);
        const filtTotalDebit = filteredRows.reduce((s, r) => s + r.debit, 0);
        const filtTotalProfit = filteredRows.reduce((s, r) => s + r.profit, 0);
        const isFiltered = consolidatedFilter !== 'all';
        const footerLabel = isFiltered ? 'Filtered Totals' : 'Day Totals';
        const footerCashCredit = isFiltered ? filtTotalCashCredit : dayTotalCashCredit;
        const footerCashDebit = isFiltered ? filtTotalCashDebit : dayTotalCashDebit;
        const footerCredit = isFiltered ? filtTotalCredit : dayTotalCredit;
        const footerDebit = isFiltered ? filtTotalDebit : dayTotalDebit;
        const footerProfit = isFiltered ? filtTotalProfit : dayTotalProfit;

        const hasData = todayOpeningAdj || consolidatedRows.length > 0;

        return (
          <div className="relative rounded-[2rem] border border-white/10 bg-[#070b18] overflow-hidden hover:border-teal-200/35">
            <div className="absolute inset-0 bg-gradient-to-br from-teal-300/10 via-cyan-500/6 to-slate-950/20 opacity-100" />
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/60 to-transparent opacity-50" />

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between px-5 py-4 border-b border-teal-500/15">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-teal-500/30 bg-teal-500/10 shadow-[0_0_24px_rgba(45,212,191,0.22)]">
                  <Landmark className="w-4 h-4 text-teal-300" />
                </div>
                <div>
                  <span className="text-base font-black text-white">Consolidated Daily Report</span>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
                    {moment(date).format('DD MMM YYYY')} · {consolidatedRows.length} entries · Cash+ {dayTotalCashCredit.toFixed(2)} · Profit {dayTotalProfit.toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={(e) => { e.stopPropagation(); setConsolidatedViewOpen(true); }} title="View Full Consolidated Report"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-teal-500/30 bg-teal-500/10 text-teal-400 hover:bg-teal-500/20 transition-colors">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); openHandoverDialog(); }} title="Share Daily Report"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors">
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setConsolidatedCollapsed(!consolidatedCollapsed)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-teal-200 hover:bg-white/10">
                  <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !consolidatedCollapsed && 'rotate-180')} />

                </button>
              </div>
            </div>

            {!consolidatedCollapsed && (
              <div className="relative z-10">
                {/* Filter tabs with counts & tooltips */}
                <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-border/30 bg-black/20 overflow-x-auto no-scrollbar">
                  {tabDefs.map(({ key, label, tooltip, fn }) => {
                    const count = consolidatedRows.filter(fn).length;
                    const active = consolidatedFilter === key;
                    return (
                      <button key={key} onClick={() => setConsolidatedFilter(key)} title={tooltip}
                        className={cn('shrink-0 text-[11px] font-semibold px-3 py-1 rounded-full border transition-colors whitespace-nowrap flex items-center gap-1',
                          active ? 'bg-primary text-primary-foreground border-primary' : 'bg-white/5 text-white/50 border-white/10 hover:bg-white/10 hover:text-white/70')}>
                        {label}
                        <span className={cn('text-[9px] font-bold px-1 rounded-full', active ? 'bg-white/20' : 'bg-white/10')}>{count}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Summary strip — shows filtered totals when filter active */}
                {(() => {
                 const stripCashCredit = isFiltered ? filtTotalCashCredit : cashReceived;
                 const stripCashDebit = isFiltered ? filtTotalCashDebit : 0;
                 const stripBank = isFiltered ? filtTotalCredit : bankReceived;
                 const stripPending = isFiltered ? filteredRows.filter(r => r._rowType === 'tx' && r.item.status === 'Pending').reduce((s, r) => s + Number(r.item.received || 0), 0) : totalPending;
                 const stripProfit = isFiltered ? filtTotalProfit : totalProfit;
                 return (
                   <div className="flex items-center gap-3 px-4 py-2 border-b border-border/20 bg-black/10 text-xs flex-wrap">
                     <span className="text-white/30 font-mono">{filteredRows.length}{showOpeningRow ? ' +1 opening' : ''} rows{isFiltered ? ' · filtered' : ''}</span>
                     <span className="h-3 w-px bg-white/10" />
                     <span className="text-emerald-400 font-semibold">Cash+ <span className="font-mono">{stripCashCredit.toFixed(2)}</span></span>
                     {stripCashDebit > 0 && <span className="text-rose-400 font-semibold">Cash− <span className="font-mono">{stripCashDebit.toFixed(2)}</span></span>}
                     <span className="text-cyan-400 font-semibold">Bank <span className="font-mono">{stripBank.toFixed(2)}</span></span>
                     <span className="text-amber-400 font-semibold">Pending <span className="font-mono">{stripPending.toFixed(2)}</span></span>
                     <span className="text-primary font-bold ml-auto">Profit <span className="font-mono">{stripProfit.toFixed(2)}</span></span>
                   </div>
                 );
                })()}

                {!hasData ? (
                  <div className="py-8 text-center">
                    <Landmark className="w-7 h-7 text-white/10 mx-auto mb-2" />
                    <p className="text-xs text-white/25">No data recorded for this day</p>
                  </div>
                ) : filteredRows.length === 0 && !showOpeningRow ? (
                  <div className="py-8 text-center">
                    <FileText className="w-7 h-7 text-white/10 mx-auto mb-2" />
                    <p className="text-xs text-white/25">No {activeTab.label.toLowerCase()} transactions for this day</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto no-scrollbar max-h-[600px] overflow-y-auto">
                    <table className="w-full text-sm border-collapse min-w-[900px]">
                      <thead className="sticky top-0 z-10 bg-[#070b18]">
                        <tr className="bg-[#070b18] border-b border-white/10">
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Time</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-primary/80 whitespace-nowrap">TXN # / Ref #</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Particulars</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Type / Mode</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Status</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-emerald-400/80 whitespace-nowrap">Cash Credit (+)</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-rose-400/80 whitespace-nowrap">Cash Debit (−)</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-cyan-400/80 whitespace-nowrap">Bank Credit (+)</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-red-400/80 whitespace-nowrap">Bank Debit (−)</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-amber-400/80 whitespace-nowrap">Cash Balance</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-cyan-400/60 whitespace-nowrap">Bank Balance</th>
                          <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-primary/80 whitespace-nowrap">Profit</th>
                          </tr>
                          </thead>
                          <tbody>
                          {/* Opening Balance row — pinned only for All & Bank Activity */}
                          {showOpeningRow && (() => {
                          const openingCashBal = openingCashBalance;
                          return (
                          <tr className="border-b border-teal-500/20 bg-teal-900/10">
                            <td className="px-3 py-2.5 font-mono text-[10px] text-white/30">—</td>
                            <td className="px-3 py-2.5 font-mono text-[10px] text-teal-300 font-bold">OPEN-{moment(date).format('YYYYMMDD')}</td>
                            <td className="px-3 py-2.5">
                              <div className="text-xs font-bold text-teal-300">Opening Balances</div>
                              {todayOpeningAdj && <div className="text-[9px] text-teal-600">{todayOpeningAdj.adjusted_by || 'Admin'}</div>}
                            </td>
                            <td className="px-3 py-2.5"><span className="text-[10px] px-2 py-0.5 rounded border border-teal-500/30 bg-teal-500/10 text-teal-400 font-bold">Opening</span></td>
                            <td className="px-3 py-2.5 text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-emerald-400">{openingBankBalance.toFixed(2)}</td>
                            <td className="px-3 py-2.5 text-right text-white/20 text-xs">—</td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-amber-300">{openingCashBal.toFixed(2)}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-teal-300">{openingBankBalance.toFixed(2)}</td>
                            <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                          </tr>
                          );
                          })()}

                        {filteredRows.map((row, i) => {
                          const { _rowType, item, credit, debit, cashCredit, cashDebit, profit, bal } = row;

                          // Cash Movement row
                          if (_rowType === 'cash_mov') {
                            const cashMovTitles = {
                              cash_in:       { label: 'Receiving (Cash In)',  color: 'text-emerald-400' },
                              cash_out:      { label: 'Transfer (Cash—Out)',  color: 'text-red-400'     },
                              cash_transfer: { label: 'Cash Transfer',        color: 'text-amber-400'   },
                            };
                            const cashMovPills = {
                              cash_in:       { text: '↑ Cash In',       cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                              cash_out:      { text: '↓ Cash Out',      cls: 'bg-red-500/10 text-red-400 border-red-500/20'             },
                              cash_transfer: { text: '⇄ Cash Transfer', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20'       },
                            };
                            const titleCfg = cashMovTitles[row.movType] || { label: row.movType, color: 'text-white/60' };
                            const pillCfg  = cashMovPills[row.movType]  || { text: row.movType,  cls: 'bg-white/5 text-white/40 border-white/10' };
                            const txnRefMatch = row.desc?.match(/(TXN-[\w-]+)/i);
                            const txnRef = txnRefMatch?.[1] || null;
                            return (
                              <tr key={item.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                <td className="px-3 py-2.5 font-mono text-[10px] text-white/30 whitespace-nowrap">
                                  {moment(item.date || item.created_date).format('HH:mm')}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-[10px]">
                                  {txnRef
                                    ? <button onClick={() => { navigator.clipboard.writeText(txnRef); toast({ title: 'Copied', duration: 1500 }); }}
                                        className="text-primary/80 hover:text-cyan-400 font-bold font-mono whitespace-nowrap transition-colors">
                                        {txnRef}
                                      </button>
                                    : <span className="text-white/25">—</span>
                                  }
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className={cn('text-xs font-semibold', titleCfg.color)}>{titleCfg.label}</span>
                                  {row.desc && (
                                    <div className="text-[9px] text-white/30">
                                      {row.desc.replace(/(TXN-[\w-]+)/, '').replace(/—\s*$/, '').trim()}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className={cn('text-[10px] px-2 py-0.5 rounded font-bold border', pillCfg.cls)}>{pillCfg.text}</span>
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-white/30 border border-white/10">Movement</span>
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                  {cashCredit > 0 ? <span className="text-emerald-400">{cashCredit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                  {cashDebit > 0 ? <span className="text-red-400">{cashDebit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                                </td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-amber-300/80">{(() => { const net = cashCredit - cashDebit; return (openingCashBalance + net).toFixed(2); })()}</td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                </tr>
                                );
                                }

                                // Bank Movement row
                          if (_rowType === 'mov') {
                            const cfg = movementTypeConfig[item.type];
                            const isCredit = cfg?.sign > 0;
                            return (
                              <tr key={item._key || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                <td className="px-3 py-2.5 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(item.date).format('HH:mm')}</td>
                                <td className="px-3 py-2.5 font-mono text-[10px] text-white/25">—</td>
                                <td className="px-3 py-2.5">
                                  <span className={cn('text-xs font-semibold', cfg?.color)}>{cfg?.label}</span>
                                  {item.description && <div className="text-[9px] text-white/30">{item.description}</div>}
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className={cn('text-[10px] px-2 py-0.5 rounded font-bold border', isCredit ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20')}>
                                    {isCredit ? '↑ Bank In' : '↓ Bank Out'}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5"><span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-white/30 border border-white/10">Movement</span></td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                  {credit > 0 ? <span className="text-emerald-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                  {debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                                </td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                                <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                                </tr>
                                );
                                }

                                // Transaction row
                          const tx = item;
                          const modeTag = debit > 0 && credit === 0 ? 'Govt Fee' : tx.payment_mode;
                          return (
                            <tr key={tx.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.025] transition-colors">
                              <td className="px-3 py-2.5 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(tx.date).format('HH:mm')}</td>
                              <td className="px-3 py-2.5">
                                {tx.auto_ref
                                  ? <button onClick={() => { navigator.clipboard.writeText(tx.auto_ref); toast({ title: 'Copied', duration: 1500 }); }}
                                      className="text-primary/80 hover:text-cyan-400 font-bold text-[10px] font-mono whitespace-nowrap transition-colors">
                                      {tx.auto_ref}
                                    </button>
                                  : <span className="text-white/20 text-[10px] font-mono">—</span>}
                              </td>
                              <td className="px-3 py-2.5 max-w-[200px]">
                                <div className="text-xs font-semibold text-white/90 whitespace-nowrap">{tx.customer_name?.toUpperCase()}</div>
                                <div className="text-[9px] text-white/35">{tx.service_display}</div>
                                {credit > 0 && debit > 0 && (
                                  <div className="flex gap-1 mt-0.5">
                                    <span className="text-[9px] bg-cyan-500/10 text-cyan-400 px-1.5 py-0.5 rounded">Bank +{credit.toFixed(2)}</span>
                                    <span className="text-[9px] bg-red-500/10 text-red-400 px-1.5 py-0.5 rounded">Govt −{debit.toFixed(2)}</span>
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border',
                                  tx.status === 'Advance' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' :
                                  tx.payment_mode === 'Cash' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                  tx.payment_mode === 'Bank' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' :
                                  tx.payment_mode === 'Split' ? 'bg-violet-500/10 text-violet-400 border-violet-500/20' :
                                  'bg-white/5 text-white/40 border-white/10')}>
                                  {tx.status === 'Advance' ? 'Advance' : modeTag}
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border', statusStyles[tx.status])}>{tx.status}</span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                {cashCredit > 0 ? <span className="text-emerald-400">{cashCredit.toFixed(2)}</span> :
                                  tx.status === 'Pending' ? <span className="text-amber-400">{(tx.received || 0).toFixed(2)}</span> :
                                  <span className="text-white/20">—</span>}
                              </td>
                              <td className="px-3 py-2.5 text-right text-white/20 text-[10px]">—</td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                {credit > 0 ? <span className="text-cyan-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                {debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-amber-300/80">
                                {cashCredit > 0 ? (openingCashBalance + cashCredit).toFixed(2) : <span className="text-white/20">—</span>}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                                {profit > 0 ? <span className="text-primary">{profit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                              </td>
                              </tr>
                              );
                              })}

                              </tbody>
                              <tfoot className="sticky bottom-0 z-10">
                                      <tr className="border-t border-white/10 bg-[#070b18]">
                                        <td colSpan={5} className="px-3 py-2.5 text-[10px] font-bold text-white/50 uppercase tracking-wide">{footerLabel}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-emerald-400">{footerCashCredit.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-rose-400">{footerCashDebit.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-cyan-400">{footerCredit.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-red-400">{footerDebit.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-sm font-extrabold text-amber-300">{closingCashBalance.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-sm font-extrabold text-cyan-300">{isFiltered ? (filteredRows.filter(r => r.bal > 0).length > 0 ? filteredRows.filter(r => r.bal > 0).at(-1).bal.toFixed(2) : '—') : currentBankBalance.toFixed(2)}</td>
                                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-primary">{footerProfit.toFixed(2)}</td>
                                      </tr>
                              </tfoot>
                              </table>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Bank Ledger (collapsible) — Bank-only credit/debit + running balance ── */}
      <div className="rounded-[2rem] border border-white/10 bg-[#070b18] overflow-hidden">
         <button type="button" onClick={() => setLedgerCollapsed(!ledgerCollapsed)} className="flex w-full items-center justify-between px-5 py-4 border-b border-white/10 text-left">
           <div className="flex items-center gap-3">
             <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white">
               <Landmark className="w-4 h-4 text-white/70" />
            </div>
            <div>
              <span className="text-base font-black text-white">Bank Ledger</span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
                Bank credits & debits · Real-time balance · {moment(date).format('DD MMM YYYY')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
           <button
             type="button"
             onClick={(e) => {e.stopPropagation();setLedgerViewOpen(true);}}
             title="View Bank Ledger"
             className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 transition-colors">
             <Eye className="h-3.5 w-3.5" />
           </button>
           <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white/50 hover:bg-white/10">
             <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !ledgerCollapsed && 'rotate-180')} />
           </div>
          </div>
          </button>
        {!ledgerCollapsed && (() => {
          // Build bank-only ledger rows
          // Include: opening adj, bank movements (all), transactions with bank credit OR paid govt fee debit
          const bankLedgerRows = [];
          // Opening balance row
          if (todayOpeningAdj) {
            bankLedgerRows.push({ _rowType: 'opening', item: todayOpeningAdj, bal: openingBankBalance });
          }
          // Process timelineRows in order, tracking running balance
          let runBal = openingBankBalance;
          for (const item of timelineRows) {
            if (item._type === 'mov') {
              const cfg = movementTypeConfig[item.type];
              const credit = cfg?.sign > 0 ? Number(item.amount || 0) : 0;
              const debit = cfg?.sign < 0 ? Number(item.amount || 0) : 0;
              runBal = item._bankBal;
              bankLedgerRows.push({ _rowType: 'mov', item, credit, debit, bal: runBal });
            } else {
              // Transaction — only include if it has bank credit or bank debit (govt fee paid)
              const tx = item;
              const bankCredit = getBankPaymentAmount(tx);
              const govtDebit = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
              runBal = item._bankBal;
              if (bankCredit > 0 || govtDebit > 0) {
                bankLedgerRows.push({ _rowType: 'tx', item: tx, credit: bankCredit, debit: govtDebit, bal: runBal });
              }
            }
          }
          const totalBankCredit = bankLedgerRows.filter((r) => r._rowType !== 'opening').reduce((s, r) => s + (r.credit || 0), 0);
          const totalBankDebit = bankLedgerRows.filter((r) => r._rowType !== 'opening').reduce((s, r) => s + (r.debit || 0), 0);
          return (
            <div className="relative z-10 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-white/[0.03] border-b border-white/10">
                   <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50 whitespace-nowrap">Time</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50 whitespace-nowrap">Ref #</th>
                     <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50 whitespace-nowrap">Particulars</th>
                     <th className="text-[10px] font-bold uppercase px-3 py-2 text-right text-white/50 whitespace-nowrap">Bank Credit (+)</th>
                     <th className="text-[10px] font-bold uppercase px-3 py-2 text-right text-white/50 whitespace-nowrap">Bank Debit (−)</th>
                     <th className="text-[10px] font-bold uppercase px-3 py-2 text-right text-white/50 whitespace-nowrap">Bank Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Opening balance */}
                  <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                    <td className="px-3 py-2 font-mono text-[10px] text-white/30 whitespace-nowrap">—</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-white/60 whitespace-nowrap">OPEN-{moment(date).format('YYYYMMDD')}</td>
                    <td className="px-3 py-2">
                      <span className="text-xs font-bold text-white/70">Opening Bank Balance</span>
                      {todayOpeningAdj && <div className="text-[9px] text-white/30">{todayOpeningAdj.adjusted_by || 'Admin'}</div>}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-bold text-emerald-400">{openingBankBalance.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right text-white/20 text-xs">—</td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/80">{openingBankBalance.toFixed(2)}</td>
                  </tr>

                  {bankLedgerRows.filter((r) => r._rowType !== 'opening').map((row, i) => {
                    const { _rowType, item, credit, debit, bal } = row;
                    if (_rowType === 'mov') {
                      const cfg = movementTypeConfig[item.type];
                      return (
                        <tr key={item._key || i} className="border-b border-border/20 hover:bg-white/[0.02]">
                          <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground whitespace-nowrap">{moment(item.date).format('HH:mm')}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground/40">—</td>
                          <td className="px-3 py-2">
                            <span className={cn('text-xs font-semibold', cfg?.color)}>{cfg?.label}</span>
                            {item.description && <div className="text-[9px] text-muted-foreground">{item.description}</div>}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                            {credit > 0 ? <span className="text-emerald-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                            {debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                        </tr>);

                    }
                    // tx row
                    const tx = item;
                    const label = debit > 0 && credit === 0 ? 'Govt Fee Paid' : tx.payment_mode;
                    return (
                      <tr key={tx.id || i} className="border-b border-border/20 hover:bg-white/[0.02]">
                        <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground whitespace-nowrap">{moment(tx.date).format('HH:mm')}</td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-[10px] text-primary font-bold whitespace-nowrap">{tx.auto_ref || '—'}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-xs font-semibold text-white">{tx.customer_name}</div>
                          <div className="text-[9px] text-muted-foreground">
                            {tx.service_display} ·{' '}
                            <span className={cn(
                              credit > 0 && debit === 0 ? 'text-emerald-400' :
                              debit > 0 && credit === 0 ? 'text-red-400' : 'text-cyan-400'
                            )}>{label}</span>
                            {' · '}
                            <span className={cn(tx.status === 'Paid' ? 'text-emerald-400' : tx.status === 'Pending' ? 'text-amber-400' : 'text-blue-400')}>{tx.status}</span>
                          </div>
                          {credit > 0 && debit > 0 &&
                          <div className="flex gap-1 mt-0.5">
                              <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded">Bank In +{credit.toFixed(2)}</span>
                              <span className="text-[9px] bg-red-500/10 text-red-400 px-1.5 py-0.5 rounded">Govt Fee −{debit.toFixed(2)}</span>
                            </div>
                          }
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                           {credit > 0 ? <span className="text-emerald-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                         </td>
                         <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                           {debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}
                         </td>
                         <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                      </tr>);

                  })}

                  </tbody>
                  <tfoot className="sticky bottom-0 z-10">
                    <tr className="border-t border-white/10 bg-[#070b18]">
                      <td colSpan={3} className="px-3 py-2 text-[10px] font-bold text-white/50 uppercase tracking-wide">Day Totals</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-emerald-400">{totalBankCredit.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-red-400">{totalBankDebit.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/80">{currentBankBalance.toFixed(2)}</td>
                    </tr>
                  </tfoot>
                  </table>
                  </div>);

        })()}
      </div>

      {/* ── Cash Movements (collapsible) ── */}
      {(() => {
        const dayCashMovs = allAdjustments.filter(a =>
          a.reason?.startsWith('__cash_movement__') &&
          moment(a.date || a.created_date).format('YYYY-MM-DD') === date
        );
        const parseCashMov = (a) => {
          // reason format: __cash_movement__cash_in__<description> etc.
          const raw = a.reason || '';
          const parts = raw.replace('__cash_movement__', '').split('__');
          const movType = parts[0]; // cash_in | cash_out | cash_transfer
          const desc = parts.slice(1).join(' ').trim() || a.adjusted_by || '';
          return { movType, desc };
        };
        const totalIn = dayCashMovs.filter(a => parseCashMov(a).movType === 'cash_in').reduce((s, a) => s + Number(a.amount || 0), 0);
        const totalOut = dayCashMovs.filter(a => parseCashMov(a).movType === 'cash_out').reduce((s, a) => s + Number(a.amount || 0), 0);
        const netCash = totalIn - totalOut;
        const movLabels = { cash_in: 'Cash In', cash_out: 'Cash Out', cash_transfer: 'Cash Transfer' };
        const movColors = { cash_in: 'text-emerald-400', cash_out: 'text-rose-400', cash_transfer: 'text-amber-400' };
        const badgeColors = {
          cash_in: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
          cash_out: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
          cash_transfer: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        };
        return (
          <div className="rounded-[2rem] border border-white/10 bg-[#070b18] overflow-hidden">
            <div className="flex w-full items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10">
                  <Wallet className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <span className="text-base font-black text-white">Cash Movements</span>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
                    {dayCashMovs.length} entries · In {totalIn.toFixed(2)} · Out {totalOut.toFixed(2)} · Net {netCash >= 0 ? '+' : ''}{netCash.toFixed(2)} · {moment(date).format('DD MMM YYYY')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCashMovViewOpen(true)}
                  title="View Cash Movements"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCashMovCollapsed(!cashMovCollapsed)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white/50 hover:bg-white/10">
                  <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !cashMovCollapsed && 'rotate-180')} />
                </button>
              </div>
              </div>
            {!cashMovCollapsed && (
              <div className="relative z-10 overflow-x-auto">
                {dayCashMovs.length === 0 ? (
                  <div className="py-8 text-center">
                    <Wallet className="w-7 h-7 text-white/10 mx-auto mb-2" />
                    <p className="text-xs text-white/25">No cash movements recorded for this day</p>
                  </div>
                ) : (
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-white/[0.03] border-b border-white/10">
                        <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50">Time</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50">Type</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2 text-left text-white/50">Description</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2 text-right text-emerald-400/80">Cash In (+)</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2 text-right text-rose-400/80">Cash Out (−)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayCashMovs.map((a, i) => {
                        const { movType, desc } = parseCashMov(a);
                        const isIn = movType === 'cash_in';
                        const isOut = movType === 'cash_out';
                        return (
                          <tr key={a.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="px-3 py-2 font-mono text-[10px] text-white/30 whitespace-nowrap">
                              {moment(a.date || a.created_date).format('HH:mm')}
                            </td>
                            <td className="px-3 py-2">
                              <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', badgeColors[movType] || 'bg-white/5 text-white/40 border-white/10')}>
                                {movLabels[movType] || movType}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-white/60">{desc || '—'}</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                              {isIn ? <span className="text-emerald-400">{Number(a.amount || 0).toFixed(2)}</span> : <span className="text-white/20">—</span>}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                              {isOut ? <span className="text-rose-400">{Number(a.amount || 0).toFixed(2)}</span> : <span className="text-white/20">—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="sticky bottom-0 z-10">
                      <tr className="border-t border-white/10 bg-[#070b18]">
                        <td colSpan={3} className="px-3 py-2 text-[10px] font-bold text-white/50 uppercase">
                          Net Cash Movement
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold text-emerald-400">{totalIn.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold">
                          <span className={cn('font-mono text-xs font-bold', netCash >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                            Net {netCash >= 0 ? '+' : ''}{netCash.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Recent Transactions — inline collapsible ── */}
      <div id="tx-section" className="rounded-[2rem] border border-white/10 bg-[#070b18] overflow-hidden">

        {/* Header */}
        <button
          type="button"
          onClick={() => setTxCollapsed(!txCollapsed)}
          className="relative z-10 flex w-full items-center justify-between px-5 py-4 border-b border-white/10 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white">
              <FileText className="w-4 h-4 text-white/70" />
            </div>
            <div>
              <span className="text-base font-black text-white">Recent Transactions</span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
                {regularDayTx.length} entries · {moment(date).format('DD MMM YYYY')}
                {cashReceived > 0 && ` · 💵 ${cashReceived.toFixed(2)}`}
                {bankReceived > 0 && ` · 🏦 ${bankReceived.toFixed(2)}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {manualOrder && !txCollapsed &&
            <button
              type="button"
              onClick={(e) => {e.stopPropagation();setManualOrder(null);}}
              className="text-[10px] text-amber-400 border border-amber-500/30 rounded-full px-2 py-0.5 hover:bg-amber-500/10">
                Reset
              </button>
            }
            <button
              type="button"
              onClick={(e) => {e.stopPropagation();setTxViewOpen(true);}}
              title="View Transactions"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 transition-colors">
              <Eye className="h-3.5 w-3.5" />
            </button>

            
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white/50 hover:bg-white/10">
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !txCollapsed && 'rotate-180')} />
            </div>
          </div>
        </button>

        {!txCollapsed &&
        <div className="relative z-10">
            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-border/30 bg-black/20 overflow-x-auto no-scrollbar">
              {Object.entries(reportFilterLabels).map(([key, label]) =>
            <button
              key={key}
              onClick={() => setReportFilter(key)}
              className={cn(
                'shrink-0 text-[11px] font-semibold px-3 py-1 rounded-full border transition-colors whitespace-nowrap',
                reportFilter === key ?
                'bg-primary text-primary-foreground border-primary' :
                'bg-white/5 text-white/50 border-white/10 hover:bg-white/10 hover:text-white/70'
              )}>
                  {label.replace(' Transactions', '').replace('All Recent ', 'All')}
                </button>
            )}
            </div>

            {/* Summary Row */}
            <div className="flex items-center gap-3 px-4 py-2 border-b border-border/20 bg-black/10 text-xs flex-wrap">
              <span className="text-white/30 font-mono">{filteredTimelineItems.length} rows</span>
              <span className="h-3 w-px bg-white/10" />
              <span className="text-emerald-400 font-semibold">Cash <span className="font-mono">{cashReceived.toFixed(2)}</span></span>
              <span className="text-cyan-400 font-semibold">Bank <span className="font-mono">{bankReceived.toFixed(2)}</span></span>
              <span className="text-amber-400 font-semibold">Pending <span className="font-mono">{totalPending.toFixed(2)}</span></span>
              <span className="text-primary font-bold ml-auto">Profit <span className="font-mono">{totalProfit.toFixed(2)}</span></span>
            </div>

            {/* Table */}
            <div className="overflow-x-auto no-scrollbar max-h-[600px] overflow-y-auto">
            {filteredTimelineItems.length === 0 && !(todayOpeningAdj && reportFilter === 'all') ?
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <FileText className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">No transactions found</p>
              </div> :

            <table className="w-full text-sm border-collapse min-w-[700px]">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#070b18] border-b border-white/10">
                    <th className="w-6 px-2 py-2.5"></th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-primary/80 tracking-wider">TXN #</th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-white/40 tracking-wider">Time</th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-white/40 tracking-wider">Customer / Service</th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-white/40 tracking-wider">Staff</th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-white/40 tracking-wider">Mode</th>
                    <th className="text-[10px] font-bold uppercase whitespace-nowrap px-3 py-2.5 text-left text-white/40 tracking-wider">Status</th>
                    <th className="text-[10px] font-bold uppercase text-right whitespace-nowrap px-3 py-2.5 text-emerald-400/80 tracking-wider">Amount</th>
                    <th className="text-[10px] font-bold uppercase text-right whitespace-nowrap px-3 py-2.5 text-primary/80 tracking-wider">Profit</th>
                  </tr>
                </thead>
                {/* Opening Balance row */}
                {todayOpeningAdj && reportFilter === 'all' &&
              <tbody>
                    <tr className="bg-teal-900/20 border-b border-teal-500/20">
                      <td className="px-2 py-2.5 w-6"></td>
                      <td className="px-3 py-2.5"><span className="text-[10px] font-mono font-bold text-teal-300">{todayOpeningAdj.ref || `OPEN-${moment(date).format('YYYYMMDD')}`}</span></td>
                      <td className="px-3 py-2.5 text-xs font-mono text-teal-400/70 whitespace-nowrap">{moment(todayOpeningAdj.date || date).format('HH:mm')}</td>
                      <td className="px-3 py-2.5">
                        <div className="text-xs font-bold text-teal-300">Opening Bank Balance</div>
                        <div className="text-[10px] text-teal-600">{todayOpeningAdj.adjusted_by || 'Admin'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-teal-600">—</td>
                      <td className="px-3 py-2.5"><span className="text-[10px] px-2 py-0.5 rounded border border-teal-500/30 bg-teal-500/10 text-teal-400 font-bold">Opening</span></td>
                      <td className="px-3 py-2.5"><span className="text-[10px] px-2 py-0.5 rounded bg-teal-500/10 text-teal-400 border border-teal-500/20">—</span></td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm font-bold text-teal-300">{(todayOpeningAdj.amount || 0).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-white/20">—</td>
                    </tr>
                  </tbody>
              }
                <DragDropContext onDragEnd={handleDragEnd}>
                  <Droppable droppableId="daily-report-rows">
                    {(provided) =>
                  <tbody ref={provided.innerRef} {...provided.droppableProps}>
                        {filteredTimelineItems.map((item, index) => {
                      const bankBal = item._bankBal;
                      return (
                        <Draggable key={item._key} draggableId={item._key} index={index}>
                              {(provided, snapshot) => {
                            if (item._type === 'mov') {
                              const cfg = movementTypeConfig[item.type];
                              const Icon = cfg.icon;
                              const isCredit = cfg.sign > 0;
                              return (
                                <tr
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  className={cn('border-b border-white/[0.04]', isCredit ? 'bg-emerald-500/[0.03]' : 'bg-red-500/[0.03]', snapshot.isDragging && 'opacity-80 shadow-lg')}>
                                       <td className="px-2 py-2.5 w-6">
                                         <div {...provided.dragHandleProps} className="cursor-grab text-white/20 hover:text-white/50">
                                           <GripVertical className="w-3 h-3" />
                                         </div>
                                       </td>
                                       <td className="px-3 py-2.5 text-[10px] text-white/25 font-mono">—</td>
                                       <td className="px-3 py-2.5 font-mono text-xs text-white/40 whitespace-nowrap">{moment(item.date).format('HH:mm')}</td>
                                       <td className="px-3 py-2.5">
                                         <div className="flex items-center gap-2">
                                           <Icon className={cn('w-3.5 h-3.5 shrink-0', cfg.color)} />
                                           <div>
                                             <div className={cn('text-xs font-semibold', cfg.color)}>{cfg.label}</div>
                                             {item.description && <div className="text-[10px] text-white/30">{item.description}</div>}
                                           </div>
                                         </div>
                                       </td>
                                       <td className="px-3 py-2.5 text-xs text-white/25">—</td>
                                       <td className="px-3 py-2.5">
                                         <span className={cn('text-[10px] px-2 py-0.5 rounded font-bold border', isCredit ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20')}>
                                           {isCredit ? '↑ In' : '↓ Out'}
                                         </span>
                                       </td>
                                       <td className="px-3 py-2.5">
                                         <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-white/30 border border-white/10">Movement</span>
                                       </td>
                                       <td className={cn('px-3 py-2.5 text-right font-mono text-sm font-bold', isCredit ? 'text-emerald-400' : 'text-red-400')}>
                                         {isCredit ? '+' : '−'}{item.amount.toFixed(2)}
                                       </td>
                                       <td className="px-3 py-2.5 text-right text-white/20 text-xs font-mono">—</td>
                                     </tr>);

                            }

                            const tx = item;
                            const isPaid = ['Paid', 'Partial'].includes(tx.status);
                            const isAdvanceTx = tx.status === 'Advance';
                            const txRowIndex = timelineItems.slice(0, index + 1).filter((i) => i._type === 'tx').length;
                            const cashCreditAmt = (() => {
                              if (!['Paid', 'Partial', 'Advance'].includes(tx.status)) return 0;
                              if (tx.payment_mode === 'Cash') return isAdvanceTx ? 0 : Number(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
                              if (tx.payment_mode === 'Split') return Number(tx.cash_amount || 0);
                              return 0;
                            })();
                            const bankCreditAmt = (() => {
                              if (!['Paid', 'Partial', 'Advance'].includes(tx.status)) return 0;
                              if (tx.payment_mode === 'Bank') return Number(isAdvanceTx ? tx.advance_amount || tx.received || 0 : tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
                              if (tx.payment_mode === 'Split') return Number(tx.bank_amount || 0);
                              return 0;
                            })();
                            const govtFeeDebitAmt = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
                            const creditNote = [
                            cashCreditAmt > 0 ? `Cash +${cashCreditAmt.toFixed(2)}` : '',
                            bankCreditAmt > 0 ? `Bank +${bankCreditAmt.toFixed(2)}` : ''].
                            filter(Boolean).join(' | ');
                            const debitNote = govtFeeDebitAmt > 0 ? `Govt Fee −${govtFeeDebitAmt.toFixed(2)}` : '';
                            const totalCredit = cashCreditAmt + bankCreditAmt;

                            return (
                              <tr
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={cn(
                                  'border-b border-white/[0.04] hover:bg-white/[0.025] transition-colors',
                                  snapshot.isDragging && 'opacity-80 shadow-lg bg-card'
                                )}>
                                    <td className="px-2 py-2.5 w-6">
                                      <div {...provided.dragHandleProps} className="cursor-grab text-white/20 hover:text-white/50">
                                        <GripVertical className="w-3 h-3" />
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      {tx.auto_ref ?
                                  <button
                                    onClick={() => {navigator.clipboard.writeText(tx.auto_ref);toast({ title: `Copied`, duration: 1500 });}}
                                    className="text-primary/80 hover:text-cyan-400 font-bold text-[10px] font-mono whitespace-nowrap transition-colors">
                                          {tx.auto_ref}
                                        </button> :
                                  <span className="text-white/20 text-[10px] font-mono">—</span>}
                                    </td>
                                    <td className="text-[11px] font-mono whitespace-nowrap px-3 py-2.5 text-white/40">{moment(tx.date).format('HH:mm')}</td>
                                    <td className="px-3 py-2.5 max-w-[200px]">
                                      <div className="text-xs font-semibold text-white/90 whitespace-nowrap">{tx.customer_name?.toUpperCase()}</div>
                                      <div className="text-[10px] text-white/35 mt-0.5">{tx.service_display}</div>
                                      {tx.reference_number && <div className="text-blue-400/70 font-mono text-[10px]">#{tx.reference_number}</div>}
                                      {tx.notes && <div className="text-amber-400/70 text-[10px] italic">{tx.notes}</div>}
                                    </td>
                                    <td className="text-[11px] px-3 py-2.5 text-white/40 whitespace-nowrap">{tx.staff || '—'}</td>
                                    <td className="px-3 py-2.5">
                                      <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border',
                                    tx.status === 'Advance' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' :
                                    tx.payment_mode === 'Cash' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                    tx.payment_mode === 'Bank' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' :
                                    tx.payment_mode === 'Split' ? 'bg-violet-500/10 text-violet-400 border-violet-500/20' :
                                    'bg-white/5 text-white/40 border-white/10'
                                    )}>{tx.status === 'Advance' ? 'Advance' : tx.payment_mode}</span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border', statusStyles[tx.status])}>{tx.status}</span>
                                    </td>
                                    <td className="px-3 py-2.5 text-right font-mono text-sm font-bold">
                                      {totalCredit > 0 ?
                                  <span className="text-emerald-400">{totalCredit.toFixed(2)}</span> :
                                  tx.status === 'Pending' ?
                                  <span className="text-amber-400">{(tx.received || 0).toFixed(2)}</span> :
                                  <span className="text-white/20">—</span>
                                  }
                                    </td>
                                    <td className={cn('text-right font-mono text-sm font-semibold px-3 py-2.5 whitespace-nowrap', isPaid ? 'text-emerald-400' : 'text-white/20')}>
                                      {isPaid ? (tx.profit || 0).toFixed(2) : '—'}
                                    </td>
                                  </tr>);

                          }}
                            </Draggable>);

                    })}
                        {provided.placeholder}
                      </tbody>
                  }
                  </Droppable>
                </DragDropContext>
              </table>
            }
            </div>
          </div>
        }
      </div>

      {/* Govt Fee Deductions section */}
      {deductionDayTx.length > 0 &&
      <div className="rounded-lg border border-slate-700/50 overflow-hidden hidden">
          <div className="px-4 py-2.5 bg-slate-800/60 border-b border-slate-700/50 flex items-center gap-2">
            <Banknote className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold text-slate-300">Govt Fee Deductions — {moment(date).format('MMMM D, YYYY')}</span>
            <span className="ml-auto text-xs text-slate-500">{deductionDayTx.length} deduction{deductionDayTx.length > 1 ? 's' : ''}</span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-900/60 border-b border-slate-700/50 text-[10px] font-bold uppercase text-slate-500">
                <th className="px-3 py-2 text-left">Ref</th>
                <th className="px-3 py-2 text-left">Linked TXN</th>
                <th className="px-3 py-2 text-left">Description</th>
                <th className="px-3 py-2 text-right">Bank Deducted</th>
                <th className="px-3 py-2 text-left">Time</th>
              </tr>
            </thead>
            <tbody>
              {deductionDayTx.map((tx) =>
            <tr key={tx.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500 italic">{tx.auto_ref}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{tx.linked_txn_ref || '—'}</td>
                  <td className="px-3 py-2 text-xs text-slate-500 italic">{tx.service_display}</td>
                  <td className="px-3 py-2 text-right font-mono text-sm font-bold text-red-500">−{(tx.bank_deduction_amount || 0).toFixed(2)} AED</td>
                  <td className="px-3 py-2 text-xs text-slate-600 font-mono">{moment(tx.date).format('HH:mm')}</td>
                </tr>
            )}
              <tr className="bg-slate-900/40 border-t-2 border-slate-700">
                <td colSpan={3} className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase">Total Deducted from Bank</td>
                <td className="px-3 py-2 text-right font-mono text-base font-bold text-red-400">
                  −{deductionDayTx.reduce((s, t) => s + (t.bank_deduction_amount || 0), 0).toFixed(2)} AED
                </td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      }

      {/* ── Consolidated Daily Report View Modal ── */}
      <Dialog open={consolidatedViewOpen} onOpenChange={setConsolidatedViewOpen}>
        <DialogContent className="!max-w-5xl w-[97vw] max-h-[90vh] flex flex-col bg-[#0d1424]/95 border border-teal-500/20 text-white backdrop-blur-2xl p-0 gap-0 !rounded-2xl overflow-hidden">
          <div ref={consolidatedContentRef} className="flex flex-col" style={{ background: '#0d1424' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-teal-500/15 shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-500/15 border border-teal-500/30">
                  <Landmark className="w-4 h-4 text-teal-400" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Consolidated Daily Report</h3>
                  <p className="text-[10px] text-white/40">{moment(date).format('DD MMM YYYY')} · Cash {cashReceived.toFixed(2)} · Bank {bankReceived.toFixed(2)} · Profit {totalProfit.toFixed(2)} AED</p>
                </div>
              </div>
              <div className="flex items-center gap-3 mr-8">
                <span className="text-emerald-400 text-xs">Cash <span className="font-mono font-bold">{cashReceived.toFixed(2)}</span></span>
                <span className="text-cyan-400 text-xs">Bank <span className="font-mono font-bold">{bankReceived.toFixed(2)}</span></span>
                <span className="text-amber-400 text-xs">Pending <span className="font-mono font-bold">{totalPending.toFixed(2)}</span></span>
                <span className="text-primary text-xs">Profit <span className="font-mono font-bold">{totalProfit.toFixed(2)}</span></span>
                <button onClick={() => setSnapshotThemeDialog('consolidated')} title="Download Snapshot"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors">
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="overflow-auto" style={{ maxHeight: '75vh' }}>
              <table className="w-full text-sm border-collapse min-w-[900px]">
                <thead className="sticky top-0 bg-[#070b18] z-10">
                  <tr className="border-b border-white/10">
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Time</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-primary/80 whitespace-nowrap">TXN # / Ref #</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Particulars</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Type / Mode</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40 whitespace-nowrap">Status</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-emerald-400/80 whitespace-nowrap">Cash Credit (+)</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-rose-400/80 whitespace-nowrap">Cash Debit (−)</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-cyan-400/80 whitespace-nowrap">Bank Credit (+)</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-red-400/80 whitespace-nowrap">Bank Debit (−)</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-white/40 whitespace-nowrap">Balance</th>
                    <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-primary/80 whitespace-nowrap">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Opening row */}
                  {todayOpeningAdj && (
                    <tr className="border-b border-teal-500/20 bg-teal-900/10">
                      <td className="px-3 py-2 font-mono text-[10px] text-white/30">—</td>
                      <td className="px-3 py-2 font-mono text-[10px] text-teal-300 font-bold">OPEN-{moment(date).format('YYYYMMDD')}</td>
                      <td className="px-3 py-2"><div className="text-xs font-bold text-teal-300">Opening Bank Balance</div><div className="text-[9px] text-teal-600">{todayOpeningAdj.adjusted_by || 'Admin'}</div></td>
                      <td className="px-3 py-2"><span className="text-[10px] px-2 py-0.5 rounded border border-teal-500/30 bg-teal-500/10 text-teal-400 font-bold">Opening</span></td>
                      <td className="px-3 py-2 text-white/20 text-[10px]">—</td>
                      <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                      <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-emerald-400">{openingBankBalance.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-white/20 text-xs">—</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-teal-300">{openingBankBalance.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                    </tr>
                  )}
                  {(() => {
                    // Build full modal rows: bank movs + transactions + cash movs, sorted
                    const modalRows = [];
                    for (const item of timelineRows) {
                      if (item._type === 'mov') {
                        modalRows.push({ _rowType: 'mov', item, _sortKey: moment(item.date || item.created_date).valueOf() });
                      } else {
                        modalRows.push({ _rowType: 'tx', item, _sortKey: moment(item.date || item.created_date).valueOf() });
                      }
                    }
                    const parseCashMovTypeM = (reason) => reason?.startsWith('__cash_movement__') ? reason.replace('__cash_movement__', '').split('__')[0] : null;
                    const parseCashMovDescM = (reason) => reason?.startsWith('__cash_movement__') ? reason.replace('__cash_movement__', '').split('__').slice(1).join(' ').trim() : '';
                    const dayCashMovsModal = allAdjustments.filter(a => a.reason?.startsWith('__cash_movement__') && moment(a.date || a.created_date).format('YYYY-MM-DD') === date);
                    for (const a of dayCashMovsModal) {
                      const movType = parseCashMovTypeM(a.reason);
                      modalRows.push({ _rowType: 'cash_mov', item: a, movType, desc: parseCashMovDescM(a.reason), cashCredit: movType === 'cash_in' ? Number(a.amount||0) : 0, cashDebit: movType === 'cash_out' || movType === 'cash_transfer' ? Number(a.amount||0) : 0, _sortKey: moment(a.date || a.created_date).valueOf() });
                    }
                    modalRows.sort((a, b) => a._sortKey - b._sortKey);
                    // Compute running bank bal for modal rows
                    let modalRunBal = openingBankBalance;
                    for (const r of modalRows) {
                      if (r._rowType === 'mov') modalRunBal = r.item._bankBal;
                      else if (r._rowType === 'tx') modalRunBal = r.item._bankBal;
                      r.bal = modalRunBal;
                    }
                    const cashMovTitlesM = { cash_in: { label: 'Cash In (Received)', color: 'text-emerald-400' }, cash_out: { label: 'Cash Out (Paid)', color: 'text-red-400' }, cash_transfer: { label: 'Cash Transfer', color: 'text-amber-400' } };
                    const cashMovPillsM = { cash_in: { text: '↑ Cash In', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' }, cash_out: { text: '↓ Cash Out', cls: 'bg-red-500/10 text-red-400 border-red-500/20' }, cash_transfer: { text: '⇄ Cash Transfer', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' } };
                    return modalRows.map((row, i) => {
                      const { _rowType, item, bal } = row;
                      if (_rowType === 'cash_mov') {
                        const titleCfg = cashMovTitlesM[row.movType] || { label: row.movType, color: 'text-white/60' };
                        const pillCfg = cashMovPillsM[row.movType] || { text: row.movType, cls: 'bg-white/5 text-white/40 border-white/10' };
                        return (
                          <tr key={item.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="px-3 py-2 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(item.date || item.created_date).format('HH:mm')}</td>
                            <td className="px-3 py-2 font-mono text-[10px] text-white/25">—</td>
                            <td className="px-3 py-2"><span className={cn('text-xs font-semibold', titleCfg.color)}>{titleCfg.label}</span>{row.desc && <div className="text-[9px] text-white/30">{row.desc}</div>}</td>
                            <td className="px-3 py-2"><span className={cn('text-[10px] px-2 py-0.5 rounded font-bold border', pillCfg.cls)}>{pillCfg.text}</span></td>
                            <td className="px-3 py-2"><span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-white/30 border border-white/10">Movement</span></td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">{row.cashCredit > 0 ? <span className="text-emerald-400">{row.cashCredit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">{row.cashDebit > 0 ? <span className="text-red-400">{row.cashDebit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                          </tr>
                        );
                      }
                      if (_rowType === 'mov') {
                        const cfg = movementTypeConfig[item.type];
                        const isCredit = cfg?.sign > 0;
                        const credit = isCredit ? Number(item.amount || 0) : 0;
                        const debit = !isCredit ? Number(item.amount || 0) : 0;
                        return (
                          <tr key={item._key || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="px-3 py-2 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(item.date).format('HH:mm')}</td>
                            <td className="px-3 py-2 font-mono text-[10px] text-white/25">—</td>
                            <td className="px-3 py-2"><span className={cn('text-xs font-semibold', cfg?.color)}>{cfg?.label}</span>{item.description && <div className="text-[9px] text-white/30">{item.description}</div>}</td>
                            <td className="px-3 py-2"><span className={cn('text-[10px] px-2 py-0.5 rounded font-bold border', isCredit ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20')}>{isCredit ? '↑ Bank In' : '↓ Bank Out'}</span></td>
                            <td className="px-3 py-2"><span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-white/30 border border-white/10">Movement</span></td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">{credit > 0 ? <span className="text-emerald-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold">{debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                            <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                            <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                          </tr>
                        );
                      }
                      const tx = item;
                      const bankCredit = getBankPaymentAmount(tx);
                      const govtDebit = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
                      const txCash = (() => {
                        if (!['Paid','Partial','Advance'].includes(tx.status)) return 0;
                        if (tx.payment_mode === 'Cash') return tx.status === 'Advance' ? 0 : Number(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
                        if (tx.payment_mode === 'Split') return Number(tx.cash_amount || 0);
                        return 0;
                      })();
                      const txProfit = ['Paid','Partial'].includes(tx.status) ? Number(tx.profit || 0) : 0;
                      const modeTag = govtDebit > 0 && bankCredit === 0 ? 'Govt Fee' : tx.payment_mode;
                      return (
                        <tr key={tx.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.025] transition-colors">
                          <td className="px-3 py-2 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(tx.date).format('HH:mm')}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-primary font-bold">{tx.auto_ref || '—'}</td>
                          <td className="px-3 py-2 max-w-[200px]">
                            <div className="text-xs font-semibold text-white/90 whitespace-nowrap">{tx.customer_name?.toUpperCase()}</div>
                            <div className="text-[9px] text-white/35">{tx.service_display}</div>
                          </td>
                          <td className="px-3 py-2"><span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border', tx.status === 'Advance' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : tx.payment_mode === 'Cash' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : tx.payment_mode === 'Bank' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' : tx.payment_mode === 'Split' ? 'bg-violet-500/10 text-violet-400 border-violet-500/20' : 'bg-white/5 text-white/40 border-white/10')}>{tx.status === 'Advance' ? 'Advance' : modeTag}</span></td>
                          <td className="px-3 py-2"><span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border', statusStyles[tx.status])}>{tx.status}</span></td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{txCash > 0 ? <span className="text-emerald-400">{txCash.toFixed(2)}</span> : tx.status === 'Pending' ? <span className="text-amber-400">{(tx.received||0).toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          <td className="px-3 py-2 text-right text-white/20 text-[10px]">—</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{bankCredit > 0 ? <span className="text-cyan-400">{bankCredit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{govtDebit > 0 ? <span className="text-red-400">{govtDebit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{bal.toFixed(2)}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{txProfit > 0 ? <span className="text-primary">{txProfit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                        </tr>
                      );
                    });
                  })()}
                  <tr className="border-t border-white/10 bg-white/[0.03]">
                    <td colSpan={5} className="px-3 py-2.5 text-[10px] font-bold text-white/40 uppercase">Day Totals</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-emerald-400">{cashReceived.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-rose-400">—</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-cyan-400">{bankReceived.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-red-400">{timelineRows.reduce((s,r) => r._type==='mov' ? s+(movementTypeConfig[r.type]?.sign<0?Number(r.amount||0):0) : s+(r.govt_fee_status==='Paid'?Number(r.deducted_paid||r.deducted||0):0), 0).toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm font-extrabold text-cyan-300">{currentBankBalance.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-primary">{totalProfit.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Cash Movements View Modal ── */}
      {(() => {
        const dayCashMovsM = allAdjustments.filter(a =>
          a.reason?.startsWith('__cash_movement__') &&
          moment(a.date || a.created_date).format('YYYY-MM-DD') === date
        );
        const parseCashMovM = (a) => {
          const raw = a.reason || '';
          const parts = raw.replace('__cash_movement__', '').split('__');
          return { movType: parts[0], desc: parts.slice(1).join(' ').trim() || a.adjusted_by || '' };
        };
        const totalInM = dayCashMovsM.filter(a => parseCashMovM(a).movType === 'cash_in').reduce((s, a) => s + Number(a.amount || 0), 0);
        const totalOutM = dayCashMovsM.filter(a => parseCashMovM(a).movType === 'cash_out').reduce((s, a) => s + Number(a.amount || 0), 0);
        const netCashM = totalInM - totalOutM;
        const badgeColorsM = { cash_in: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', cash_out: 'bg-rose-500/10 text-rose-400 border-rose-500/30', cash_transfer: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
        const movLabelsM = { cash_in: 'Cash In', cash_out: 'Cash Out', cash_transfer: 'Cash Transfer' };
        return (
          <Dialog open={cashMovViewOpen} onOpenChange={setCashMovViewOpen}>
            <DialogContent className="!max-w-2xl w-[95vw] max-h-[85vh] flex flex-col bg-[#0d1424]/95 border border-amber-500/20 text-white backdrop-blur-2xl p-0 gap-0 !rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-amber-500/15 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/15 border border-amber-500/30">
                    <Wallet className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">Cash Movements</h3>
                    <p className="text-[10px] text-white/40">{moment(date).format('DD MMM YYYY')} · In {totalInM.toFixed(2)} · Out {totalOutM.toFixed(2)} · Net {netCashM >= 0 ? '+' : ''}{netCashM.toFixed(2)} AED</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 mr-8">
                  <span className="text-emerald-400 text-xs">In <span className="font-mono font-bold">{totalInM.toFixed(2)}</span></span>
                  <span className="text-rose-400 text-xs">Out <span className="font-mono font-bold">{totalOutM.toFixed(2)}</span></span>
                  <span className={cn('text-xs font-bold', netCashM >= 0 ? 'text-emerald-400' : 'text-rose-400')}>Net <span className="font-mono">{netCashM >= 0 ? '+' : ''}{netCashM.toFixed(2)}</span></span>
                </div>
              </div>
              <div className="overflow-auto" style={{ maxHeight: '70vh' }}>
                {dayCashMovsM.length === 0 ? (
                  <div className="py-12 text-center text-white/25 text-sm">No cash movements for this day</div>
                ) : (
                  <table className="w-full text-sm border-collapse">
                    <thead className="sticky top-0 bg-[#070b18] z-10">
                      <tr className="border-b border-white/10">
                        <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Time</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Type</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Description</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-emerald-400/70">Cash In (+)</th>
                        <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-rose-400/70">Cash Out (−)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayCashMovsM.map((a, i) => {
                        const { movType, desc } = parseCashMovM(a);
                        const isIn = movType === 'cash_in';
                        const isOut = movType === 'cash_out';
                        return (
                          <tr key={a.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="px-3 py-2.5 font-mono text-[10px] text-white/30 whitespace-nowrap">{moment(a.date || a.created_date).format('HH:mm')}</td>
                            <td className="px-3 py-2.5"><span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', badgeColorsM[movType] || 'bg-white/5 text-white/40 border-white/10')}>{movLabelsM[movType] || movType}</span></td>
                            <td className="px-3 py-2.5 text-xs text-white/60">{desc || '—'}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">{isIn ? <span className="text-emerald-400">{Number(a.amount || 0).toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">{isOut ? <span className="text-rose-400">{Number(a.amount || 0).toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-t border-white/10 bg-white/[0.03]">
                        <td colSpan={3} className="px-3 py-2.5 text-[10px] font-bold text-white/40 uppercase">Totals</td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-emerald-400">{totalInM.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-rose-400">{totalOutM.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      <BankMovementDialogComponent
        open={movementDialog}
        onOpenChange={setMovementDialog}
        date={date}
        cashOnHand={cashOnHand}
        onSave={(data) => addMovement.mutateAsync(data)} />

      {/* ── Handover / Share Report Dialog ── */}
      <Dialog open={handoverDialog} onOpenChange={setHandoverDialog}>
        <DialogContent className="sm:max-w-sm bg-[#0d1424] border border-white/10 text-white p-0 gap-0 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-500/15 border border-green-500/30">
              <Share2 className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Share Daily Report</h3>
              <p className="text-[10px] text-white/40">{moment(date).format('D MMM YYYY')}</p>
            </div>
          </div>
          <div className="px-5 py-4 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Handover Person</label>
              <input
                type="text"
                placeholder="Staff name who received cash"
                value={handoverPerson}
                onChange={(e) => setHandoverPerson(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-green-500/50"
                autoFocus />
              
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Handover Amount</label>
                <input
                  type="number"
                  placeholder={closingCashBalance.toFixed(2)}
                  value={handoverAmount}
                  onChange={(e) => setHandoverAmount(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-amber-300 placeholder:text-white/25 focus:outline-none focus:border-amber-500/50" />
                
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white/60 uppercase tracking-wider">Drawer Remaining</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={drawerRemaining}
                  onChange={(e) => setDrawerRemaining(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-cyan-300 placeholder:text-white/25 focus:outline-none focus:border-cyan-500/50" />
                
              </div>
            </div>
            {/* Preview snippet */}
            <div className="rounded-lg bg-white/[0.04] border border-white/8 px-3 py-2.5">
              <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1.5">Preview</p>
              <pre className="text-[10px] text-white/60 whitespace-pre-wrap leading-relaxed font-mono">
                {buildReportText(handoverPerson, parseFloat(handoverAmount) || 0, parseFloat(drawerRemaining) || 0)}
              </pre>
            </div>
          </div>
          <div className="px-5 pb-5 flex gap-2">
            <button
              onClick={copyReportText}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white/70 hover:bg-white/10 text-sm font-semibold transition-colors">
              Copy Text
            </button>
            <button
              onClick={() => {sendWhatsAppSnapshot();setHandoverDialog(false);}}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-bold transition-colors">
              <Share2 className="w-3.5 h-3.5" /> WhatsApp
            </button>
          </div>
        </DialogContent>
      </Dialog>
      



      {/* ── Bank Ledger View Modal ── */}
      <Dialog open={ledgerViewOpen} onOpenChange={setLedgerViewOpen}>
        <DialogContent className="!max-w-3xl w-[95vw] max-h-[85vh] flex flex-col bg-[#0d1424]/95 border border-cyan-500/20 text-white backdrop-blur-2xl p-0 gap-0 !rounded-2xl overflow-hidden">
          <div ref={ledgerContentRef} className="flex flex-col" style={{ background: '#0d1424' }}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-500/15 border border-cyan-500/30">
                <Landmark className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Bank Ledger</h3>
                <p className="text-[10px] text-white/40">{moment(date).format('DD MMM YYYY')} · {currentBankBalance.toFixed(2)} AED closing</p>
              </div>
            </div>
            <button
                onClick={() => {setSnapshotThemeDialog('bank');}}
                title="Download Snapshot"
                className="mr-8 flex h-8 w-8 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors">
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-auto" style={{ maxHeight: '70vh' }}>
            <table className="w-full text-sm border-collapse min-w-[560px]">
              <thead className="sticky top-0 bg-[#070b18] z-10">
                <tr className="border-b border-white/10">
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Time</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Ref #</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Particulars</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-emerald-400/70">Credit (+)</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-red-400/70">Debit (−)</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-white/40">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/[0.06] bg-teal-500/[0.04]">
                  <td className="px-3 py-2 font-mono text-[10px] text-white/30">—</td>
                  <td className="px-3 py-2 font-mono text-[10px] text-white/50">OPEN</td>
                  <td className="px-3 py-2 text-xs font-bold text-teal-300">Opening Bank Balance</td>
                  <td className="px-3 py-2 text-right font-mono text-xs font-bold text-emerald-400">{openingBankBalance.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right text-white/20 text-xs">—</td>
                  <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{openingBankBalance.toFixed(2)}</td>
                </tr>
                {(() => {
                    let runBal = openingBankBalance;
                    return timelineRows.map((item, i) => {
                      if (item._type === 'mov') {
                        const cfg = movementTypeConfig[item.type];
                        const credit = cfg?.sign > 0 ? Number(item.amount || 0) : 0;
                        const debit = cfg?.sign < 0 ? Number(item.amount || 0) : 0;
                        runBal = item._bankBal;
                        return (
                          <tr key={item._key || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                          <td className="px-3 py-2 font-mono text-[10px] text-white/30">{moment(item.date).format('HH:mm')}</td>
                          <td className="px-3 py-2 font-mono text-[10px] text-white/20">—</td>
                          <td className="px-3 py-2"><span className={cn('text-xs font-semibold', cfg?.color)}>{cfg?.label}</span>{item.description && <div className="text-[9px] text-white/30">{item.description}</div>}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{credit > 0 ? <span className="text-emerald-400">{credit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold">{debit > 0 ? <span className="text-red-400">{debit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                          <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{runBal.toFixed(2)}</td>
                        </tr>);

                      }
                      const tx = item;
                      const bankCredit = getBankPaymentAmount(tx);
                      const govtDebit = tx.govt_fee_status === 'Paid' ? Number(tx.deducted_paid || tx.deducted || 0) : 0;
                      runBal = item._bankBal;
                      if (bankCredit === 0 && govtDebit === 0) return null;
                      return (
                        <tr key={tx.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                        <td className="px-3 py-2 font-mono text-[10px] text-white/30">{moment(tx.date).format('HH:mm')}</td>
                        <td className="px-3 py-2 font-mono text-[10px] text-primary font-bold">{tx.auto_ref || '—'}</td>
                        <td className="px-3 py-2"><div className="text-xs font-semibold text-white">{tx.customer_name}</div><div className="text-[9px] text-white/35">{tx.service_display}</div></td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold">{bankCredit > 0 ? <span className="text-emerald-400">{bankCredit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold">{govtDebit > 0 ? <span className="text-red-400">{govtDebit.toFixed(2)}</span> : <span className="text-white/20">—</span>}</td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-bold text-white/70">{runBal.toFixed(2)}</td>
                      </tr>);

                    });
                  })()}
                <tr className="border-t border-white/10 bg-white/[0.03]">
                 <td colSpan={3} className="px-3 py-2.5 text-[10px] font-bold text-white/40 uppercase">Closing Balance</td>
                 <td colSpan={2} className="px-3 py-2.5"></td>
                 <td className="px-3 py-2.5 text-right font-mono text-sm font-extrabold text-cyan-300">{currentBankBalance.toFixed(2)}</td>
                </tr>
                </tbody>
                </table>
                </div>
                </div>
                </DialogContent>
                </Dialog>

                {/* ── Transactions View Modal ── */}
      <Dialog open={txViewOpen} onOpenChange={setTxViewOpen}>
        <DialogContent className="!max-w-4xl w-[95vw] max-h-[85vh] flex flex-col bg-[#0d1424]/95 border border-cyan-500/20 text-white backdrop-blur-2xl p-0 gap-0 !rounded-2xl overflow-hidden">
          <div ref={txContentRef} className="flex flex-col" style={{ background: '#0d1424' }}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-500/15 border border-cyan-500/30">
                <FileText className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Transactions</h3>
                <p className="text-[10px] text-white/40">{moment(date).format('DD MMM YYYY')} · {regularDayTx.length} entries · Profit {totalProfit.toFixed(2)} AED</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-3 text-xs">
                <span className="text-emerald-400">Cash <span className="font-mono font-bold">{cashReceived.toFixed(2)}</span></span>
                <span className="text-cyan-400">Bank <span className="font-mono font-bold">{bankReceived.toFixed(2)}</span></span>
                <span className="text-amber-400">Pending <span className="font-mono font-bold">{totalPending.toFixed(2)}</span></span>
              </div>
              <button
                  onClick={() => {setSnapshotThemeDialog('tx');}}
                  title="Download Snapshot"
                  className="mr-8 flex h-8 w-8 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors">
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="overflow-auto" style={{ maxHeight: '70vh' }}>
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead className="sticky top-0 bg-[#070b18] z-10">
                <tr className="border-b border-white/10">
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-primary/70">TXN #</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Time</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Customer / Service</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Staff</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Mode</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-left text-white/40">Status</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-emerald-400/70">Amount</th>
                  <th className="text-[10px] font-bold uppercase px-3 py-2.5 text-right text-primary/70">Profit</th>
                </tr>
              </thead>
              <tbody>
                {filteredTimelineItems.filter((item) => item._type === 'tx').map((tx, i) => {
                    const isPaid = ['Paid', 'Partial'].includes(tx.status);
                    const totalCredit = (() => {
                      if (!['Paid', 'Partial', 'Advance'].includes(tx.status)) return 0;
                      if (tx.payment_mode === 'Cash') return Number(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
                      if (tx.payment_mode === 'Bank') return Number(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0);
                      if (tx.payment_mode === 'Split') return Number((tx.cash_amount || 0) + (tx.bank_amount || 0));
                      return 0;
                    })();
                    return (
                      <tr key={tx.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 font-mono text-[10px] text-primary font-bold">{tx.auto_ref || '—'}</td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-white/40">{moment(tx.date).format('HH:mm')}</td>
                      <td className="px-3 py-2.5 max-w-[180px]">
                        <div className="text-xs font-semibold text-white/90 whitespace-nowrap">{tx.customer_name?.toUpperCase()}</div>
                        <div className="text-[9px] text-white/35">{tx.service_display}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-white/40">{tx.staff || '—'}</td>
                      <td className="px-3 py-2.5">
                        <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border',
                          tx.status === 'Advance' ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' :
                          tx.payment_mode === 'Cash' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                          tx.payment_mode === 'Bank' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' :
                          'bg-white/5 text-white/40 border-white/10')}>{tx.status === 'Advance' ? 'Advance' : tx.payment_mode}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={cn('text-[10px] px-2 py-0.5 rounded font-semibold border', statusStyles[tx.status])}>{tx.status}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-bold">
                        {totalCredit > 0 ? <span className="text-emerald-400">{totalCredit.toFixed(2)}</span> :
                          tx.status === 'Pending' ? <span className="text-amber-400">{(tx.received || 0).toFixed(2)}</span> :
                          <span className="text-white/20">—</span>}
                      </td>
                      <td className={cn('text-right font-mono text-xs font-semibold px-3 py-2.5', isPaid ? 'text-emerald-400' : 'text-white/20')}>
                        {isPaid ? (tx.profit || 0).toFixed(2) : '—'}
                      </td>
                    </tr>);

                  })}
                <tr className="border-t border-white/10 bg-white/[0.03]">
                 <td colSpan={6} className="px-3 py-2.5 text-[10px] font-bold text-white/40 uppercase">Totals</td>
                 <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-emerald-400">{(cashReceived + bankReceived).toFixed(2)}</td>
                 <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-primary">{totalProfit.toFixed(2)}</td>
                </tr>
                </tbody>
                </table>
                </div>
                </div>
                </DialogContent>
                </Dialog>

      {/* Edit transaction form — opened by clicking TXN # in the table */}
      <TransactionForm
        open={editFormOpen}
        onOpenChange={(v) => {setEditFormOpen(v);if (!v) setEditTx(null);}}
        editData={editTx}
        onSubmit={async (data) => {
          if (!editTx) return;
          await base44.entities.Transaction.update(editTx.id, data);
          writeAuditLog({
            eventType: 'transaction_updated',
            transactionId: editTx.id,
            transactionRef: data.auto_ref,
            staff: data.staff,
            description: `Updated from Daily Report: ${data.customer_name} — ${data.service_display}`
          });
          queryClient.invalidateQueries({ queryKey: ['transactions'] });
          setEditFormOpen(false);
          setEditTx(null);
          toast({ title: 'Transaction updated', duration: 3000 });
        }} />
      
    </div>);

}