import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Banknote,
  TrendingUp,
  Users,
  AlertCircle,
  Plus,
  SlidersHorizontal,
  Landmark,
  WalletCards,
  ChevronDown } from
'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import TransactionForm from '@/components/transactions/TransactionForm';
import ReceiptModal from '@/components/transactions/ReceiptModal';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { computeConsolidatedClosing, postTransactionLedger, reverseTransactionLedger, writeAuditLog } from '@/lib/accounting';
import useTransactionHistory from '@/hooks/useTransactionHistory';
import StaffBalanceAreaChart from '@/components/dashboard/pro/StaffBalanceAreaChart';
import PendingGovernmentFeesTable from '@/components/dashboard/pro/PendingGovernmentFeesTable';
import CustomerPaymentDetailsDialog from '@/components/dashboard/pro/CustomerPaymentDetailsDialog';
import DashboardCustomizeDialog from '@/components/dashboard/pro/DashboardCustomizeDialog';
import moment from 'moment';

export default function Dashboard() {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(null);
  const [metricStartDate, setMetricStartDate] = useState(moment().startOf('day').format('YYYY-MM-DD'));
  const [metricEndDate, setMetricEndDate] = useState(moment().format('YYYY-MM-DD'));
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [cardSize, setCardSize] = useState(() => localStorage.getItem('dlts-dashboard-card-size') || 'normal');
  const [listSize, setListSize] = useState(() => localStorage.getItem('dlts-dashboard-list-size') || 'normal');
  const [cardPosition, setCardPosition] = useState(() => localStorage.getItem('dlts-dashboard-card-position') || 'standard');

  const updateDashboardSetting = (key, setter) => (value) => {
    setter(value);
    localStorage.setItem(`dlts-dashboard-${key}`, value);
  };

  useEffect(() => {
    const syncSettings = () => {
      setCardSize(localStorage.getItem('dlts-dashboard-card-size') || 'normal');
      setListSize(localStorage.getItem('dlts-dashboard-list-size') || 'normal');
      setCardPosition(localStorage.getItem('dlts-dashboard-card-position') || 'standard');
    };
    window.addEventListener('dlts-dashboard-settings-changed', syncSettings);
    return () => window.removeEventListener('dlts-dashboard-settings-changed', syncSettings);
  }, []);

  const dashboardWidthClass = {
    standard: 'max-w-[1400px]',
    center: 'max-w-[1180px]',
    wide: 'max-w-[1680px]'
  }[cardPosition] || 'max-w-[1400px]';

  const metricGridGapClass = {
    compact: 'gap-3',
    normal: 'gap-4',
    large: 'gap-5'
  }[cardSize] || 'gap-4';

  const sideCardClass = {
    compact: 'p-4 min-h-[140px]',
    normal: 'p-6 min-h-[175px]',
    large: 'p-7 min-h-[205px]'
  }[cardSize] || 'p-6 min-h-[175px]';

  const listPaddingClass = {
    compact: 'p-2',
    normal: 'p-4',
    large: 'p-6'
  }[listSize] || 'p-4';

  const sizeClasses = {
    compact: 'min-h-[118px] p-3 lg:p-4',
    normal: 'min-h-[150px] p-4 lg:min-h-0 lg:p-5',
    large: 'min-h-[178px] p-5 lg:p-6'
  };
  const valueClasses = {
    compact: 'mt-3 text-xl',
    normal: 'mt-4 text-2xl lg:mt-3',
    large: 'mt-5 text-3xl'
  };

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 2000)
  });

  const { recordSnapshot } = useTransactionHistory({ transactions, queryClient, toast });

  const { data: adjustments = [] } = useQuery({
    queryKey: ['balance-adjustments'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-date', 500)
  });

  const { data: bankMovements = [] } = useQuery({
    queryKey: ['bankMovements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 500)
  });

  const { data: pettyExpenses = [] } = useQuery({
    queryKey: ['petty-expenses'],
    queryFn: () => base44.entities.PettyExpense.list('-date', 500)
  });

  const latestReportDate = useMemo(() => {
    const dates = [...transactions, ...adjustments, ...bankMovements].
    map((item) => item.date || item.created_date).
    filter(Boolean).
    map((date) => moment(date).format('YYYY-MM-DD')).
    sort();

    return dates[dates.length - 1] || moment().format('YYYY-MM-DD');
  }, [transactions, adjustments, bankMovements]);

  // Mirror the Daily Report's "Consolidated Daily Report → Day Totals" closing balances
  // (includes cash movements & bank movements) so both screens always match.
  const consolidatedClosing = useMemo(
    () => computeConsolidatedClosing(transactions, bankMovements, adjustments, latestReportDate),
    [transactions, bankMovements, adjustments, latestReportDate]
  );
  const latestBankBalance = consolidatedClosing.closingBank;
  const latestCashBalance = consolidatedClosing.closingCash;

  const advanceCustomers = useMemo(() => transactions.
  filter((tx) => Number(tx.advance_remaining_amount || tx.advance_amount || 0) > 0).
  map((tx) => ({
    ...tx,
    paid: Number(tx.advance_amount || tx.received || 0),
    balance: Number(tx.service_amount || tx.received || 0) - Number(tx.advance_amount || tx.received || 0),
    remainingAdvance: Number(tx.advance_remaining_amount || tx.advance_amount || 0),
    pendingDays: 0
  })), [transactions]);

  const customerPendingRows = useMemo(() => transactions.
  filter((tx) => ['Pending', 'Partial'].includes(tx.status) || Number(tx.pending_amount || 0) > 0).
  map((tx) => ({
    ...tx,
    paid: Number(tx.partial_amount || 0),
    balance: Number(tx.pending_amount || 0),
    remainingAdvance: 0,
    pendingDays: Math.max(0, moment().diff(moment(tx.due_date || tx.date || tx.created_date), 'days'))
  })), [transactions]);

  const advanceTotal = advanceCustomers.reduce((sum, tx) => sum + Number(tx.remainingAdvance || 0), 0);
  const pendingTotal = customerPendingRows.reduce((sum, tx) => sum + Number(tx.balance || 0), 0);

  // Total Expense — scoped to the selected date range (matches Net Profit's filter)
  const totalExpense = useMemo(() => {
    const inRange = (d) => {
      const m = moment(d);
      return m.isValid() && !m.isBefore(moment(metricStartDate), 'day') && !m.isAfter(moment(metricEndDate), 'day');
    };
    const txExpense = transactions.reduce((sum, tx) => {
      if (tx.is_muted || tx.transaction_type === 'GOVT_FEE_DEDUCTION') return sum;
      if (!inRange(tx.date || tx.created_date)) return sum;
      return sum + Number(tx.deducted || 0) + Number(tx.vendor_expense || 0) + Number(tx.medical_fee || 0) + Number(tx.courier_fee || 0) + Number(tx.external_expense || 0) + Number(tx.service_expense || 0);
    }, 0);
    const pettyExpense = pettyExpenses.reduce((sum, e) => inRange(e.date || e.created_date) ? sum + Number(e.amount || 0) : sum, 0);
    return txExpense + pettyExpense;
  }, [transactions, pettyExpenses, metricStartDate, metricEndDate]);

  const periodMetrics = useMemo(() => {
    const filtered = transactions.filter((tx) => {
      const date = moment(tx.date || tx.created_date);
      return date.isValid() && !date.isBefore(moment(metricStartDate), 'day') && !date.isAfter(moment(metricEndDate), 'day');
    });

    const netProfit = filtered.reduce((sum, tx) => {
      if (tx.transaction_type === 'GOVT_FEE_DEDUCTION' || tx.is_muted || ['Cancelled', 'Refunded'].includes(tx.status)) return sum;
      const expectedRevenue = Number(tx.service_amount || tx.received || 0);
      const costs = Number(tx.deducted || 0) + Number(tx.vendor_expense || 0) + Number(tx.medical_fee || 0) + Number(tx.courier_fee || 0) + Number(tx.external_expense || 0) + Number(tx.service_expense || 0);
      return sum + Number(tx.profit ?? expectedRevenue - costs);
    }, 0);
    return { netProfit };
  }, [transactions, adjustments, bankMovements, metricStartDate, metricEndDate]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
  };

  const handleMarkPaid = async (tx, paymentMode) => {
    recordSnapshot();
    await reverseTransactionLedger(tx, user, 'edit_adjustment');
    const amount = Number(tx.pending_amount || tx.service_amount || tx.received || 0);
    const updates = {
      status: 'Paid',
      payment_mode: paymentMode,
      received: amount,
      pending_amount: 0,
      partial_amount: 0,
      cash_amount: paymentMode === 'Cash' ? amount : 0,
      bank_amount: paymentMode === 'Bank' ? amount : 0,
      received_date: new Date().toISOString()
    };
    await base44.entities.Transaction.update(tx.id, updates);
    queryClient.setQueryData(['transactions'], (old = []) => old.map((row) => row.id === tx.id ? { ...row, ...updates } : row));
    await postTransactionLedger({ ...tx, ...updates }, user, 'edit_adjustment');
    await writeAuditLog({
      eventType: 'transaction_updated',
      transactionId: tx.id,
      transactionRef: tx.auto_ref,
      staff: user?.full_name || user?.email,
      cashDelta: paymentMode === 'Cash' ? amount : 0,
      bankDelta: paymentMode === 'Bank' ? amount : 0,
      description: `Marked paid by ${user?.full_name || user?.email}: ${tx.customer_name} — ${paymentMode}`
    });
    invalidate();
    toast({ title: 'Transaction marked paid', description: `${tx.customer_name} moved out of pending list.`, duration: 3000 });
  };

  const handleFormSubmit = async (data, draftId) => {
    recordSnapshot();
    const tx = await base44.entities.Transaction.create(data);
    await postTransactionLedger({ ...data, id: tx.id }, user, 'transaction');

    if (data.linked_txn_id && Number(data.advance_used_amount || 0) > 0) {
      const advanceTx = transactions.find((row) => row.id === data.linked_txn_id);
      if (advanceTx) {
        const remaining = Math.max(0, Number(advanceTx.advance_remaining_amount || advanceTx.advance_amount || 0) - Number(data.advance_used_amount || 0));
        await base44.entities.Transaction.update(advanceTx.id, { advance_remaining_amount: remaining });
        queryClient.setQueryData(['transactions'], (old = []) => old.map((row) => row.id === advanceTx.id ? { ...row, advance_remaining_amount: remaining } : row));
      }
    }

    if (draftId) await base44.entities.TransactionDraft.delete(draftId);
    if (['Paid', 'Partial'].includes(data.status)) setReceiptTx({ ...data, id: tx.id });

    await writeAuditLog({
      eventType: 'transaction_created',
      transactionId: tx.id,
      transactionRef: data.auto_ref,
      staff: data.staff,
      cashDelta: ['Paid', 'Partial', 'Advance'].includes(data.status) && data.payment_mode === 'Cash' ? data.received || data.advance_amount || 0 : data.cash_amount || 0,
      bankDelta: data.payment_mode === 'Bank' ? Math.max(0, Number(data.received || 0) - Number(data.advance_used_amount || 0)) : data.bank_amount || 0,
      description: `New transaction: ${data.customer_name} — ${data.service_display} — ${data.received} AED`
    });

    invalidate();
    setFormOpen(false);
    toast({ title: 'Transaction added', duration: 3000 });
  };

  return (
    <div className="professional-page-bg dashboard-come-in min-h-full px-4 py-5 lg:px-7 lg:py-6 text-[#F9FAFB]">
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.975, filter: 'blur(12px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
        className={`mx-auto ${dashboardWidthClass} space-y-5`}>
        
        <div className="hidden flex-col gap-3 lg:flex lg:flex-row lg:items-end lg:justify-between pt-1">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#F9FAFB]">Dashboard</h1>
            <p className="mt-1 text-sm text-[#9CA3AF]">Overview of today’s office activity and financial health</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#111827] p-2">
              <span className="px-2 text-xs font-bold uppercase tracking-widest text-[#9CA3AF]">Date Filter</span>
              <input
                type="date"
                value={metricStartDate}
                onChange={(e) => setMetricStartDate(e.target.value)}
                className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]" />
              
              <input
                type="date"
                value={metricEndDate}
                onChange={(e) => setMetricEndDate(e.target.value)}
                className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]" />
              
            </div>

            <Button onClick={() => setFormOpen(true)} className="rounded-full bg-[#06B6D4] px-5 font-bold text-white hover:bg-[#06B6D4]/90 shadow-lg shadow-cyan-500/20">
              <Plus className="h-4 w-4" /> New Transaction
            </Button>
          </div>
        </div>

        {/* ── Top Row: Bank & Cash Balances (consolidated daily-report totals) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className={`professional-page-card relative overflow-hidden rounded-[1.65rem] bg-gradient-to-br from-[#0EA5E9]/16 via-[#0F766E]/12 to-white/[0.04] ${sideCardClass}`}>
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">Bank</span>
              <Landmark className="h-6 w-6 text-white/80" />
            </div>
            <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.28em] text-white/70">Cash in Bank</p>
            <p className="relative mt-2 text-4xl font-extrabold text-white">
              {latestBankBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED
            </p>
          </div>
          <div className={`professional-page-card relative overflow-hidden rounded-[1.65rem] bg-gradient-to-br from-[#F59E0B]/14 via-[#92400E]/10 to-white/[0.04] ${sideCardClass}`}>
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-amber-400/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">Cash</span>
              <Banknote className="h-6 w-6 text-amber-300/80" />
            </div>
            <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.28em] text-amber-200/70">Cash on Hand</p>
            <p className="relative mt-2 text-4xl font-extrabold text-white">
              {latestCashBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED
            </p>
          </div>
        </div>

        {/* ── Expense & Net Profit date filter (applies to both cards) ── */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#111827] p-2 w-fit">
          <span className="px-2 text-[10px] font-bold uppercase tracking-widest text-[#9CA3AF]">Expense & Profit · Date Filter</span>
          <input
            type="date"
            value={metricStartDate}
            onChange={(e) => setMetricStartDate(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]" />
          <span className="text-xs text-[#9CA3AF]">to</span>
          <input
            type="date"
            value={metricEndDate}
            onChange={(e) => setMetricEndDate(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]" />
          <button
            type="button"
            onClick={() => { setMetricStartDate(moment().startOf('day').format('YYYY-MM-DD')); setMetricEndDate(moment().format('YYYY-MM-DD')); }}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-[11px] font-bold text-[#9CA3AF] hover:text-white">Today</button>
        </div>

        {/* ── Metric Cards — all four share the identical card model & glow ── */}
        <div className={`grid grid-cols-2 ${metricGridGapClass} xl:grid-cols-4`}>
          {/* Total Expense — red */}
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className={`professional-page-card group relative w-full overflow-hidden rounded-[1.65rem] border text-left transition duration-500 will-change-transform hover:-translate-y-1 cursor-pointer
              from-red-500/[0.20] via-[#2a1217] to-[#111827] border-red-400/30 bg-gradient-to-br
              shadow-[0_0_28px_rgba(239,68,68,0.18)] hover:shadow-[0_0_42px_rgba(239,68,68,0.32)]
              ${sizeClasses[cardSize] || sizeClasses.normal}`}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(239,68,68,0.22),transparent_40%)]" />
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-red-400/50 to-transparent" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-300/70">Total Expense</p>
                <p className={`font-extrabold leading-tight text-red-300 tracking-tight ${valueClasses[cardSize] || valueClasses.normal}`}>{totalExpense.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED</p>
                <p className="mt-2 text-xs text-red-400/60">{moment(metricStartDate).format('DD MMM')} - {moment(metricEndDate).format('DD MMM YYYY')}</p>
              </div>
              <div className="h-12 w-12 border flex items-center justify-center shrink-0 shadow-lg rounded-2xl border-red-400/30 bg-red-400/10 text-red-300 shadow-red-500/30 group-hover:scale-110 transition animate-pulse-glow">
                <WalletCards className="h-5 w-5" />
              </div>
            </div>
          </button>

          {/* Net Profit — green */}
          <div
            className={`professional-page-card group relative w-full overflow-hidden rounded-[1.65rem] border text-left transition duration-500 will-change-transform hover:-translate-y-1
              from-emerald-500/[0.22] via-[#0d2218] to-[#111827] border-emerald-400/30 bg-gradient-to-br
              shadow-[0_0_28px_rgba(16,185,129,0.18)] hover:shadow-[0_0_42px_rgba(16,185,129,0.32)]
              ${sizeClasses[cardSize] || sizeClasses.normal}`}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_40%)]" />
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/70">Net Profit</p>
                <p className={`font-extrabold leading-tight text-emerald-300 tracking-tight ${valueClasses[cardSize] || valueClasses.normal}`}>{periodMetrics.netProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED</p>
                <p className="mt-2 text-xs text-emerald-400/60">{moment(metricStartDate).format('DD MMM')} - {moment(metricEndDate).format('DD MMM YYYY')}</p>
              </div>
              <div className="h-12 w-12 border flex items-center justify-center shrink-0 shadow-lg rounded-2xl border-emerald-400/30 bg-emerald-400/10 text-emerald-300 shadow-emerald-500/30 group-hover:scale-110 transition animate-pulse-glow">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Advance Paid — green */}
          <button
            type="button"
            onClick={() => setDetailsOpen('advance')}
            className={`professional-page-card group relative w-full overflow-hidden rounded-[1.65rem] border text-left transition duration-500 will-change-transform hover:-translate-y-1 cursor-pointer
              from-emerald-500/[0.22] via-[#0d2218] to-[#111827] border-emerald-400/30 bg-gradient-to-br
              shadow-[0_0_28px_rgba(16,185,129,0.18)] hover:shadow-[0_0_42px_rgba(16,185,129,0.32)]
              ${sizeClasses[cardSize] || sizeClasses.normal}`}>
            
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_40%)]" />
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/70">Advance Paid</p>
                <p className={`font-extrabold leading-tight text-emerald-300 tracking-tight ${valueClasses[cardSize] || valueClasses.normal}`}>{advanceCustomers.length}</p>
                <p className="mt-2 text-xs text-emerald-400/60">{advanceTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED balance</p>
              </div>
              <div className="h-12 w-12 border flex items-center justify-center shrink-0 shadow-lg rounded-2xl border-emerald-400/30 bg-emerald-400/10 text-emerald-300 shadow-emerald-500/30 group-hover:scale-110 transition animate-pulse-glow">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </button>

          {/* Customers Pending — red */}
          <button
            type="button"
            onClick={() => setDetailsOpen('pending')}
            className={`professional-page-card group relative w-full overflow-hidden rounded-[1.65rem] border text-left transition duration-500 will-change-transform hover:-translate-y-1 cursor-pointer
              from-red-500/[0.20] via-[#2a1217] to-[#111827] border-red-400/30 bg-gradient-to-br
              shadow-[0_0_28px_rgba(239,68,68,0.18)] hover:shadow-[0_0_42px_rgba(239,68,68,0.32)]
              ${sizeClasses[cardSize] || sizeClasses.normal}`}>
            
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(239,68,68,0.22),transparent_40%)]" />
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-red-400/50 to-transparent" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-300/70">Customers Pending</p>
                <p className={`font-extrabold leading-tight text-red-300 tracking-tight ${valueClasses[cardSize] || valueClasses.normal}`}>{pendingTotal.toLocaleString('en-US', { maximumFractionDigits: 0 })} AED</p>
                <p className="mt-2 text-xs text-red-400/60">{customerPendingRows.length} customers pending</p>
              </div>
              <div className="h-12 w-12 border flex items-center justify-center shrink-0 shadow-lg rounded-2xl border-red-400/30 bg-red-400/10 text-red-300 shadow-red-500/30 group-hover:scale-110 transition animate-pulse-glow">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>
          </button>
        </div>

        {/* ── Staff Payment Records — collapsed by default, expand on demand ── */}
        <details className="professional-page-card group rounded-[1.65rem] overflow-hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
            <div>
              <h2 className="text-lg font-bold text-[#F9FAFB]">Staff Payment Records</h2>
              <p className="text-xs text-[#9CA3AF]">Tap to expand datewise collected, deductions, profit, pending and counts</p>
            </div>
            <ChevronDown className="h-5 w-5 text-cyan-300 transition-transform group-open:rotate-180 shrink-0" />
          </summary>
          <div className="border-t border-white/10">
            <StaffBalanceAreaChart transactions={transactions} />
          </div>
        </details>

        <details className="professional-page-card group rounded-[1.65rem]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-black uppercase tracking-[0.18em] text-white/75 opacity-100 hidden">
            <span className="flex items-center gap-2"><SlidersHorizontal className="w-4 h-4 text-amber-300" /> Big Records & Pending Govt Fees</span>
            <ChevronDown className="h-4 w-4 text-amber-300 transition-transform group-open:rotate-180" />
          </summary>
          <div className={`border-t border-white/10 ${listPaddingClass}`}>
            <PendingGovernmentFeesTable />
          </div>
        </details>
      </motion.div>

      <DashboardCustomizeDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        cardSize={cardSize}
        listSize={listSize}
        position={cardPosition}
        onCardSizeChange={updateDashboardSetting('card-size', setCardSize)}
        onListSizeChange={updateDashboardSetting('list-size', setListSize)}
        onPositionChange={updateDashboardSetting('card-position', setCardPosition)} />
      

      <TransactionForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleFormSubmit} />
      
      <ReceiptModal
        open={!!receiptTx}
        onOpenChange={(v) => {if (!v) setReceiptTx(null);}}
        transaction={receiptTx} />
      
      <CustomerPaymentDetailsDialog
        open={detailsOpen === 'advance'}
        onOpenChange={(open) => setDetailsOpen(open ? 'advance' : null)}
        title="Advance Paid Customers"
        description="Customers who paid advance amounts, including paid amount, balance and remaining advance details."
        rows={advanceCustomers}
        type="advance" />
      
      <CustomerPaymentDetailsDialog
        open={detailsOpen === 'pending'}
        onOpenChange={(open) => setDetailsOpen(open ? 'pending' : null)}
        title="Customers Pending Amount"
        description="Customers whose services are completed or partially paid but payment is still pending, including pending days."
        rows={customerPendingRows}
        type="pending"
        onMarkPaid={handleMarkPaid} />
      
    </div>);

}
