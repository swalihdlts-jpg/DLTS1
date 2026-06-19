import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Plus, Search, X, PenLine, RefreshCw, ChevronDown, Receipt,
  Bell, Download, ArrowLeftRight, ArrowLeft,
  Filter, LayoutDashboard, FileText, FolderOpen, Building2, Wallet, Settings,
  User, Users, Landmark
} from 'lucide-react';
import StaffSettingsDrawer from '@/components/staff/StaffSettingsDrawer';
import StaffPinLogin from '@/components/staff/StaffPinLogin';
import StaffHubTab from '@/components/staff/StaffHubTab';

// Staff-specific premium components
import StaffHeroCard from '@/components/staff/StaffHeroCard';
import StaffMetricGrid from '@/components/staff/StaffMetricGrid';
import PremiumDailyTarget from '@/components/staff/PremiumDailyTarget';
import PerformanceTrendChart from '@/components/staff/PerformanceTrendChart';
import QuickChatButton from '@/components/staff/QuickChatButton';
import WeeklySummaryChart from '@/components/staff/WeeklySummaryChart';
import StaffLeaderboard from '@/components/staff/StaffLeaderboard';
import NotificationsFeed from '@/components/staff/NotificationsFeed';
// Transaction components (unchanged)
import TransactionTable from '@/components/transactions/TransactionTable';
import TransactionForm from '@/components/transactions/TransactionForm';
import ReceiptModal from '@/components/transactions/ReceiptModal';
import InvoicePreviewModal from '@/components/transactions/InvoicePreviewModal';
import TransactionRequestDialog from '@/components/transactions/TransactionRequestDialog';
import DraftsList from '@/components/transactions/DraftsList';
import EntryTypeDialog from '@/components/transactions/EntryTypeDialog';
import PettyExpenseSection from '@/components/daily/PettyExpenseSection';
import AdvancePaymentSection from '@/components/daily/AdvancePaymentSection';
import BankMovementDialog from '@/components/daily/BankMovementDialog';
import CashMovementDialog from '@/components/daily/CashMovementDialog';

import { useToast } from '@/components/ui/use-toast';
import { postTransactionLedger, reverseTransactionLedger, writeAuditLog } from '@/lib/accounting';
import useTransactionHistory from '@/hooks/useTransactionHistory';
import moment from 'moment';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { downloadTransactionsPdf } from '@/components/common/exportPdf';

const NAV_TABS = [
  { id: 'dashboard', icon: LayoutDashboard, label: 'Home' },
  { id: 'transactions', icon: ArrowLeftRight, label: 'Transactions' },
  { id: 'report', icon: FileText, label: 'Daily Report' },
  { id: 'hub', icon: FolderOpen, label: 'Hub' },
];

export default function StaffPortal() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [formOpen, setFormOpen] = useState(false);
  const [entryTypeOpen, setEntryTypeOpen] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [draftTx, setDraftTx] = useState(null);
  const [showDrafts, setShowDrafts] = useState(false);
  const [receiptTx, setReceiptTx] = useState(null);
  const [invoiceTx, setInvoiceTx] = useState(null);
  const [requestDialog, setRequestDialog] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [txScope, setTxScope] = useState('mine'); // 'mine' | 'company'
  const [bankMovsExpanded, setBankMovsExpanded] = useState(false);
  const [cashMovsExpanded, setCashMovsExpanded] = useState(false);
  const [openingMovsExpanded, setOpeningMovsExpanded] = useState(false);
  const [txTableExpanded, setTxTableExpanded] = useState(true);
  const [dateFrom, setDateFrom] = useState(moment().format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(moment().format('YYYY-MM-DD'));
  const [appliedDateFrom, setAppliedDateFrom] = useState(moment().format('YYYY-MM-DD'));
  const [appliedDateTo, setAppliedDateTo] = useState(moment().format('YYYY-MM-DD'));
  const [isListOpen, setIsListOpen] = useState(true);
  const [pettyExpenseOpen, setPettyExpenseOpen] = useState(false);
  const [advancePaymentOpen, setAdvancePaymentOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [dismissedPending, setDismissedPending] = useState(false);
  const [receiptLookupOpen, setReceiptLookupOpen] = useState(false);
  const [lookupRef, setLookupRef] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [bankMovOpen, setBankMovOpen] = useState(false);
  const [cashMovOpen, setCashMovOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const todayDate = moment().format('YYYY-MM-DD');

  // PIN quick-login: show pin screen if PIN is set and not yet unlocked this session
  const hasPin = !!localStorage.getItem('staff_quick_pin');
  const [pinUnlocked, setPinUnlocked] = useState(() => !localStorage.getItem('staff_quick_pin') || !!sessionStorage.getItem('staff_pin_unlocked'));
  const handlePinSuccess = () => { sessionStorage.setItem('staff_pin_unlocked', '1'); setPinUnlocked(true); };

  // Session timer
  const sessionStart = useRef(Date.now());
  const [sessionMinutes, setSessionMinutes] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setSessionMinutes(Math.floor((Date.now() - sessionStart.current) / 60000));
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // Pull-to-refresh
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [pullY, setPullY] = useState(0);
  const pullStartY = useRef(null);
  const PULL_THRESHOLD = 70;
  const scrollRef = useRef(null);

  const handleTouchStart = useCallback((e) => {
    if (scrollRef.current?.scrollTop === 0) pullStartY.current = e.touches[0].clientY;
  }, []);
  const handleTouchMove = useCallback((e) => {
    if (pullStartY.current === null) return;
    const delta = e.touches[0].clientY - pullStartY.current;
    if (delta > 0) setPullY(Math.min(delta * 0.5, PULL_THRESHOLD + 10));
  }, []);
  const handleTouchEnd = useCallback(async () => {
    if (pullY >= PULL_THRESHOLD) {
      setPullRefreshing(true);
      await refetch();
      setPullRefreshing(false);
    }
    pullStartY.current = null;
    setPullY(0);
  }, [pullY]);

  const { data: transactions = [], isLoading, refetch } = useQuery({
    queryKey: ['staff-portal-transactions', user?.full_name],
    queryFn: () => base44.entities.Transaction.filter({ staff: user?.full_name }, '-created_date', 500),
    enabled: !!user?.full_name,
    staleTime: 30000,
  });

  // Company-wide transactions — only fetched when the staff member switches to "Company" scope
  const { data: companyTransactions = [], isLoading: isLoadingCompany } = useQuery({
    queryKey: ['staff-portal-company-transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
    enabled: txScope === 'company',
    staleTime: 30000,
  });

  const { data: openingStatus } = useQuery({
    queryKey: ['opening-balance-status', todayDate],
    queryFn: async () => (await base44.functions.invoke('getOpeningBalanceStatus', { date: todayDate })).data,
  });
  const staffWaitingForOpening = openingStatus && !openingStatus.hasOpening;

  const { recordSnapshot } = useTransactionHistory({ transactions, queryClient, toast });

  const createTx = useMutation({
    mutationFn: async ({ data, draftId }) => {
      recordSnapshot();
      const tx = await base44.entities.Transaction.create(data);
      await postTransactionLedger({ ...data, id: tx.id }, user, 'transaction');
      if (data.linked_txn_id && Number(data.advance_used_amount || 0) > 0) {
        const advanceTx = transactions.find(row => row.id === data.linked_txn_id);
        if (advanceTx) {
          const remaining = Math.max(0, Number(advanceTx.advance_remaining_amount || advanceTx.advance_amount || 0) - Number(data.advance_used_amount || 0));
          await base44.entities.Transaction.update(advanceTx.id, { advance_remaining_amount: remaining });
        }
      }
      if (draftId) await base44.entities.TransactionDraft.delete(draftId);
      writeAuditLog({
        eventType: 'transaction_created',
        transactionId: tx.id,
        transactionRef: data.auto_ref,
        staff: data.staff,
        cashDelta: data.payment_mode === 'Cash' ? (data.received || 0) : (data.cash_amount || 0),
        bankDelta: data.payment_mode === 'Bank' ? Math.max(0, Number(data.received || 0) - Number(data.advance_used_amount || 0)) : (data.bank_amount || 0),
        description: `New: ${data.customer_name} — ${data.service_display} — ${data.received} AED`,
      });
      return tx;
    },
    onSuccess: (tx, { data }) => {
      const saved = { ...data, ...tx };
      queryClient.setQueryData(['staff-portal-transactions', user?.full_name], (old = []) => [saved, ...old.filter(t => !t.id?.toString().startsWith('opt-'))]);
      queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['staff-portal-transactions'] }), 4000);
    },
    onError: () => toast({ title: 'Failed to save transaction', duration: 4000 }),
  });

  const updateTx = useMutation({
    mutationFn: async ({ id, data, approvedTx }) => {
      if (!id) throw new Error('Missing transaction ID for update');
      recordSnapshot();
      const extraFields = {};
      if (approvedTx?.edit_approved) {
        extraFields.is_edited = true;
        extraFields.edited_note = approvedTx.edit_approved_note || '';
        extraFields.edit_approved = false;
        extraFields.edit_approved_for = '';
      }
      if (approvedTx) await reverseTransactionLedger(approvedTx, user, 'edit_adjustment');
      const payload = { ...data, ...extraFields };
      const result = await base44.entities.Transaction.update(id, payload);
      queryClient.setQueryData(['staff-portal-transactions'], (old = []) => old.map(tx => tx.id === id ? { ...tx, ...payload, id } : tx));
      await postTransactionLedger({ ...payload, id }, user, 'edit_adjustment');
      writeAuditLog({ eventType: 'transaction_updated', transactionId: id, transactionRef: data.auto_ref, staff: data.staff, description: `Updated: ${data.customer_name}` });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-portal-transactions'] });
      toast({ title: 'Transaction updated', duration: 3000 });
    },
    onError: (error) => toast({ title: 'Update failed', description: error.message, duration: 5000 }),
  });

  const myStats = useMemo(() => {
    const mine = transactions.filter(tx => (tx.date || '').startsWith(todayDate));
    return {
      count: mine.length,
      cashTotal: mine.reduce((s, tx) => s + (Number(tx.cash_amount) || 0), 0),
      bankTotal: mine.reduce((s, tx) => s + (Number(tx.bank_amount) || 0), 0),
      pendingCount: mine.filter(tx => tx.status === 'Pending').length,
    };
  }, [transactions, todayDate]);



  // Attendance
  const [attendanceStatus, setAttendanceStatus] = useState(null);
  const [checkinTime, setCheckinTime] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    if (!user?.email) return;
    const today = moment().format('YYYY-MM-DD');
    base44.entities.StaffLog.filter({ staff_email: user.email, date: today }, '-timestamp', 5).then((logs) => {
      if (logs.length === 0 || logs[0].event === 'logout') {
        setAttendanceStatus('out');
        setCheckinTime(null);
      } else {
        setAttendanceStatus('in');
        // find first login of today
        const loginLog = [...logs].reverse().find(l => l.event === 'login');
        setCheckinTime(loginLog?.timestamp || null);
      }
    });
  }, [user?.email]);

  const [confirmCheckout, setConfirmCheckout] = useState(false);

  const handleAttendance = async () => {
    if (!user) return;
    // If checking out from hero card, show confirmation first
    if (attendanceStatus === 'in') { setConfirmCheckout(true); return; }
    await doAttendanceAction();
  };

  const doAttendanceAction = async () => {
    if (!user) return;
    setCheckingIn(true);
    const today = moment().format('YYYY-MM-DD');
    const now = new Date().toISOString();
    if (attendanceStatus === 'out') {
      await base44.entities.StaffLog.create({ staff_name: user.full_name, staff_email: user.email, event: 'login', timestamp: now, date: today });
      setAttendanceStatus('in');
      setCheckinTime(now);
      toast({ title: `✅ Checked in at ${moment().format('HH:mm')}`, duration: 3000 });
    } else {
      await base44.entities.StaffLog.create({ staff_name: user.full_name, staff_email: user.email, event: 'logout', logout_type: 'manual', timestamp: now, date: today });
      setAttendanceStatus('out');
      setCheckinTime(null);
      toast({ title: `👋 Checked out at ${moment().format('HH:mm')}`, duration: 3000 });
    }
    setCheckingIn(false);
    setConfirmCheckout(false);
  };

  const { data: myExpensesRaw = [] } = useQuery({
    queryKey: ['my-petty-expenses-today', user?.email, todayDate],
    queryFn: () => base44.entities.PettyExpense.filter({ recorded_by_email: user?.email }, '-created_date', 50),
    enabled: !!user?.email,
    staleTime: 30000,
  });
  const myExpensesToday = useMemo(() => myExpensesRaw.filter(e => (e.date || '').startsWith(todayDate)), [myExpensesRaw, todayDate]);
  const myExpensesTotal = myExpensesToday.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const { data: myRequestsRaw = [] } = useQuery({
    queryKey: ['my-txn-requests', user?.email],
    queryFn: () => base44.entities.TransactionRequest.filter({ requested_by_email: user?.email, status: 'Pending' }, '-created_date', 20),
    enabled: !!user?.email,
    staleTime: 30000,
  });
  const myRequests = myRequestsRaw;

  const filtered = useMemo(() => {
    const source = txScope === 'company' ? companyTransactions : transactions;
    const lowerSearch = search.toLowerCase();
    return source.filter(tx => {
      const matchesSearch = !search || [tx.auto_ref, tx.customer_name, tx.emirates_id, tx.mobile, tx.service_display].some(f => f?.toLowerCase().includes(lowerSearch));
      const matchesStatus = statusFilter === 'all' || tx.status === statusFilter;
      const matchesTxStatus = txStatusFilter === 'all' || tx.tx_status === txStatusFilter;
      const txDate = (tx.date || '').slice(0, 10);
      const matchesDate = txDate >= appliedDateFrom && txDate <= appliedDateTo;
      return matchesSearch && matchesStatus && matchesTxStatus && matchesDate;
    });
  }, [transactions, companyTransactions, txScope, search, statusFilter, txStatusFilter, appliedDateFrom, appliedDateTo]);

  // Bank & cash movements for the selected date range
  const { data: allBankMovements = [] } = useQuery({
    queryKey: ['staff-bank-movements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 200),
    staleTime: 60000,
  });
  const { data: allBalanceAdj = [] } = useQuery({
    queryKey: ['staff-balance-adj'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-date', 200),
    staleTime: 60000,
  });

  const filteredBankMovs = useMemo(() =>
    allBankMovements.filter(m => {
      const d = (m.date || m.created_date || '').slice(0, 10);
      return d >= appliedDateFrom && d <= appliedDateTo;
    }),
    [allBankMovements, appliedDateFrom, appliedDateTo]
  );
  const filteredCashMovs = useMemo(() =>
    allBalanceAdj.filter(a => {
      if (!a.reason?.startsWith('__cash_movement__')) return false;
      const d = (a.date || a.created_date || '').slice(0, 10);
      return d >= appliedDateFrom && d <= appliedDateTo;
    }),
    [allBalanceAdj, appliedDateFrom, appliedDateTo]
  );
  // Opening balance entries — read-only view, same source/date-filter rule as Admin's Transactions page
  const filteredOpeningBalances = useMemo(() =>
    allBalanceAdj.filter(a => {
      if (!a.reason?.startsWith('__opening__')) return false;
      const match = a.reason.match(/__opening__(\d{4}-\d{2}-\d{2})__(bank|cash)/);
      if (!match) return false;
      return match[1] >= appliedDateFrom && match[1] <= appliedDateTo;
    }),
    [allBalanceAdj, appliedDateFrom, appliedDateTo]
  );

  const bankMovTypeConfig = {
    deposit: { label: 'Deposit (Cash→Bank)', badge: 'bg-teal-500/10 text-teal-400 border-teal-500/30' },
    transfer: { label: 'Transfer (Bank→Out)', badge: 'bg-red-500/10 text-red-400 border-red-500/30' },
    receiving: { label: 'Receiving (Bank In)', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
    govt_fee_payment: { label: 'Govt Fee Payment', badge: 'bg-orange-500/10 text-orange-400 border-orange-500/30' },
  };
  const cashMovTypeConfig = {
    cash_in: { label: 'Cash In (Received)', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
    cash_out: { label: 'Cash Out (Paid)', badge: 'bg-red-500/10 text-red-400 border-red-500/30' },
    cash_transfer: { label: 'Cash Transfer', badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
  };
  const parseCashMovType = (reason) => {
    if (!reason?.startsWith('__cash_movement__')) return null;
    return reason.slice('__cash_movement__'.length).split(/[\s—]/)[0].trim();
  };
  const parseCashMovDesc = (reason) => {
    if (!reason?.startsWith('__cash_movement__')) return '';
    const after = reason.slice('__cash_movement__'.length);
    const i = after.indexOf(' — ');
    return i === -1 ? '' : after.slice(i + 3).trim();
  };

  const applyDateFilter = () => { setAppliedDateFrom(dateFrom); setAppliedDateTo(dateTo); setIsListOpen(true); setBankMovsExpanded(false); setCashMovsExpanded(false); setOpeningMovsExpanded(false); };
  const showTodayTransactions = () => {
    const t = moment().format('YYYY-MM-DD');
    setDateFrom(t); setDateTo(t); setAppliedDateFrom(t); setAppliedDateTo(t); setIsListOpen(true);
    setBankMovsExpanded(false); setCashMovsExpanded(false); setOpeningMovsExpanded(false);
  };
  const handleWhatsApp = (tx) => {
    const msg = `Dear ${tx.customer_name}, your ${tx.service_display} is processed. AED ${tx.received?.toFixed(2)} received. Thank you! - DLTS`;
    window.open(`https://wa.me/${tx.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
  };
  // Same column set as Admin's Transactions page export, for parity
  const exportCSV = () => {
    const headers = ['Date', 'Auto Ref', 'Customer', 'Emirates ID', 'Mobile', 'Service', 'Staff', 'Payment Mode', 'Status', 'Received', 'Cash', 'Bank', 'Deducted', 'Profit', 'Notes'];
    const rows = filtered.map(tx => [
      moment(tx.date).format('DD/MM/YYYY HH:mm'),
      tx.auto_ref || '',
      tx.customer_name || '',
      tx.emirates_id || '',
      tx.mobile || '',
      tx.service_display || tx.service_type || '',
      tx.staff || '',
      tx.payment_mode || '',
      tx.status || '',
      tx.received || 0,
      tx.cash_amount || 0,
      tx.bank_amount || 0,
      tx.deducted || 0,
      tx.profit || 0,
      tx.notes || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `transactions-${txScope}-${appliedDateFrom}-to-${appliedDateTo}.csv`; a.click();
    URL.revokeObjectURL(url);
  };
  const exportPDF = () => {
    downloadTransactionsPdf(filtered, `transactions-${txScope}-${moment().format('YYYYMMDD_HHmm')}.pdf`);
  };

  const handleBankMovSave = async (data) => {
    if (data.type === 'govt_fee_payment') {
      const mov = await base44.entities.BankMovement.create({ type: 'govt_fee_payment', amount: data.amount, description: data.description, date: data.date });
      return mov;
    }
    if (data.type === 'transfer') {
      const mov = await base44.entities.BankMovement.create({ type: 'transfer', amount: data.amount, description: data.description, date: data.date });
      return mov;
    }
    if (data.type === 'receiving') {
      const mov = await base44.entities.BankMovement.create({ type: 'receiving', amount: data.amount, description: data.description, date: data.date });
      if (data.is_advance && data.advance_customer_name) {
        const stamp = moment(data.date || new Date()).format('YYYYMMDD-HHmmss');
        await base44.entities.Transaction.create({ date: data.date || new Date().toISOString(), auto_ref: `RCV-${stamp}`, customer_name: data.advance_customer_name, mobile: data.advance_mobile || 'N/A', main_category: 'Bank Receiving', sub_category: 'Advance', service_type: 'Bank In', service_display: 'Receiving — Bank In (Advance)', reference_number: data.description || '', staff: user?.full_name || 'Staff', service_amount: data.amount, received: data.amount, advance_amount: data.amount, advance_remaining_amount: data.amount, bank_amount: data.amount, payment_mode: 'Bank', status: 'Advance', tx_status: 'Done', profit: 0, notes: data.advance_notes || data.description || 'Bank Receiving — Advance' });
      }
      return mov;
    }
    return await base44.entities.BankMovement.create(data);
  };

  const handleCashMovSave = async (data) => {
    const reason = `__cash_movement__${data.type}__${data.description || ''}`;
    await base44.entities.BalanceAdjustment.create({ balance_type: 'cash', direction: data.type === 'cash_in' ? 'credit' : 'debit', amount: data.amount, reason, adjusted_by: user?.full_name || 'Staff', adjusted_by_email: user?.email || '', balance_before: 0, balance_after: 0, date: data.date || new Date().toISOString() });
    toast({ title: data.type === 'cash_in' ? `Cash In recorded: ${data.amount} AED` : data.type === 'cash_out' ? `Cash Out recorded: ${data.amount} AED` : `Cash Transfer recorded: ${data.amount} AED`, duration: 3000 });
  };

  const handleEntryTypeSelect = (type) => {
    if (staffWaitingForOpening) { toast({ title: 'Waiting for Opening balance', description: "Admin must set today's opening balance first.", duration: 5000 }); return; }
    if (type === 'bank_movement' || type === 'opening_bank') return;
    setEditTx(null); setDraftTx(null); setFormOpen(true);
  };

  const notifCount = (myStats.pendingCount > 0 ? 1 : 0) + (myRequests.length > 0 ? 1 : 0) + (attendanceStatus === 'out' ? 1 : 0);
  const isStaffUser = user?.role === 'staff_portal' || user?.role === 'user';
  const profileInitials = useMemo(() => user?.full_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?', [user?.full_name]);
  const profilePic = user?.profile_picture || user?.avatar_url || null;

  if (!isStaffUser) return <Navigate to="/" replace />;

  // Show PIN lock screen if PIN set and not yet unlocked this session
  if (!pinUnlocked) {
    return <StaffPinLogin user={user} onSuccess={handlePinSuccess} onBack={() => { sessionStorage.setItem('staff_pin_unlocked', '1'); setPinUnlocked(true); }} />;
  }

  return (
    <div className="sp-page-bg min-h-screen flex flex-col text-white"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}>

      {/* ── TOP HEADER ── */}
      <header className="sticky top-0 z-40 flex items-center gap-3 px-4 shrink-0 border-b border-white/[0.07] bg-[#080b12]/90 backdrop-blur-2xl"
        style={{ paddingTop: `calc(env(safe-area-inset-top) + 0.625rem)`, paddingBottom: '0.625rem' }}>

        {/* Back button (shown on non-dashboard tabs) or Avatar */}
        {activeTab !== 'dashboard' ? (
          <button onClick={() => setActiveTab('dashboard')}
            className="shrink-0 h-8 w-8 rounded-full bg-white/10 border border-white/10 text-white/60 flex items-center justify-center hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : (
          <div className="relative shrink-0 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
            <div className="w-9 h-9 rounded-full overflow-hidden bg-white/10 border border-white/15 flex items-center justify-center">
              {profilePic
                ? <img src={profilePic} className="w-full h-full object-cover" alt="" />
                : <span className="text-white font-semibold text-xs">{profileInitials}</span>}
            </div>
            {attendanceStatus === 'in' && (
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-400 border border-[#080b12]" />
            )}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white leading-none truncate">
            {activeTab === 'dashboard' ? (user?.full_name || 'Staff') : activeTab === 'transactions' ? 'Transactions' : activeTab === 'report' ? 'Daily Report' : 'Hub'}
          </p>
          <p className="text-[10px] text-white/35 mt-0.5">{moment().format('ddd, D MMM YYYY')}</p>
        </div>

        {/* Notification bell */}
        <button className="relative h-8 w-8 rounded-full bg-white/10 border border-white/10 text-white/50 flex items-center justify-center hover:text-white transition-colors"
          onClick={() => setShowNotifications(v => !v)}>
          <Bell className="w-4 h-4" />
          {notifCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-amber-400 text-black text-[8px] font-bold flex items-center justify-center">
              {notifCount}
            </span>
          )}
        </button>

        {/* Settings (replaces LogOut — sign out is now inside settings) */}
        <button className="h-8 w-8 rounded-full bg-white/10 border border-white/10 text-white/50 flex items-center justify-center hover:text-white transition-colors"
          onClick={() => setSettingsOpen(true)}>
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* Pull-to-Refresh */}
      {(pullY > 10 || pullRefreshing) && (
        <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs overflow-hidden transition-all duration-200"
          style={{ height: pullRefreshing ? 36 : Math.min(pullY, 36) }}>
          <RefreshCw className={`w-4 h-4 ${pullRefreshing ? 'animate-spin' : ''}`} />
          {pullRefreshing ? 'Refreshing…' : pullY >= PULL_THRESHOLD ? 'Release to refresh' : 'Pull to refresh'}
        </div>
      )}

      {/* Notification slide-in */}
      {showNotifications && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={() => setShowNotifications(false)}>
          <div className="absolute top-0 right-0 h-full w-80 max-w-full"
            style={{ background: 'rgba(8,11,18,0.97)', backdropFilter: 'blur(24px)', borderLeft: '1px solid rgba(255,255,255,0.07)' }}
            onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-border flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground flex items-center gap-2"><Bell className="w-4 h-4" /> Notifications</span>
              <button onClick={() => setShowNotifications(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4">
              <NotificationsFeed transactions={transactions} requests={myRequests} attendanceStatus={attendanceStatus} onClose={() => setShowNotifications(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Opening balance warning bar */}
      {staffWaitingForOpening && (
        <div className="px-4 py-2 text-xs font-semibold text-amber-300 flex items-center gap-2"
          style={{ background: 'rgba(245,158,11,0.08)', borderBottom: '1px solid rgba(245,158,11,0.2)' }}>
          ⚠ Waiting for today's opening balance — contact admin to unlock new entries.
        </div>
      )}

      {/* ── MAIN CONTENT ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar pb-28">

        {/* ── DASHBOARD TAB ── */}
        {activeTab === 'dashboard' && (
          <div className="p-4 space-y-3">
            {/* Hero check-in card */}
            <StaffHeroCard
              user={user}
              attendanceStatus={attendanceStatus}
              checkingIn={checkingIn}
              onAttendance={handleAttendance}
              checkinTime={checkinTime}
              onNewTransaction={() => {
                if (staffWaitingForOpening) { toast({ title: 'Waiting for Opening balance', description: "Admin must set today's opening balance first.", duration: 5000 }); return; }
                setEditTx(null); setDraftTx(null); setFormOpen(true);
              }}
            />

            {/* Metric grid */}
            <StaffMetricGrid stats={myStats} sessionMinutes={sessionMinutes} transactions={transactions} checkinTime={checkinTime} />

            {/* Daily target + performance trend side by side on lg */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PremiumDailyTarget cashTotal={myStats.cashTotal} bankTotal={myStats.bankTotal} transactions={transactions} />
              <PerformanceTrendChart transactions={transactions} />
            </div>

            {/* Pending requests */}
            {myRequests.length > 0 && (
              <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3">
                <button className="flex items-center justify-between w-full text-sm font-medium text-blue-300"
                  onClick={() => setShowRequests(v => !v)}>
                  <span>{myRequests.length} request{myRequests.length > 1 ? 's' : ''} pending approval</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showRequests ? 'rotate-180' : ''}`} />
                </button>
                {showRequests && (
                  <div className="mt-2.5 space-y-1.5">
                    {myRequests.map(r => (
                      <div key={r.id} className="flex items-center gap-2 rounded-lg bg-white/5 border border-white/[0.06] px-3 py-2 text-xs">
                        <span className="font-mono text-white/70 shrink-0">{r.transaction_ref || r.transaction_id}</span>
                        <span className={`shrink-0 rounded px-1.5 py-0.5 font-semibold uppercase text-[10px] ${r.request_type === 'edit' ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-300'}`}>{r.request_type}</span>
                        <span className="text-white/25 ml-auto shrink-0">{moment(r.created_date).fromNow()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Pending tx banner */}
            {myStats.pendingCount > 0 && !dismissedPending && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 flex items-center gap-2">
                <button className="flex-1 text-left text-sm font-medium text-amber-300"
                  onClick={() => { setActiveTab('transactions'); setStatusFilter('Pending'); setIsListOpen(true); }}>
                  {myStats.pendingCount} pending transaction{myStats.pendingCount > 1 ? 's' : ''} — tap to view
                </button>
                <button onClick={() => setDismissedPending(true)} className="text-amber-400/40 hover:text-amber-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── TRANSACTIONS TAB ── */}
        {activeTab === 'transactions' && (
          <div className="p-4 space-y-3">
            {/* Action buttons */}
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-foreground">Transactions</span>
                <span className="text-xs text-muted-foreground font-mono">
                  {filtered.length + filteredOpeningBalances.length + filteredBankMovs.length + filteredCashMovs.length} records found
                </span>
              </div>

              {/* Scope toggle: My Transactions vs Company Transactions */}
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 p-1 mb-3 w-fit">
                <button
                  onClick={() => setTxScope('mine')}
                  className={[
                    'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    txScope === 'mine' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground'
                  ].join(' ')}>
                  <User className="w-3.5 h-3.5" /> My Transactions
                </button>
                <button
                  onClick={() => setTxScope('company')}
                  className={[
                    'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    txScope === 'company' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground'
                  ].join(' ')}>
                  <Users className="w-3.5 h-3.5" /> Company Transactions
                  {isLoadingCompany && txScope === 'company' && <RefreshCw className="w-3 h-3 animate-spin" />}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={exportPDF} className="gap-1.5 text-xs h-8">
                  <Download className="w-3 h-3" /> PDF
                </Button>
                <Button size="sm" variant="outline" onClick={exportCSV} className="gap-1.5 text-xs h-8">
                  <Download className="w-3 h-3" /> CSV
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowDrafts(v => !v)} className="gap-1.5 text-xs h-8 border-amber-500/40 text-amber-300 hover:bg-amber-500/10">
                  <PenLine className="w-3 h-3" /> Drafts
                </Button>
                <Button size="sm" variant="outline" onClick={() => setPettyExpenseOpen(true)} className="gap-1.5 text-xs h-8 border-rose-500/40 text-rose-300 hover:bg-rose-500/10">
                  <Plus className="w-3 h-3" /> Petty Expense
                </Button>
                <Button size="sm" variant="outline" onClick={() => setAdvancePaymentOpen(true)} className="gap-1.5 text-xs h-8 border-orange-500/40 text-orange-300 hover:bg-orange-500/10">
                  <Plus className="w-3 h-3" /> Advance
                </Button>
                <Button size="sm" variant="outline" onClick={() => setCashMovOpen(true)} className="gap-1.5 text-xs h-8 border-amber-500/40 text-amber-300 hover:bg-amber-500/10">
                  <Wallet className="w-3 h-3" /> Cash Movement
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBankMovOpen(true)} className="gap-1.5 text-xs h-8 border-teal-500/40 text-teal-300 hover:bg-teal-500/10">
                  <Building2 className="w-3 h-3" /> Bank Movement
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setReceiptLookupOpen(true); setLookupRef(''); setLookupError(''); }} className="gap-1.5 text-xs h-8">
                  <Receipt className="w-3 h-3" /> Receipt
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    if (staffWaitingForOpening) { toast({ title: 'Waiting for Opening balance', description: "Admin must set today's opening balance first.", duration: 5000 }); return; }
                    setEntryTypeOpen(true);
                  }}
                  disabled={staffWaitingForOpening}
                  className="gap-1.5 text-xs h-8 ml-auto bg-primary hover:bg-primary/90 text-primary-foreground">
                  <Plus className="w-3.5 h-3.5" /> New Entry
                </Button>
              </div>

              {/* My expenses today */}
              <div className="border-t border-border mt-3 pt-3">
                <button onClick={() => setShowExpenses(v => !v)}
                  className="flex items-center justify-between w-full text-sm font-medium text-foreground/70 hover:text-foreground transition-colors">
                  <span>My Expenses Today</span>
                  <span className="flex items-center gap-2">
                    <span className="text-rose-400 font-mono text-sm">{myExpensesTotal.toFixed(2)} AED</span>
                    <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-300 ${showExpenses ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${showExpenses ? 'max-h-64 mt-2.5' : 'max-h-0'}`}>
                  {myExpensesToday.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No expenses recorded today.</p>
                  ) : myExpensesToday.map(e => (
                    <div key={e.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/30 border border-border px-3 py-2 mb-1.5">
                      <span className="text-[11px] font-semibold text-rose-400">{e.category}</span>
                      <span className="text-[11px] text-muted-foreground flex-1 truncate mx-2">{e.description}</span>
                      <span className="text-[11px] font-mono text-foreground/70 shrink-0">{Number(e.amount).toFixed(2)} AED</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Drafts panel */}
            {showDrafts && (
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground flex items-center gap-2"><PenLine className="w-4 h-4" /> Saved Drafts</span>
                  <button onClick={() => setShowDrafts(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
                </div>
                <DraftsList onContinue={(draft) => { setEditTx(null); setDraftTx(draft); setFormOpen(true); }} />
              </div>
            )}

            {/* Filters */}
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-3">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Filters</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search TXN #, name, EID, mobile..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-8 text-xs h-9"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-32 text-xs h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    {['Paid','Pending','Partial','Advance','Cancelled','Refunded'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={txStatusFilter} onValueChange={setTxStatusFilter}>
                  <SelectTrigger className="w-36 text-xs h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All TX Status</SelectItem>
                    <SelectItem value="Done">TX Done</SelectItem>
                    <SelectItem value="Pending">TX Pending</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">From</span>
                  <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36 text-xs h-9" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">To</span>
                  <Input type="date" value={dateTo} onChange={e => { if (e.target.value >= dateFrom) setDateTo(e.target.value); }} className="w-36 text-xs h-9" />
                </div>
                <Button size="sm" variant="outline" onClick={showTodayTransactions} className="h-9 text-xs rounded-full px-4">Today</Button>
                <Button size="sm" onClick={applyDateFilter} className="h-9 text-xs rounded-full px-4">Apply</Button>
              </div>
            </div>

            {/* Opening Balance Entries collapsible table — read-only (edit/delete is admin-only on the Admin page too) */}
            {filteredOpeningBalances.length > 0 && (
              <div className="rounded-xl border border-teal-500/30 bg-card overflow-hidden">
                <button
                  onClick={() => setOpeningMovsExpanded(v => !v)}
                  className="w-full px-4 py-2.5 flex items-center gap-2 bg-teal-500/[0.06] hover:bg-teal-500/[0.10] transition-colors">
                  <Landmark className="w-3.5 h-3.5 text-teal-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-teal-400">Opening Balance Entries</span>
                  <span className="text-[10px] text-teal-500 ml-1">{filteredOpeningBalances.length} entr{filteredOpeningBalances.length === 1 ? 'y' : 'ies'}</span>
                  <ChevronDown className={`w-4 h-4 text-teal-400 ml-auto transition-transform ${openingMovsExpanded ? 'rotate-180' : ''}`} />
                </button>
                {openingMovsExpanded && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40 text-[10px] font-bold uppercase text-teal-500/70 bg-card">
                          <th className="px-3 py-2 text-left">Ref</th>
                          <th className="px-3 py-2 text-left">Date</th>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-3 py-2 text-left">Added By</th>
                          <th className="px-3 py-2 text-right">Amount (AED)</th>
                          <th className="px-3 py-2 text-left">Mode</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOpeningBalances.map(adj => {
                          const match = adj.reason?.match(/__opening__(\d{4}-\d{2}-\d{2})__(bank|cash)/);
                          const adjDate = match ? match[1] : (adj.date || '').slice(0, 10);
                          const isBank = match?.[2] === 'bank';
                          const modeLabel = isBank ? 'Bank' : 'Cash';
                          const modeColor = isBank ? 'text-teal-400' : 'text-amber-400';
                          const refLabel = `OPEN-${moment(adjDate).format('YYYYMMDD')}-${isBank ? 'BANK' : 'CASH'}`;
                          return (
                            <tr key={adj.id} className="border-b border-border/20 hover:bg-teal-500/[0.03] transition-colors">
                              <td className="px-3 py-2 text-xs font-mono font-bold text-teal-300">{adj.ref || refLabel}</td>
                              <td className="px-3 py-2 text-xs font-mono text-muted-foreground">
                                {moment(adjDate).format('DD MMM YY')}
                                <span className="block text-[10px] opacity-60">{moment(adj.date).format('HH:mm')}</span>
                              </td>
                              <td className="px-3 py-2">
                                <span className={`text-sm font-semibold ${modeColor}`}>Opening {modeLabel} Balance</span>
                              </td>
                              <td className="px-3 py-2 text-xs text-white/40">{adj.adjusted_by || '—'}</td>
                              <td className="px-3 py-2 text-right font-mono text-sm font-bold text-teal-300">{(adj.amount || 0).toFixed(2)}</td>
                              <td className="px-3 py-2">
                                <span className={`text-[10px] px-2 py-0.5 rounded ${isBank ? 'bg-teal-500/10 text-teal-400' : 'bg-amber-500/10 text-amber-400'}`}>{modeLabel}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Bank Movements collapsible table */}
            {filteredBankMovs.length > 0 && (
              <div className="rounded-xl border border-teal-500/30 bg-card overflow-hidden">
                <button
                  onClick={() => setBankMovsExpanded(v => !v)}
                  className="w-full px-4 py-2.5 flex items-center gap-2 bg-teal-500/[0.06] hover:bg-teal-500/[0.10] transition-colors">
                  <Building2 className="w-3.5 h-3.5 text-teal-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-teal-400">Bank Movements</span>
                  <span className="text-[10px] text-teal-500 ml-1">{filteredBankMovs.length}</span>
                  <ChevronDown className={`w-4 h-4 text-teal-400 ml-auto transition-transform ${bankMovsExpanded ? 'rotate-180' : ''}`} />
                </button>
                {bankMovsExpanded && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40 text-[10px] font-bold uppercase text-teal-500/70 bg-card">
                          <th className="px-3 py-2 text-left">Ref</th>
                          <th className="px-3 py-2 text-left">Date</th>
                          <th className="px-3 py-2 text-left">Type</th>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-3 py-2 text-right">Amount (AED)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBankMovs.map((mov, idx) => {
                          const cfg = bankMovTypeConfig[mov.type] || { label: mov.type, badge: 'bg-white/5 text-white/40 border-white/10' };
                          const autoRef = `BNK-${moment(mov.date || mov.created_date).format('YYYYMMDD')}-${String(idx + 1).padStart(4, '0')}`;
                          return (
                            <tr key={mov.id} className="border-b border-border/20 hover:bg-teal-500/[0.03] transition-colors">
                              <td className="px-3 py-2 text-xs font-mono font-bold text-teal-300">{autoRef}</td>
                              <td className="px-3 py-2 text-xs font-mono text-muted-foreground">
                                {moment(mov.date || mov.created_date).format('DD MMM YY')}
                                <span className="block text-[10px] opacity-60">{moment(mov.date || mov.created_date).format('HH:mm')}</span>
                              </td>
                              <td className="px-3 py-2">
                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${cfg.badge}`}>{cfg.label}</span>
                              </td>
                              <td className="px-3 py-2 text-xs text-white/60">{mov.description || '—'}</td>
                              <td className="px-3 py-2 text-right font-mono text-sm font-bold text-teal-300">{(mov.amount || 0).toFixed(2)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Cash Movements collapsible table */}
            {filteredCashMovs.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-card overflow-hidden">
                <button
                  onClick={() => setCashMovsExpanded(v => !v)}
                  className="w-full px-4 py-2.5 flex items-center gap-2 bg-amber-500/[0.06] hover:bg-amber-500/[0.10] transition-colors">
                  <Wallet className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Cash Movements</span>
                  <span className="text-[10px] text-amber-500 ml-1">{filteredCashMovs.length}</span>
                  <ChevronDown className={`w-4 h-4 text-amber-400 ml-auto transition-transform ${cashMovsExpanded ? 'rotate-180' : ''}`} />
                </button>
                {cashMovsExpanded && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40 text-[10px] font-bold uppercase text-amber-500/70 bg-card">
                          <th className="px-3 py-2 text-left">Ref</th>
                          <th className="px-3 py-2 text-left">Date</th>
                          <th className="px-3 py-2 text-left">Type</th>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-3 py-2 text-left">By</th>
                          <th className="px-3 py-2 text-right">Amount (AED)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCashMovs.map((adj, idx) => {
                          const movType = parseCashMovType(adj.reason);
                          const desc = parseCashMovDesc(adj.reason);
                          const cfg = cashMovTypeConfig[movType] || { label: movType || 'Movement', badge: 'bg-white/5 text-white/40 border-white/10' };
                          const autoRef = `CSH-${moment(adj.date || adj.created_date).format('YYYYMMDD')}-${String(idx + 1).padStart(4, '0')}`;
                          return (
                            <tr key={adj.id} className="border-b border-border/20 hover:bg-amber-500/[0.03] transition-colors">
                              <td className="px-3 py-2 text-xs font-mono font-bold text-amber-300">{autoRef}</td>
                              <td className="px-3 py-2 text-xs font-mono text-muted-foreground">
                                {moment(adj.date || adj.created_date).format('DD MMM YY')}
                                <span className="block text-[10px] opacity-60">{moment(adj.date || adj.created_date).format('HH:mm')}</span>
                              </td>
                              <td className="px-3 py-2">
                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${cfg.badge}`}>{cfg.label}</span>
                              </td>
                              <td className="px-3 py-2 text-xs text-white/60">{desc || '—'}</td>
                              <td className="px-3 py-2 text-xs text-white/40">{adj.adjusted_by || '—'}</td>
                              <td className="px-3 py-2 text-right font-mono text-sm font-bold text-amber-300">{(adj.amount || 0).toFixed(2)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Regular Transactions — collapsible section header matches Admin's Transactions page.
                NOTE: onEdit / onDelete below are the existing staff permission rules and were left untouched:
                staff can never delete (onDelete stays undefined) and can only edit their own transactions
                (enforced in the TransactionForm onSubmit handler above). */}
            {isListOpen && (
              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <button
                  onClick={() => setTxTableExpanded(v => !v)}
                  className="w-full px-4 py-2.5 flex items-center gap-2 bg-blue-500/[0.06] hover:bg-blue-500/[0.10] transition-colors">
                  <Landmark className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-blue-400">Regular Transactions</span>
                  <span className="text-[10px] text-blue-500 ml-1">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</span>
                  <ChevronDown className={`w-4 h-4 text-blue-400 ml-auto transition-transform ${txTableExpanded ? 'rotate-180' : ''}`} />
                </button>
                {txTableExpanded && (
                  txScope === 'company' && isLoadingCompany && companyTransactions.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Loading company transactions…
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <TransactionTable
                        transactions={filtered}
                        onEdit={(tx) => { setEditTx(tx); setFormOpen(true); }}
                        onDelete={undefined}
                        onWhatsApp={handleWhatsApp}
                        onReceipt={(tx) => setReceiptTx(tx)}
                        onRequest={(tx, type) => setRequestDialog({ tx, type })}
                        onPayGovtFee={undefined}
                        onCreateInvoice={(tx) => setInvoiceTx(tx)}
                        onToggleMute={undefined}
                        selectedIds={[]}
                        onSelectionChange={undefined}
                        showStaffColumn={txScope === 'company'}
                      />
                    </div>
                  )
                )}
              </div>
            )}

            {!isListOpen && (
              <button onClick={applyDateFilter}
                className="flex w-full items-center justify-center rounded-xl border border-border bg-card py-10 text-sm text-muted-foreground hover:text-foreground transition-colors">
                Tap Apply or Today to show transactions
              </button>
            )}
          </div>
        )}

        {/* ── DAILY REPORT TAB ── */}
        {activeTab === 'report' && (
          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold text-foreground mb-3">Today's Summary</h2>
              <WeeklySummaryChart transactions={transactions} onClose={null} />
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold text-foreground mb-3">Performance Trend</h2>
              <PerformanceTrendChart transactions={transactions} />
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold text-foreground mb-3">Staff Leaderboard</h2>
              <StaffLeaderboard currentUserName={user?.full_name} onClose={null} />
            </div>
          </div>
        )}

        {/* ── HUB TAB ── */}
        {activeTab === 'hub' && (
          <StaffHubTab
            transactions={transactions}
            user={user}
            attendanceStatus={attendanceStatus}
            checkinTime={checkinTime}
            onAttendance={doAttendanceAction}
            checkingIn={checkingIn}
          />
        )}
      </div>

      {/* ── BOTTOM NAV (same style as admin portal) ── */}
      <nav className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-3 py-2 backdrop-blur-xl shadow-[0_18px_45px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] select-none">
        <div className="flex items-center gap-3 sm:gap-4">
          {NAV_TABS.map(({ id, icon: Icon, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                aria-label={label}
                title={label}
                className={[
                  'nav-bubble group relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border text-white/82 transition-all duration-200 sm:h-16 sm:w-16',
                  active
                    ? 'border-cyan-200/65 bg-white/[0.16] text-white shadow-[0_0_22px_rgba(34,211,238,0.28),inset_0_2px_16px_rgba(255,255,255,0.22)]'
                    : 'border-white/16 bg-white/[0.06] shadow-[inset_0_1px_12px_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.30)] hover:-translate-y-1 hover:border-cyan-200/45 hover:text-white hover:bg-white/[0.1]'
                ].join(' ')}
              >
                <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_22%,rgba(255,255,255,0.22),transparent_34%),radial-gradient(circle_at_72%_82%,rgba(34,211,238,0.08),transparent_48%)]" />
                <Icon className={['relative z-10 h-6 w-6 transition-transform duration-200 group-hover:scale-110', active && 'text-cyan-50'].filter(Boolean).join(' ')} />
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── FLOATING CHAT BUTTON ── */}
      <QuickChatButton user={user} />

      {/* ── MODALS ── */}
      <EntryTypeDialog open={entryTypeOpen} onOpenChange={setEntryTypeOpen} onSelect={handleEntryTypeSelect} isAdmin={false} />
      <ReceiptModal open={!!receiptTx} onOpenChange={(v) => { if (!v) setReceiptTx(null); }} transaction={receiptTx} />
      <InvoicePreviewModal open={!!invoiceTx} onOpenChange={(v) => { if (!v) setInvoiceTx(null); }} transaction={invoiceTx} />
      {requestDialog && (
        <TransactionRequestDialog open={!!requestDialog} onClose={() => setRequestDialog(null)} transaction={requestDialog.tx} defaultType={requestDialog.type} />
      )}

      <TransactionForm
        open={formOpen}
        onOpenChange={(v) => { setFormOpen(v); if (!v) setDraftTx(null); }}
        editData={editTx}
        draftData={draftTx}
        onDraftSaved={() => { queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] }); setShowDrafts(true); }}
        onSubmit={(data, draftId) => {
          const currentEditTx = editTx;
          setFormOpen(false); setEditTx(null); setDraftTx(null);
          if (currentEditTx) {
            const isOwn = currentEditTx.staff === user?.full_name || currentEditTx.created_by === user?.email;
            if (!isOwn && !currentEditTx.edit_approved) { toast({ title: 'Edit request required', description: 'You can only edit your own transactions.', duration: 4000 }); return; }
            updateTx.mutate({ id: currentEditTx.id, data, approvedTx: currentEditTx });
          } else {
            const optimisticTx = { ...data, id: `opt-${Date.now()}`, created_date: new Date().toISOString() };
            queryClient.setQueryData(['staff-portal-transactions', user?.full_name], (old = []) => [optimisticTx, ...old]);
            setReceiptTx(optimisticTx);
            createTx.mutate({ data, draftId });
          }
        }}
      />

      {/* Bank Movement overlay */}
      {bankMovOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4" onClick={() => setBankMovOpen(false)}>
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <BankMovementDialog open={bankMovOpen} onOpenChange={setBankMovOpen} date={todayDate} cashOnHand={myStats.cashTotal} onSave={handleBankMovSave} />
          </div>
        </div>
      )}

      {/* Cash Movement overlay */}
      {cashMovOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4" onClick={() => setCashMovOpen(false)}>
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <CashMovementDialog open={cashMovOpen} onOpenChange={setCashMovOpen} date={todayDate} cashOnHand={myStats.cashTotal} onSave={handleCashMovSave} />
          </div>
        </div>
      )}

      {/* Petty Expense overlay */}
      {pettyExpenseOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4" onClick={() => setPettyExpenseOpen(false)}>
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <PettyExpenseSection selectedDate={todayDate} />
            <button onClick={() => setPettyExpenseOpen(false)} className="mt-3 w-full text-center text-sm text-white/30 hover:text-white/60">Close</button>
          </div>
        </div>
      )}

      {/* Advance Payment overlay */}
      {advancePaymentOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4" onClick={() => setAdvancePaymentOpen(false)}>
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <AdvancePaymentSection selectedDate={todayDate} />
            <button onClick={() => setAdvancePaymentOpen(false)} className="mt-3 w-full text-center text-sm text-white/30 hover:text-white/60">Close</button>
          </div>
        </div>
      )}

      {/* Receipt Lookup */}
      <Dialog open={receiptLookupOpen} onOpenChange={(v) => { setReceiptLookupOpen(v); if (!v) { setLookupRef(''); setLookupError(''); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Receipt className="w-4 h-4 text-cyan-400" /> Quick Receipt Lookup</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="TXN-20260613-0001" value={lookupRef} onChange={e => { setLookupRef(e.target.value); setLookupError(''); }}
              onKeyDown={e => { if (e.key === 'Enter') { const found = transactions.find(t => t.auto_ref?.toLowerCase() === lookupRef.toLowerCase()); if (found) { setReceiptLookupOpen(false); setReceiptTx(found); } else setLookupError('Transaction not found.'); }}}
              className="font-mono" />
            {lookupError && <p className="text-xs text-red-400">{lookupError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setReceiptLookupOpen(false)}>Cancel</Button>
              <Button size="sm" className="bg-cyan-600 hover:bg-cyan-500 text-white" onClick={() => {
                const found = transactions.find(t => t.auto_ref?.toLowerCase() === lookupRef.toLowerCase());
                if (found) { setReceiptLookupOpen(false); setReceiptTx(found); } else setLookupError('Transaction not found.');
              }}><Search className="w-3.5 h-3.5" /> Search</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Checkout confirmation */}
      <Dialog open={confirmCheckout} onOpenChange={setConfirmCheckout}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader><DialogTitle>Confirm Check Out</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Record your leaving time as <strong>{moment().format('HH:mm')}</strong>?</p>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmCheckout(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={doAttendanceAction} disabled={checkingIn}>
              {checkingIn ? 'Saving…' : 'Check Out'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Logout confirmation */}
      <Dialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader><DialogTitle>Sign Out</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to sign out?</p>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmLogout(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={() => { sessionStorage.removeItem('staff_pin_unlocked'); logout(true, 'manual'); }}>Sign Out</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings drawer */}
      <StaffSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        onLogout={() => { setSettingsOpen(false); setConfirmLogout(true); }}
      />
    </div>
  );
}