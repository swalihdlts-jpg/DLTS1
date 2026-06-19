import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { Landmark, Pencil, Trash2 as TrashIcon, ChevronDown, ChevronUp } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Banknote, Loader2 } from 'lucide-react';
import { Plus, Search, X, Download, PenLine, RefreshCw, Upload, Trash2 } from 'lucide-react';
import TransactionTable from '@/components/transactions/TransactionTable';
import TransactionForm from '@/components/transactions/TransactionForm';
import ReceiptModal from '@/components/transactions/ReceiptModal';
import InvoicePreviewModal from '@/components/transactions/InvoicePreviewModal';
import TransactionRequestDialog from '@/components/transactions/TransactionRequestDialog';
import DraftsList from '@/components/transactions/DraftsList';
import CsvImportTransactionsModal from '@/components/transactions/CsvImportTransactionsModal';
import EntryTypeDialog from '@/components/transactions/EntryTypeDialog';
import BankMovementEntryDialog from '@/components/transactions/BankMovementEntryDialog';
import OpeningBalanceEntryDialog from '@/components/transactions/OpeningBalanceEntryDialog';
import PettyExpenseSection from '@/components/daily/PettyExpenseSection';
import AdvancePaymentSection from '@/components/daily/AdvancePaymentSection';
import BankMovementDialogComponent from '@/components/daily/BankMovementDialog';
import CashMovementDialog from '@/components/daily/CashMovementDialog';
import { computeDailyBalances } from '@/lib/accounting';
import { toast } from 'sonner';
import { useAuth } from '@/lib/AuthContext';
import { postTransactionLedger, reverseTransactionLedger, writeAuditLog } from '@/lib/accounting';
import moment from 'moment';
import { useNavigate } from 'react-router-dom';
import { downloadTransactionsPdf } from '@/components/common/exportPdf';
import useTransactionHistory from '@/hooks/useTransactionHistory';

export default function Transactions() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [formOpen, setFormOpen] = useState(false);
  const [entryTypeOpen, setEntryTypeOpen] = useState(false);
  const [bankMovementOpen, setBankMovementOpen] = useState(false);
  const [openingBalanceOpen, setOpeningBalanceOpen] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [draftTx, setDraftTx] = useState(null);
  const [showDrafts, setShowDrafts] = useState(false);
  const [receiptTx, setReceiptTx] = useState(null);
  const [invoiceTx, setInvoiceTx] = useState(null);
  const [requestDialog, setRequestDialog] = useState(null);
  const [govtFeeDialog, setGovtFeeDialog] = useState(null);
  const [payingFee, setPayingFee] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const today = moment().format('YYYY-MM-DD');
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [appliedDateFrom, setAppliedDateFrom] = useState(today);
  const [appliedDateTo, setAppliedDateTo] = useState(today);
  const [isListOpen, setIsListOpen] = useState(true);
  const [openingCollapsed, setOpeningCollapsed] = useState(true);
  const [bankMovCollapsed, setBankMovCollapsed] = useState(true);
  const [cashMovCollapsed, setCashMovCollapsed] = useState(true);
  const [txCollapsed, setTxCollapsed] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showImport, setShowImport] = useState(false);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [savingBankMovement, setSavingBankMovement] = useState(false);
  const [pettyExpenseOpen, setPettyExpenseOpen] = useState(false);
  const [advancePaymentOpen, setAdvancePaymentOpen] = useState(false);
  const [bankMovementOpen2, setBankMovementOpen2] = useState(false);
  const [cashMovementOpen, setCashMovementOpen] = useState(false);
  const [editOpeningAdj, setEditOpeningAdj] = useState(null);
  const [editOpeningVal, setEditOpeningVal] = useState('');
  const [savingOpeningEdit, setSavingOpeningEdit] = useState(false);
  const todayDate = today;

  const { data: transactions = [], isLoading, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500)
  });

  const { data: allMovements = [] } = useQuery({
    queryKey: ['bankMovements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 500)
  });

  const { data: allAdjustments2 = [] } = useQuery({
    queryKey: ['balance-adjustments'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-date', 500)
  });

  const cashOnHand = useMemo(() => {
    const bal = computeDailyBalances(transactions, allMovements, allAdjustments2, todayDate);
    return bal.closingCash || 0;
  }, [transactions, allMovements, allAdjustments2, todayDate]);

  const { data: balanceAdjustments = [] } = useQuery({
    queryKey: ['balance-adjustments'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-date', 500)
  });

  const { data: openingStatus } = useQuery({
    queryKey: ['opening-balance-status', moment().format('YYYY-MM-DD')],
    queryFn: async () => (await base44.functions.invoke('getOpeningBalanceStatus', { date: moment().format('YYYY-MM-DD') })).data,
    enabled: !isAdmin
  });

  const { recordSnapshot } = useTransactionHistory({ transactions, queryClient, toast });

  const todayOpeningAdded = isAdmin ?
  balanceAdjustments.some((item) => item.reason?.startsWith(`__opening__${moment().format('YYYY-MM-DD')}__bank`)) :
  !!openingStatus?.hasOpening;
  const staffWaitingForOpening = !isAdmin && openingStatus && !todayOpeningAdded;

  const deleteBankMovementIfExists = async (movementId) => {
    if (!movementId) return;
    const existing = await base44.entities.BankMovement.filter({ id: movementId });
    if (existing.length > 0) await base44.entities.BankMovement.delete(movementId);
  };

  // Pull-to-Refresh state
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [pullY, setPullY] = useState(0);
  const pullStartY = useRef(null);
  const PULL_THRESHOLD = 70;

  const handleTouchStart = useCallback((e) => {
    const scrollEl = e.currentTarget;
    if (scrollEl.scrollTop === 0) {
      pullStartY.current = e.touches[0].clientY;
    }
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (pullStartY.current === null) return;
    const delta = e.touches[0].clientY - pullStartY.current;
    if (delta > 0) {
      setPullY(Math.min(delta * 0.5, PULL_THRESHOLD + 10));
    }
  }, []);

  const handleTouchEnd = useCallback(async () => {
    if (pullY >= PULL_THRESHOLD) {
      setPullRefreshing(true);
      await refetch();
      setPullRefreshing(false);
    }
    pullStartY.current = null;
    setPullY(0);
  }, [pullY, refetch]);

  const createTx = useMutation({
    mutationFn: async ({ data, draftId }) => {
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
      writeAuditLog({
        eventType: 'transaction_created',
        transactionId: tx.id,
        transactionRef: data.auto_ref,
        staff: data.staff,
        cashDelta: ['Paid', 'Partial', 'Advance'].includes(data.status) && data.payment_mode === 'Cash' ? data.received || data.advance_amount || 0 : data.cash_amount || 0,
        bankDelta: data.payment_mode === 'Bank' ? Math.max(0, Number(data.received || 0) - Number(data.advance_used_amount || 0)) : data.bank_amount || 0,
        description: `New: ${data.customer_name} — ${data.service_display} — ${data.received} AED`
      });
      return tx;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });
      toast.success('Transaction added');
    }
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
      queryClient.setQueryData(['transactions'], (old = []) => old.map((tx) => tx.id === id ? { ...tx, ...payload, id } : tx));
      await postTransactionLedger({ ...payload, id }, user, 'edit_adjustment');
      writeAuditLog({
        eventType: 'transaction_updated',
        transactionId: id,
        transactionRef: data.auto_ref,
        staff: data.staff,
        description: `Updated: ${data.customer_name} — ${data.service_display}${approvedTx?.edit_approved ? ' (approved correction)' : ''}`
      });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['tx-requests-all'] });
      toast.success('Transaction updated');
    },
    onError: (error) => {
      console.error('Transaction update failed:', error);
      toast.error(error.message || 'Could not save transaction changes.');
    }
  });

  const deleteTx = useMutation({
    mutationFn: async (tx) => {
      recordSnapshot();
      const allRequests = await base44.entities.TransactionRequest.filter({ transaction_id: tx.id, status: 'Pending' });
      for (const req of allRequests) {
        await base44.entities.TransactionRequest.update(req.id, { status: 'Approved', admin_note: 'Auto-closed: transaction deleted', reviewed_at: new Date().toISOString() });
      }
      await reverseTransactionLedger(tx, user, 'delete_reversal');
      if (tx.transaction_type === 'GOVT_FEE_DEDUCTION' && tx.linked_txn_id) {
        await base44.entities.Transaction.update(tx.linked_txn_id, {
          govt_fee_status: 'Pending',
          govt_fee_paid_date: '',
          govt_fee_bank_movement_id: '',
          deducted_paid: 0,
          fees_paid_from_bank: false
        });
        await deleteBankMovementIfExists(tx.govt_fee_bank_movement_id);
      }
      if (tx.main_category === 'Bank Movement' && tx.linked_txn_id) {
        await deleteBankMovementIfExists(tx.linked_txn_id);
      }
      await deleteBankMovementIfExists(tx.govt_fee_bank_movement_id);
      const linkedDeductions = await base44.entities.Transaction.filter({ linked_txn_id: tx.id, transaction_type: 'GOVT_FEE_DEDUCTION' });
      for (const deduction of linkedDeductions) {
        await deleteBankMovementIfExists(deduction.govt_fee_bank_movement_id);
        await base44.entities.Transaction.delete(deduction.id);
      }
      writeAuditLog({
        eventType: 'transaction_deleted',
        transactionId: tx.id,
        transactionRef: tx.auto_ref,
        staff: tx.staff,
        description: `Deleted: ${tx.customer_name} — ${tx.service_display} — ${tx.received} AED`
      });
      return base44.entities.Transaction.delete(tx.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      queryClient.invalidateQueries({ queryKey: ['tx-requests-all'] });
      queryClient.invalidateQueries({ queryKey: ['tx-requests'] });
    }
  });

  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    for (const id of selectedIds) {
      const tx = transactions.find((t) => t.id === id);
      if (tx) await deleteTx.mutateAsync(tx);
    }
    setSelectedIds([]);
    setBulkDeleting(false);
    setBulkDeleteConfirm(false);
  };

  const filtered = transactions.filter((tx) => {
    const matchesSearch = !search || [tx.auto_ref, tx.customer_name, tx.emirates_id, tx.mobile, tx.service_display].some((f) => f?.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || tx.status === statusFilter;
    const matchesTxStatus = txStatusFilter === 'all' || tx.tx_status === txStatusFilter;
    const txDate = moment(tx.date);
    const matchesDate = txDate.isSameOrAfter(appliedDateFrom, 'day') && txDate.isSameOrBefore(appliedDateTo, 'day');
    return matchesSearch && matchesStatus && matchesTxStatus && matchesDate;
  });

  const filteredOpeningBalances = useMemo(() => {
    return balanceAdjustments.filter((adj) => {
      if (!adj.reason?.startsWith('__opening__')) return false;
      const match = adj.reason.match(/__opening__(\d{4}-\d{2}-\d{2})__(bank|cash)/);
      if (!match) return false;
      const adjDate = moment(match[1]);
      const matchesSearch = !search || 'opening balance'.includes(search.toLowerCase()) || adj.ref && adj.ref.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all';
      const matchesDate = adjDate.isSameOrAfter(appliedDateFrom, 'day') && adjDate.isSameOrBefore(appliedDateTo, 'day');
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [balanceAdjustments, isListOpen, search, statusFilter, appliedDateFrom, appliedDateTo]);

  const filteredBankMovements = useMemo(() => {
    return allMovements.filter((mov) => {
      const movDate = moment(mov.date || mov.created_date);
      const matchesSearch = !search || (mov.description || '').toLowerCase().includes(search.toLowerCase()) || mov.type?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all';
      const matchesDate = movDate.isSameOrAfter(appliedDateFrom, 'day') && movDate.isSameOrBefore(appliedDateTo, 'day');
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [allMovements, isListOpen, search, statusFilter, appliedDateFrom, appliedDateTo]);

  const filteredCashMovements = useMemo(() => {
    return balanceAdjustments.filter((adj) => {
      if (!adj.reason?.startsWith('__cash_movement__')) return false;
      const movDate = moment(adj.date || adj.created_date);
      const matchesSearch = !search || (adj.reason || '').toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all';
      const matchesDate = movDate.isSameOrAfter(appliedDateFrom, 'day') && movDate.isSameOrBefore(appliedDateTo, 'day');
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [balanceAdjustments, isListOpen, search, statusFilter, appliedDateFrom, appliedDateTo]);

  const [editBankMov, setEditBankMov] = useState(null);
  const [editBankMovVal, setEditBankMovVal] = useState('');
  const [savingBankMovEdit, setSavingBankMovEdit] = useState(false);
  const [editCashMov, setEditCashMov] = useState(null);
  const [editCashMovVal, setEditCashMovVal] = useState('');
  const [savingCashMovEdit, setSavingCashMovEdit] = useState(false);

  const handleDeleteBankMov = async (mov) => {
    if (!window.confirm(`Delete bank movement of ${(mov.amount || 0).toFixed(2)} AED? This cannot be undone.`)) return;
    await base44.entities.BankMovement.delete(mov.id);
    queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
    toast.success('Bank movement deleted');
  };

  const handleSaveBankMovEdit = async () => {
    if (!editBankMov) return;
    const val = parseFloat(editBankMovVal);
    if (isNaN(val) || val <= 0) {toast.error('Enter a valid amount');return;}
    setSavingBankMovEdit(true);
    await base44.entities.BankMovement.update(editBankMov.id, { amount: val });
    queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
    setSavingBankMovEdit(false);
    setEditBankMov(null);
    toast.success('Bank movement updated');
  };

  const handleDeleteCashMov = async (adj) => {
    if (!window.confirm(`Delete cash movement of ${(adj.amount || 0).toFixed(2)} AED? This cannot be undone.`)) return;
    await base44.entities.BalanceAdjustment.delete(adj.id);
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    toast.success('Cash movement deleted');
  };

  const handleSaveCashMovEdit = async () => {
    if (!editCashMov) return;
    const val = parseFloat(editCashMovVal);
    if (isNaN(val) || val <= 0) {toast.error('Enter a valid amount');return;}
    setSavingCashMovEdit(true);
    await base44.entities.BalanceAdjustment.update(editCashMov.id, { amount: val, balance_after: val });
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    setSavingCashMovEdit(false);
    setEditCashMov(null);
    toast.success('Cash movement updated');
  };

  const parseCashMovType = (reason) => {
    if (!reason?.startsWith('__cash_movement__')) return null;
    const afterPrefix = reason.slice('__cash_movement__'.length);
    return afterPrefix.split(/[\s—]/)[0].trim();
  };
  const parseCashMovDesc = (reason) => {
    if (!reason?.startsWith('__cash_movement__')) return '';
    const afterPrefix = reason.slice('__cash_movement__'.length);
    const dashIdx = afterPrefix.indexOf(' — ');
    if (dashIdx === -1) return '';
    return afterPrefix.slice(dashIdx + 3).trim();
  };

  const bankMovTypeConfig = {
    deposit: { label: 'Deposit (Cash→Bank)', color: 'text-teal-400', badge: 'bg-teal-500/10 text-teal-400 border-teal-500/30' },
    transfer: { label: 'Transfer (Bank→Out)', color: 'text-red-400', badge: 'bg-red-500/10 text-red-400 border-red-500/30' },
    receiving: { label: 'Receiving (Bank In)', color: 'text-emerald-400', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
    govt_fee_payment: { label: 'Govt Fee Payment', color: 'text-orange-400', badge: 'bg-orange-500/10 text-orange-400 border-orange-500/30' }
  };
  const cashMovTypeConfig = {
    cash_in: { label: 'Cash In (Received)', color: 'text-emerald-400', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
    cash_out: { label: 'Cash Out (Paid)', color: 'text-red-400', badge: 'bg-red-500/10 text-red-400 border-red-500/30' },
    cash_transfer: { label: 'Cash Transfer', color: 'text-amber-400', badge: 'bg-amber-500/10 text-amber-400 border-amber-500/30' }
  };

  const applyDateFilter = () => {
    setAppliedDateFrom(dateFrom);
    setAppliedDateTo(dateTo);
    setIsListOpen(true);
  };

  const showTodayTransactions = () => {
    const t = moment().format('YYYY-MM-DD');
    setDateFrom(t);
    setDateTo(t);
    setAppliedDateFrom(t);
    setAppliedDateTo(t);
    setIsListOpen(true);
  };

  const handleWhatsApp = (tx) => {
    const msg = `Dear ${tx.customer_name}, Your service (${tx.service_display}) is processed. AED ${tx.received?.toFixed(2)} Received. Thank you!`;
    window.open(`https://wa.me/${tx.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handlePayGovtFee = (tx) => {
    setGovtFeeDialog(tx);
  };

  const confirmPayGovtFee = async () => {
    const tx = govtFeeDialog;
    if (!tx) return;
    setPayingFee(true);
    const res = await base44.functions.invoke('payGovtFee', { transaction_id: tx.id, payment_date: tx.date || tx.created_date || new Date().toISOString() });
    setPayingFee(false);
    setGovtFeeDialog(null);
    if (res.data?.success) {
      toast.success(`Govt fee paid — ${(tx.deducted || 0).toFixed(2)} AED deducted from bank.`);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
    }
  };

  const handleDeleteOpeningAdj = async (adj) => {
    if (!window.confirm(`Delete opening balance entry of ${(adj.amount || 0).toFixed(2)} AED? This cannot be undone.`)) return;
    await base44.entities.BalanceAdjustment.delete(adj.id);
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    toast.success('Opening balance deleted');
  };

  const handleEditOpeningAdj = (adj) => {
    setEditOpeningAdj(adj);
    setEditOpeningVal(String(adj.amount || ''));
  };

  const handleSaveOpeningAdj = async () => {
    if (!editOpeningAdj) return;
    const val = parseFloat(editOpeningVal);
    if (isNaN(val) || val < 0) {toast.error('Enter a valid amount');return;}
    setSavingOpeningEdit(true);
    await base44.entities.BalanceAdjustment.update(editOpeningAdj.id, { amount: val, balance_after: val });
    queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
    setSavingOpeningEdit(false);
    setEditOpeningAdj(null);
    toast.success('Opening balance updated');
  };

  const handleEntryTypeSelect = (type) => {
    if (staffWaitingForOpening) {
      toast.warning("Waiting for Opening balance — admin should set today's opening balance first.");
      return;
    }
    if (type === 'bank_movement') {
      setBankMovementOpen(true);
      return;
    }
    if (type === 'opening_bank') {
      setOpeningBalanceOpen(true);
      return;
    }
    setEditTx(null);
    setDraftTx(null);
    setFormOpen(true);
  };

  const handleBankMovementSubmit = async (data) => {
    setSavingBankMovement(true);
    const movement = await base44.entities.BankMovement.create(data);
    const stamp = moment(data.date || new Date()).format('YYYYMMDD-HHmmss');
    const movementLabels = {
      deposit: { ref: 'DEP', customer: 'Bank Deposit', sub: 'Deposit', service: 'Cash to Bank', display: 'Cash Deposit to Bank', note: 'Muted deposit record — shown in Transactions only, not counted as income or profit' },
      receiving: { ref: 'BIN', customer: 'Bank In', sub: 'Bank In', service: 'Bank Receiving', display: 'Bank In / Receiving', note: 'Muted bank-in record — shown in Transactions only, balance is counted through Bank Movements' },
      transfer: { ref: 'BOUT', customer: 'Bank Out', sub: 'Bank Out', service: 'Bank Transfer Out', display: 'Bank Out / Transfer', note: 'Muted bank-out record — shown in Transactions only, balance is counted through Bank Movements' }
    };
    const movementInfo = movementLabels[data.type];
    if (movementInfo) {
      await base44.entities.Transaction.create({
        date: data.date || new Date().toISOString(),
        auto_ref: `${movementInfo.ref}-${stamp}`,
        linked_txn_id: movement.id,
        customer_name: movementInfo.customer,
        mobile: 'N/A',
        main_category: 'Bank Movement',
        sub_category: movementInfo.sub,
        service_type: movementInfo.service,
        service_display: movementInfo.display,
        reference_number: data.description || '',
        staff: user?.full_name || user?.email || 'Admin',
        service_amount: data.amount,
        received: data.amount,
        bank_amount: data.type === 'transfer' ? 0 : data.amount,
        payment_mode: 'Bank',
        status: 'Paid',
        tx_status: 'Done',
        profit: 0,
        is_muted: true,
        notes: movementInfo.note
      });
    }
    setSavingBankMovement(false);
    setBankMovementOpen(false);
    queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    toast.success('Bank movement saved');
  };

  const exportExcel = () => {
    const headers = ['Date', 'Auto Ref', 'Customer', 'Emirates ID', 'Mobile', 'Service', 'Staff', 'Payment Mode', 'Status', 'Received', 'Cash', 'Bank', 'Deducted', 'Profit', 'Notes'];
    const rows = filtered.map((tx) => [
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
    tx.notes || '']
    );
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_${moment().format('YYYYMMDD_HHmm')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="professional-page-bg service-come-in min-h-full p-4 lg:p-6 space-y-5 text-white"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}>
      
      {(pullY > 10 || pullRefreshing) &&
      <div
        className="flex items-center justify-center gap-2 text-primary text-xs font-semibold overflow-hidden transition-all duration-200"
        style={{ height: pullRefreshing ? 36 : Math.min(pullY, 36) }}>
        
          <RefreshCw className={`w-4 h-4 ${pullRefreshing ? 'animate-spin' : ''}`} style={{ transform: `rotate(${pullY * 3}deg)` }} />
          {pullRefreshing ? 'Refreshing...' : pullY >= PULL_THRESHOLD ? 'Release to refresh' : 'Pull to refresh'}
        </div>
      }
      <div className="professional-page-card rounded-[2rem] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-sm text-muted-foreground">{filtered.length + filteredOpeningBalances.length + filteredBankMovements.length + filteredCashMovements.length} records found</p>
          {staffWaitingForOpening &&
          <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300">
              Waiting for Opening balance update — admin should create today's opening balance first.
            </p>
          }
        </div>
        <div className="flex gap-2 flex-wrap">
          {isAdmin && selectedIds.length > 0 &&
          <Button variant="outline" size="sm" onClick={() => setBulkDeleteConfirm(true)}
          className="gap-1.5 border-red-500/40 text-red-400 hover:bg-red-500/10 hover:text-red-300">
              <Trash2 className="w-3.5 h-3.5" /> Delete {selectedIds.length} Selected
            </Button>
          }
          <Button variant="outline" size="sm" onClick={() => downloadTransactionsPdf(filtered, `transactions_${moment().format('YYYYMMDD_HHmm')}.pdf`)} className="gap-1.5 rounded-full">
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={exportExcel} className="gap-1.5 rounded-full">
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          {isAdmin &&
          <Button variant="outline" size="sm" onClick={() => setShowImport(true)} className="gap-1.5 border-primary/30 text-primary hover:bg-primary/10">
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </Button>
          }
          <Button
            variant="outline" size="sm"
            onClick={() => setShowDrafts((v) => !v)}
            className="gap-1.5 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300">
            <PenLine className="w-3.5 h-3.5" /> Drafts
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPettyExpenseOpen(true)}
          className="gap-1.5 rounded-full border-rose-500/40 text-rose-400 hover:bg-rose-500/10">
            <Plus className="w-3.5 h-3.5" /> Petty Expense
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAdvancePaymentOpen(true)}
          className="gap-1.5 rounded-full border-orange-500/40 text-orange-400 hover:bg-orange-500/10">
            <Plus className="w-3.5 h-3.5" /> Advance
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCashMovementOpen(true)}
          className="gap-1.5 rounded-full border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300">
            <Plus className="w-3.5 h-3.5" /> Cash Movement
          </Button>
          <Button size="sm" variant="outline" onClick={() => setBankMovementOpen2(true)}
          className="gap-1.5 rounded-full border-teal-500/40 text-teal-400 hover:bg-teal-500/10">
            <Plus className="w-3.5 h-3.5" /> Bank Movement
          </Button>
          <Button size="sm" onClick={() => {
            if (staffWaitingForOpening) {
              toast.warning("Waiting for Opening balance — admin should set today's opening balance first.");
              return;
            }
            setEntryTypeOpen(true);
          }} className="gap-1.5 rounded-full bg-[#06B6D4] px-5 font-bold text-white hover:bg-[#06B6D4]/90 shadow-lg shadow-cyan-500/20" disabled={staffWaitingForOpening}>
            <Plus className="w-4 h-4" /> New Entry
          </Button>
        </div>
      </div>

      {showDrafts &&
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.03] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PenLine className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-semibold text-amber-300">Saved Drafts</span>
              <span className="text-[10px] text-amber-400/60">— click Continue to resume with the same reference number</span>
            </div>
            <button onClick={() => setShowDrafts(false)} className="text-white/30 hover:text-white/60 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <DraftsList onContinue={(draft) => {
          setEditTx(null);
          setDraftTx(draft);
          setFormOpen(true);
        }} />
        </div>
      }

      <div className="professional-page-card flex flex-wrap items-center gap-3 rounded-[1.5rem] p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search TXN #, name, EID, mobile..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {['Paid', 'Pending', 'Partial', 'Advance', 'Cancelled', 'Refunded'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={txStatusFilter} onValueChange={setTxStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All TX Status</SelectItem>
            <SelectItem value="Done">TX Done</SelectItem>
            <SelectItem value="Pending">TX Pending</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[#edf0f8]">From</span>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-36 text-[#0f47d7]" />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">To</span>
          <Input type="date" value={dateTo} onChange={(e) => {if (e.target.value >= dateFrom) setDateTo(e.target.value);}} className="w-36" />
        </div>
        <Button variant="outline" size="sm" onClick={showTodayTransactions} className="rounded-full px-4">
          Today
        </Button>
        <Button size="sm" onClick={applyDateFilter} className="rounded-full px-4">
          Apply
        </Button>
      </div>

      {isListOpen ?
      <div className="space-y-2">
          {filteredOpeningBalances.length > 0 &&
        <div className="rounded-[1.5rem] overflow-hidden border border-border/40 bg-[#070b18]">
              <button
            onClick={() => setOpeningCollapsed((v) => !v)}
            className="w-full px-4 py-2.5 border-b border-border/50 flex items-center gap-2 bg-teal-500/[0.06] hover:bg-teal-500/[0.10] transition-colors text-3xl">
                <Landmark className="w-3.5 h-3.5 text-teal-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-teal-400">Opening Balance Entries</span>
                <span className="text-[10px] text-teal-500 ml-1">{filteredOpeningBalances.length} entr{filteredOpeningBalances.length === 1 ? 'y' : 'ies'}</span>
                <span className="ml-auto">
                  {openingCollapsed ? <ChevronDown className="w-4 h-4 text-teal-400" /> : <ChevronUp className="w-4 h-4 text-teal-400" />}
                </span>
              </button>
              {!openingCollapsed && <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#070b18] border-b border-border/40 text-[10px] font-bold uppercase text-teal-500/70">
                    <th className="px-4 py-2 text-left">Ref</th>
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Description</th>
                    <th className="px-4 py-2 text-left">Added By</th>
                    <th className="px-4 py-2 text-right">Amount (AED)</th>
                    <th className="px-4 py-2 text-left">Status</th>
                    <th className="px-4 py-2 text-left">Mode</th>
                    {isAdmin && <th className="px-4 py-2 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredOpeningBalances.map((adj) => {
                const match = adj.reason?.match(/__opening__(\d{4}-\d{2}-\d{2})__(bank|cash)/);
                const adjDate = match ? match[1] : adj.date ? moment(adj.date).format('YYYY-MM-DD') : '';
                const isBank = match?.[2] === 'bank';
                const isCash = match?.[2] === 'cash';
                const modeColor = isBank ? 'text-teal-400' : 'text-amber-400';
                const modeLabel = isBank ? 'Bank' : 'Cash';
                const refLabel = isBank ? `OPEN-${moment(adjDate).format('YYYYMMDD')}-BANK` : `OPEN-${moment(adjDate).format('YYYYMMDD')}-CASH`;
                return (
                  <tr key={adj.id} className="border-b border-border/30 hover:bg-teal-500/[0.04] transition-colors group/openrow">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-teal-300">{adj.ref || refLabel}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-muted-foreground">
                          {moment(adjDate).format('DD MMM YY')}
                          <span className="block text-[10px] opacity-60">{moment(adj.date).format('HH:mm')}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className={`text-sm font-semibold ${modeColor}`}>Opening {modeLabel} Balance</div>
                          <div className="text-xs text-muted-foreground">Balance Adjustment — {moment(adjDate).format('DD MMM YYYY')}</div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{adj.adjusted_by || 'Admin'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-base font-bold text-teal-300">
                          {editOpeningAdj?.id === adj.id ?
                      <div className="flex items-center gap-1 justify-end">
                              <input
                          type="number"
                          value={editOpeningVal}
                          onChange={(e) => setEditOpeningVal(e.target.value)}
                          className="w-24 text-right text-sm bg-teal-900/40 border border-teal-500/40 rounded px-2 py-0.5 text-teal-200 font-mono"
                          autoFocus />
                        
                              <button onClick={handleSaveOpeningAdj} disabled={savingOpeningEdit} className="text-[10px] px-2 py-0.5 rounded bg-teal-600 text-white font-bold hover:bg-teal-500">
                                {savingOpeningEdit ? '...' : 'Save'}
                              </button>
                              <button onClick={() => setEditOpeningAdj(null)} className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/50 hover:bg-white/20">
                                Cancel
                              </button>
                            </div> :

                      (adj.amount || 0).toFixed(2)
                      }
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[10px] px-2 py-0.5 rounded-full border border-teal-500/40 bg-teal-500/10 text-teal-400 font-bold">Opening</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded ${isBank ? 'bg-teal-500/10 text-teal-400' : 'bg-amber-500/10 text-amber-400'}`}>{modeLabel}</span>
                        </td>
                        {isAdmin &&
                    <td className="px-4 py-2.5">
                            <div className="flex items-center gap-1 justify-center">
                              <button
                          onClick={() => handleEditOpeningAdj(adj)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-teal-500/10 hover:bg-teal-500/30 text-teal-400 transition-colors"
                          title="Edit amount">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                          onClick={() => handleDeleteOpeningAdj(adj)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-red-500/10 hover:bg-red-500/30 text-red-400 transition-colors"
                          title="Delete opening balance">
                                <TrashIcon className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                    }
                      </tr>);

              })}
                </tbody>
              </table>}
            </div>
        }

          {/* Bank Movements Section */}
          {filteredBankMovements.length > 0 &&
        <div className="rounded-[1.5rem] overflow-hidden border border-border/40 bg-[#070b18]">
              <button
            onClick={() => setBankMovCollapsed((v) => !v)}
            className="w-full px-4 py-2.5 border-b border-border/50 flex items-center gap-2 bg-cyan-500/[0.06] hover:bg-cyan-500/[0.10] transition-colors text-3xl">
                <Landmark className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">Bank Movements</span>
                <span className="text-[10px] text-cyan-500 ml-1">{filteredBankMovements.length} entr{filteredBankMovements.length === 1 ? 'y' : 'ies'}</span>
                <span className="ml-auto">
                  {bankMovCollapsed ? <ChevronDown className="w-4 h-4 text-cyan-400" /> : <ChevronUp className="w-4 h-4 text-cyan-400" />}
                </span>
              </button>
              {!bankMovCollapsed && <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#070b18] border-b border-border/40 text-[10px] font-bold uppercase text-cyan-500/70">
                    <th className="px-4 py-2 text-left">Ref</th>
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Type</th>
                    <th className="px-4 py-2 text-left">Description</th>
                    <th className="px-4 py-2 text-right">Amount (AED)</th>
                    {isAdmin && <th className="px-4 py-2 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredBankMovements.map((mov, idx) => {
                const cfg = bankMovTypeConfig[mov.type] || { label: mov.type, color: 'text-white/60', badge: 'bg-white/5 text-white/40 border-white/10' };
                const autoRef = `BNK-${moment(mov.date || mov.created_date).format('YYYYMMDD')}-${String(idx + 1).padStart(4, '0')}`;
                return (
                  <tr key={mov.id} className="border-b border-border/30 hover:bg-cyan-500/[0.03] transition-colors group/bnkrow">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-cyan-300">{autoRef}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-muted-foreground">
                          {moment(mov.date || mov.created_date).format('DD MMM YY')}
                          <span className="block text-[10px] opacity-60">{moment(mov.date || mov.created_date).format('HH:mm')}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${cfg.badge}`}>{cfg.label}</span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-white/60">{mov.description || '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-base font-bold text-cyan-300">
                          {editBankMov?.id === mov.id ?
                      <div className="flex items-center gap-1 justify-end">
                              <input
                          type="number"
                          value={editBankMovVal}
                          onChange={(e) => setEditBankMovVal(e.target.value)}
                          className="w-24 text-right text-sm bg-cyan-900/40 border border-cyan-500/40 rounded px-2 py-0.5 text-cyan-200 font-mono"
                          autoFocus />
                        
                              <button onClick={handleSaveBankMovEdit} disabled={savingBankMovEdit} className="text-[10px] px-2 py-0.5 rounded bg-cyan-600 text-white font-bold hover:bg-cyan-500">
                                {savingBankMovEdit ? '...' : 'Save'}
                              </button>
                              <button onClick={() => setEditBankMov(null)} className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/50 hover:bg-white/20">Cancel</button>
                            </div> :

                      (mov.amount || 0).toFixed(2)
                      }
                        </td>
                        {isAdmin &&
                    <td className="px-4 py-2.5">
                            <div className="flex items-center gap-1 justify-center">
                              <button
                          onClick={() => {setEditBankMov(mov);setEditBankMovVal(String(mov.amount || ''));}}
                          className="w-6 h-6 rounded flex items-center justify-center bg-cyan-500/10 hover:bg-cyan-500/30 text-cyan-400 transition-colors"
                          title="Edit amount">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                          onClick={() => handleDeleteBankMov(mov)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-red-500/10 hover:bg-red-500/30 text-red-400 transition-colors"
                          title="Delete bank movement">
                                <TrashIcon className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                    }
                      </tr>);

              })}
                </tbody>
              </table>}
            </div>
        }

          {/* Cash Movements Section */}
          {filteredCashMovements.length > 0 &&
        <div className="rounded-[1.5rem] overflow-hidden border border-border/40 bg-[#070b18]">
              <button
            onClick={() => setCashMovCollapsed((v) => !v)}
            className="w-full px-4 py-2.5 border-b border-border/50 flex items-center gap-2 bg-amber-500/[0.06] hover:bg-amber-500/[0.10] transition-colors text-3xl">
                <Banknote className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Cash Movements</span>
                <span className="text-[10px] text-amber-500 ml-1">{filteredCashMovements.length} entr{filteredCashMovements.length === 1 ? 'y' : 'ies'}</span>
                <span className="ml-auto">
                  {cashMovCollapsed ? <ChevronDown className="w-4 h-4 text-amber-400" /> : <ChevronUp className="w-4 h-4 text-amber-400" />}
                </span>
              </button>
              {!cashMovCollapsed && <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#070b18] border-b border-border/40 text-[10px] font-bold uppercase text-amber-500/70">
                    <th className="px-4 py-2 text-left">Ref</th>
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Type</th>
                    <th className="px-4 py-2 text-left">Description</th>
                    <th className="px-4 py-2 text-left">Added By</th>
                    <th className="px-4 py-2 text-right">Amount (AED)</th>
                    {isAdmin && <th className="px-4 py-2 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredCashMovements.map((adj, idx) => {
                const movType = parseCashMovType(adj.reason);
                const desc = parseCashMovDesc(adj.reason);
                const cfg = cashMovTypeConfig[movType] || { label: movType || 'Cash Movement', color: 'text-white/60', badge: 'bg-white/5 text-white/40 border-white/10' };
                const autoRef = `CSH-${moment(adj.date || adj.created_date).format('YYYYMMDD')}-${String(idx + 1).padStart(4, '0')}`;
                return (
                  <tr key={adj.id} className="border-b border-border/30 hover:bg-amber-500/[0.03] transition-colors group/cshrow">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-amber-300">{autoRef}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-muted-foreground">
                          {moment(adj.date || adj.created_date).format('DD MMM YY')}
                          <span className="block text-[10px] opacity-60">{moment(adj.date || adj.created_date).format('HH:mm')}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${cfg.badge}`}>{cfg.label}</span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-white/60">{desc || '—'}</td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{adj.adjusted_by || 'Admin'}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-base font-bold text-amber-300">
                          {editCashMov?.id === adj.id ?
                      <div className="flex items-center gap-1 justify-end">
                              <input
                          type="number"
                          value={editCashMovVal}
                          onChange={(e) => setEditCashMovVal(e.target.value)}
                          className="w-24 text-right text-sm bg-amber-900/40 border border-amber-500/40 rounded px-2 py-0.5 text-amber-200 font-mono"
                          autoFocus />
                        
                              <button onClick={handleSaveCashMovEdit} disabled={savingCashMovEdit} className="text-[10px] px-2 py-0.5 rounded bg-amber-600 text-white font-bold hover:bg-amber-500">
                                {savingCashMovEdit ? '...' : 'Save'}
                              </button>
                              <button onClick={() => setEditCashMov(null)} className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/50 hover:bg-white/20">Cancel</button>
                            </div> :

                      (adj.amount || 0).toFixed(2)
                      }
                        </td>
                        {isAdmin &&
                    <td className="px-4 py-2.5">
                            <div className="flex items-center gap-1 justify-center">
                              <button
                          onClick={() => {setEditCashMov(adj);setEditCashMovVal(String(adj.amount || ''));}}
                          className="w-6 h-6 rounded flex items-center justify-center bg-amber-500/10 hover:bg-amber-500/30 text-amber-400 transition-colors"
                          title="Edit amount">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                          onClick={() => handleDeleteCashMov(adj)}
                          className="w-6 h-6 rounded flex items-center justify-center bg-red-500/10 hover:bg-red-500/30 text-red-400 transition-colors"
                          title="Delete cash movement">
                                <TrashIcon className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                    }
                      </tr>);

              })}
                </tbody>
              </table>}
            </div>
        }

          {/* Regular Transactions Section */}
          <div className="overflow-hidden -mx-4 lg:mx-0 rounded-none lg:rounded-[1.5rem] border border-border/40 bg-[#070b18]">
            <button
            onClick={() => setTxCollapsed((v) => !v)}
            className="w-full px-4 py-2.5 border-b border-border/50 flex items-center gap-2 bg-blue-500/[0.06] hover:bg-blue-500/[0.10] transition-colors text-3xl">
              <Landmark className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-xs font-bold uppercase tracking-widest text-blue-400">Regular Transactions</span>
              <span className="text-[10px] text-blue-500 ml-1">{filtered.length} record{filtered.length !== 1 ? 's' : ''}</span>
              <span className="ml-auto">
                {txCollapsed ? <ChevronDown className="w-4 h-4 text-blue-400" /> : <ChevronUp className="w-4 h-4 text-blue-400" />}
              </span>
            </button>
            {!txCollapsed && <div className="overflow-x-auto">
            <TransactionTable
              transactions={filtered}
              onEdit={(tx) => {setEditTx(tx);setFormOpen(true);}}
              onDelete={(tx) => deleteTx.mutate(tx)}
              onWhatsApp={handleWhatsApp}
              onReceipt={(tx) => setReceiptTx(tx)}
              onRequest={(tx, type) => setRequestDialog({ tx, type })}
              onPayGovtFee={handlePayGovtFee}
              onCreateInvoice={(tx) => setInvoiceTx(tx)}
              onToggleMute={isAdmin ? async (tx) => {
                const nowMuted = !tx.is_muted;
                await base44.entities.Transaction.update(tx.id, { is_muted: nowMuted });
                if (nowMuted && tx.govt_fee_bank_movement_id) {
                  await base44.entities.BankMovement.delete(tx.govt_fee_bank_movement_id);
                  await base44.entities.Transaction.update(tx.id, { govt_fee_bank_movement_id: '' });
                }
                if (!nowMuted && tx.govt_fee_status === 'Paid' && !tx.govt_fee_bank_movement_id) {
                  const movement = await base44.entities.BankMovement.create({
                    date: tx.govt_fee_paid_date || new Date().toISOString(),
                    type: 'transfer',
                    amount: tx.deducted,
                    description: `Govt fee payment for ${tx.auto_ref} — ${tx.customer_name} (${tx.service_display || ''})`
                  });
                  await base44.entities.Transaction.update(tx.id, { govt_fee_bank_movement_id: movement.id });
                }
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
                toast.success(nowMuted ? 'Transaction muted' : 'Transaction unmuted');
              } : undefined}
              selectedIds={selectedIds}
              onSelectionChange={isAdmin ? setSelectedIds : undefined} />
            
            </div>}
          </div>
        </div> :

      <button type="button" onClick={applyDateFilter} className="professional-page-card flex w-full items-center justify-center rounded-[1.5rem] px-5 py-8 text-sm font-bold uppercase tracking-[0.18em] text-white/55 hover:text-white">
          Click Apply or Today to show transactions
        </button>
      }

      <EntryTypeDialog
        open={entryTypeOpen}
        onOpenChange={setEntryTypeOpen}
        onSelect={handleEntryTypeSelect}
        isAdmin={isAdmin} />
      
      <BankMovementEntryDialog
        open={bankMovementOpen}
        onOpenChange={setBankMovementOpen}
        onSubmit={handleBankMovementSubmit}
        loading={savingBankMovement} />
      
      {isAdmin &&
      <OpeningBalanceEntryDialog
        open={openingBalanceOpen}
        onOpenChange={setOpeningBalanceOpen}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
          toast.success('Opening bank balance saved');
        }} />

      }

      <ReceiptModal open={!!receiptTx} onOpenChange={(v) => {if (!v) setReceiptTx(null);}} transaction={receiptTx} />
      <InvoicePreviewModal
        open={!!invoiceTx}
        onOpenChange={(v) => {if (!v) setInvoiceTx(null);}}
        transaction={invoiceTx} />
      
      {requestDialog &&
      <TransactionRequestDialog
        open={!!requestDialog}
        onClose={() => setRequestDialog(null)}
        transaction={requestDialog.tx}
        defaultType={requestDialog.type} />

      }
      <TransactionForm
        open={formOpen}
        onOpenChange={(v) => {setFormOpen(v);if (!v) {setDraftTx(null);}}}
        editData={editTx}
        draftData={draftTx}
        onDraftSaved={() => {queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });setShowDrafts(true);}}
        onSubmit={(data, draftId) => {
          const currentEditTx = editTx;
          setFormOpen(false);
          setEditTx(null);
          setDraftTx(null);
          if (currentEditTx) {
            const isOwnTransaction = currentEditTx.staff === user?.full_name || currentEditTx.created_by === user?.email;
            if (!isAdmin && !isOwnTransaction && !currentEditTx.edit_approved) {
              toast.error('You can only directly edit your own transactions.');
              return;
            }
            updateTx.mutate({ id: currentEditTx.id, data, approvedTx: currentEditTx });
          } else createTx.mutate({ data, draftId });
        }} />
      

      <CsvImportTransactionsModal
        open={showImport}
        onOpenChange={setShowImport}
        onImported={() => queryClient.invalidateQueries({ queryKey: ['transactions'] })} />
      

      <AlertDialog open={bulkDeleteConfirm} onOpenChange={(v) => {if (!v) setBulkDeleteConfirm(false);}}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-400">
              <Trash2 className="w-4 h-4" /> Delete {selectedIds.length} Transactions?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {selectedIds.length} selected transaction{selectedIds.length !== 1 ? 's' : ''} and reverse their balances. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} disabled={bulkDeleting} className="bg-destructive hover:bg-destructive/90">
              {bulkDeleting ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Deleting...</> : 'Delete All'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!govtFeeDialog} onOpenChange={(v) => {if (!v) setGovtFeeDialog(null);}}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-orange-400">
              <Banknote className="w-4 h-4" /> Confirm Govt Fee Payment
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                Pay <strong className="text-white font-mono">{(govtFeeDialog?.deducted || 0).toFixed(2)} AED</strong> govt fee for{' '}
                <strong className="text-white">{govtFeeDialog?.auto_ref}</strong> — {govtFeeDialog?.customer_name}?
              </span>
              <span className="block text-amber-400 font-semibold text-xs">
                This will deduct {(govtFeeDialog?.deducted || 0).toFixed(2)} AED from bank balance and create a bank movement entry.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmPayGovtFee}
              disabled={payingFee}
              className="bg-red-600 hover:bg-red-700 text-white">
              
              {payingFee ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Processing...</> : 'Confirm & Deduct'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {pettyExpenseOpen &&
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setPettyExpenseOpen(false)}>
          <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <PettyExpenseSection selectedDate={todayDate} />
            <button onClick={() => setPettyExpenseOpen(false)} className="mt-3 w-full text-center text-sm text-white/40 hover:text-white/70">Close</button>
          </div>
        </div>
      }

      {advancePaymentOpen &&
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setAdvancePaymentOpen(false)}>
          <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <AdvancePaymentSection selectedDate={todayDate} />
            <button onClick={() => setAdvancePaymentOpen(false)} className="mt-3 w-full text-center text-sm text-white/40 hover:text-white/70">Close</button>
          </div>
        </div>
      }

      {cashMovementOpen &&
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setCashMovementOpen(false)}>
          <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <CashMovementDialog
            open={cashMovementOpen}
            onOpenChange={setCashMovementOpen}
            date={todayDate}
            cashOnHand={cashOnHand}
            onSave={async ({ type, amount, description, date: d, fromName, toName }) => {
              const direction = type === 'cash_in' ? 'credit' : 'debit';
              let reason = '';
              if (type === 'cash_in') reason = `__cash_movement__cash_in — ${description || 'Cash received'}`;else
              if (type === 'cash_out') reason = `__cash_movement__cash_out — ${description || 'Cash paid out'}`;else
              reason = `__cash_movement__cash_transfer — ${fromName} → ${toName}${description ? ` — ${description}` : ''}`;
              await base44.entities.BalanceAdjustment.create({
                date: d,
                balance_type: 'cash',
                direction,
                amount,
                reason,
                adjusted_by: user?.full_name || user?.email || 'Admin',
                adjusted_by_email: user?.email || ''
              });
              queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
              queryClient.invalidateQueries({ queryKey: ['transactions'] });
              toast.success('Cash movement saved');
            }} />
          
            <button onClick={() => setCashMovementOpen(false)} className="mt-3 w-full text-center text-sm text-white/40 hover:text-white/70">Close</button>
          </div>
        </div>
      }

      {bankMovementOpen2 &&
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setBankMovementOpen2(false)}>
          <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <BankMovementDialogComponent
            open={bankMovementOpen2}
            onOpenChange={setBankMovementOpen2}
            date={todayDate}
            cashOnHand={cashOnHand}
            onSave={async (data) => {
              const { type, amount, description, date: d } = data;
              const mov = await base44.entities.BankMovement.create({ type, amount, description, date: d });
              queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
              queryClient.invalidateQueries({ queryKey: ['transactions'] });
              toast.success('Bank movement saved');
              return mov;
            }} />
          
            <button onClick={() => setBankMovementOpen2(false)} className="mt-3 w-full text-center text-sm text-white/40 hover:text-white/70">Close</button>
          </div>
        </div>
      }
    </div>);

}