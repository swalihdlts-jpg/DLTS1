import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import {
  Wallet, Clock, Activity, TrendingUp, AlertCircle,
  PenLine, X, Pencil, Trash2, CheckCircle2, ClipboardList, Loader2
} from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import TransactionForm from '@/components/transactions/TransactionForm';
import TransactionRequestDialog from '@/components/transactions/TransactionRequestDialog';
import DraftsList from '@/components/transactions/DraftsList';
import PettyExpenseSection from '@/components/daily/PettyExpenseSection';
import MetricCard from '@/components/dashboard/pro/MetricCard';
import UserProfileHero from '@/components/dashboard/UserProfileHero';
import ServiceAnalyticsPanel from '@/components/dashboard/ServiceAnalyticsPanel';
import UserCustomQuickLinks from '@/components/dashboard/UserCustomQuickLinks';
import { postTransactionLedger, reverseTransactionLedger, writeAuditLog } from '@/lib/accounting';
import moment from 'moment';

export default function UserDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [draftTx, setDraftTx] = useState(null);
  const [showDrafts, setShowDrafts] = useState(false);
  const [requestDialog, setRequestDialog] = useState(null);
  const [showPettyExpense, setShowPettyExpense] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState(null);

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500)
  });

  const { data: myRequests = [] } = useQuery({
    queryKey: ['tx-requests', user?.email],
    queryFn: () => base44.entities.TransactionRequest.filter({ requested_by_email: user?.email }),
    enabled: !!user?.email,
  });

  const todayStr = moment().format('YYYY-MM-DD');
  const { data: openingStatus } = useQuery({
    queryKey: ['opening-balance-status', todayStr],
    queryFn: async () => (await base44.functions.invoke('getOpeningBalanceStatus', { date: todayStr })).data,
    enabled: user?.role !== 'admin'
  });

  const staffWaitingForOpening = user?.role !== 'admin' && openingStatus && !openingStatus.hasOpening;
  const myName = user?.full_name;
  const myTx = useMemo(() => transactions.filter((t) => t.staff === myName), [transactions, myName]);
  const myTodayTx = myTx.filter((t) => moment(t.date).format('YYYY-MM-DD') === todayStr);
  const pendingTx = myTx.filter((t) => t.tx_status === 'Pending' || t.status === 'Pending');
  const paidMonth = myTx.filter((t) => moment(t.date).format('YYYY-MM-DD') >= moment().startOf('month').format('YYYY-MM-DD') && ['Paid', 'Partial'].includes(t.status));

  const todaySales = myTodayTx.filter((t) => ['Paid', 'Partial'].includes(t.status)).reduce((s, t) => s + (t.received || 0), 0);
  const myTotalReceived = paidMonth.reduce((s, t) => s + (t.received || 0), 0);
  const myTotalProfit = paidMonth.reduce((s, t) => s + (t.profit ?? 0), 0);

  const serviceBreakdown = useMemo(() => {
    const map = {};
    paidMonth.forEach((t) => {
      const key = t.service_display || t.service_type || 'Other';
      if (!map[key]) map[key] = { count: 0, received: 0, profit: 0 };
      map[key].count++;
      map[key].received += t.received || 0;
      map[key].profit += t.profit || 0;
    });
    return Object.entries(map).sort((a, b) => b[1].received - a[1].received).slice(0, 5);
  }, [paidMonth]);

  const createTx = useMutation({
    mutationFn: async ({ data, draftId }) => {
      const tx = await base44.entities.Transaction.create(data);
      await postTransactionLedger({ ...data, id: tx.id }, user, 'transaction');
      if (draftId) await base44.entities.TransactionDraft.delete(draftId);
      writeAuditLog({ eventType: 'transaction_created', transactionId: tx.id, transactionRef: data.auto_ref, staff: data.staff, description: `New: ${data.customer_name} — ${data.service_display}` });
      return tx;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });
      toast({ title: 'Transaction added', duration: 3000 });
    }
  });

  const updateTx = useMutation({
    mutationFn: async ({ id, data }) => {
      const oldTx = transactions.find((t) => t.id === id);
      if (oldTx) await reverseTransactionLedger(oldTx, user, 'edit_adjustment');
      await postTransactionLedger({ ...data, id }, user, 'edit_adjustment');
      return base44.entities.Transaction.update(id, data);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['transactions'] }); toast({ title: 'Transaction updated', duration: 3000 }); }
  });

  const deleteTx = useMutation({
    mutationFn: async (tx) => {
      await reverseTransactionLedger(tx, user, 'delete_reversal');
      await writeAuditLog({ eventType: 'transaction_deleted', transactionId: tx.id, transactionRef: tx.auto_ref, staff: tx.staff, description: `Deleted: ${tx.customer_name}` });
      return base44.entities.Transaction.delete(tx.id);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['transactions'] }); toast({ title: 'Transaction deleted', duration: 3000 }); }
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

  const handleAttendance = async () => {
    await base44.entities.Message.create({
      text: `Attendance marked by ${user?.full_name || 'Staff'} on ${moment().format('DD MMM YYYY, hh:mm A')}`,
      message_type: 'attendance',
      recipient_email: '',
      sender_name: user?.full_name || 'Staff',
      sender_email: user?.email,
      sender_role: user?.role || 'user',
      seen_by: [user?.email].filter(Boolean),
    });
    toast({ title: 'Attendance sent to admin', duration: 3000 });
  };

  const handleNewTransaction = () => {
    if (staffWaitingForOpening) {
      toast({ title: 'Waiting for Opening balance update', description: 'Admin should create today’s opening balance before staff can create transactions.', duration: 5000 });
      return;
    }
    setEditTx(null);
    setDraftTx(null);
    setFormOpen(true);
  };

  const handleFormSubmit = (data, draftId) => {
    if (!editTx && staffWaitingForOpening) {
      toast({ title: 'Waiting for Opening balance update', duration: 5000 });
      return;
    }
    setFormOpen(false);
    setEditTx(null);
    setDraftTx(null);
    if (editTx) updateTx.mutate({ id: editTx.id, data });
    else createTx.mutate({ data, draftId });
  };

  const pendingRequests = myRequests.filter((r) => r.status === 'Pending').length;

  return (
    <div className="min-h-full space-y-6 p-4 text-white lg:p-6" style={{ backgroundImage: 'radial-gradient(circle at 10% 10%, rgba(239,68,68,0.14), transparent 30%), radial-gradient(circle at 85% 20%, rgba(14,165,233,0.16), transparent 30%), linear-gradient(180deg, #05070d 0%, #020617 100%)' }}>
      <UserProfileHero user={user} onNewTransaction={handleNewTransaction} onDrafts={() => setShowDrafts(v => !v)} onPettyExpense={() => setShowPettyExpense(v => !v)} onAttendance={handleAttendance} />

      {staffWaitingForOpening && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-300">Waiting for Opening balance update — admin should create today’s opening balance first.</div>}
      {showPettyExpense && <PettyExpenseSection selectedDate={todayStr} />}
      {showDrafts && <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.03] p-4 space-y-3"><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-bold text-amber-300"><PenLine className="w-4 h-4" /> Saved Drafts</span><button onClick={() => setShowDrafts(false)} className="text-white/40 hover:text-white"><X className="w-4 h-4" /></button></div><DraftsList onContinue={(draft) => { setEditTx(null); setDraftTx(draft); setFormOpen(true); }} /></div>}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard title="Today's Sales" value={`${todaySales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`} subtitle={`${myTodayTx.length} transactions today`} icon={Wallet} accent="green" />
        <MetricCard title="Pending Tasks" value={pendingTx.length.toString()} subtitle="awaiting completion" icon={Clock} accent="red" />
        <MetricCard title="Month Transactions" value={paidMonth.length.toString()} subtitle="current month" icon={Activity} accent="cyan" />
        <MetricCard title="Month Profit" value={`${myTotalProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`} subtitle="net earnings" icon={TrendingUp} accent="green" />
      </div>

      <ServiceAnalyticsPanel paidCount={paidMonth.length} totalReceived={myTotalReceived} totalProfit={myTotalProfit} serviceBreakdown={serviceBreakdown} />
      <UserCustomQuickLinks userEmail={user?.email} />

      {pendingTx.length > 0 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-hidden rounded-[1.7rem] border border-amber-500/20 bg-amber-500/[0.04]"><div className="flex items-center gap-2.5 border-b border-amber-500/15 px-5 py-3.5"><AlertCircle className="w-4 h-4 text-amber-400" /><h2 className="text-sm font-bold text-amber-300">My Pending Customers</h2><Badge className="bg-amber-500/20 text-amber-300">{pendingTx.length}</Badge></div>{pendingTx.slice(0, 5).map((tx) => <div key={tx.id} className="flex items-center justify-between px-5 py-3 hover:bg-amber-500/[0.04]"><div><p className="text-sm font-bold text-white">{tx.customer_name?.toUpperCase()}</p><p className="text-xs text-white/35">{tx.service_display || tx.service_type} · {moment(tx.date).format('DD MMM')}</p></div><div className="flex items-center gap-2"><span className="text-sm font-bold text-amber-300">{(tx.received || 0).toFixed(0)} AED</span><button onClick={() => { setEditTx(tx); setFormOpen(true); }} className="text-blue-300"><Pencil className="w-3.5 h-3.5" /></button><button onClick={() => setConfirmDeleteTx(tx)} className="text-rose-300"><Trash2 className="w-3.5 h-3.5" /></button></div></div>)}</motion.div>}

      {myRequests.length > 0 && <div className="overflow-hidden rounded-[1.7rem] border border-white/10 bg-[#111827]/70"><div className="flex items-center gap-2.5 border-b border-border/40 px-5 py-4"><ClipboardList className="w-4 h-4 text-primary" /><h2 className="text-sm font-bold text-white">My Change Requests</h2>{pendingRequests > 0 && <Badge className="bg-amber-500/20 text-amber-300">{pendingRequests} pending</Badge>}</div>{myRequests.slice(0, 5).map((req) => <div key={req.id} className="flex items-center justify-between px-5 py-3"><p className="text-sm text-white/75">{req.transaction_ref}</p><Badge variant="outline" className={req.status === 'Approved' ? 'text-emerald-400 border-emerald-500/30' : req.status === 'Pending' ? 'text-amber-400 border-amber-500/30' : 'text-rose-400 border-rose-500/30'}>{req.status === 'Approved' && <CheckCircle2 className="w-2.5 h-2.5 mr-1 inline" />}{req.status}</Badge></div>)}</div>}

      <TransactionForm open={formOpen} onOpenChange={(v) => { setFormOpen(v); if (!v) setDraftTx(null); }} editData={editTx} draftData={draftTx} onDraftSaved={() => { queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] }); setShowDrafts(true); }} onSubmit={handleFormSubmit} />
      {requestDialog && <TransactionRequestDialog open={!!requestDialog} onClose={() => { setRequestDialog(null); queryClient.invalidateQueries({ queryKey: ['tx-requests', user?.email] }); }} transaction={requestDialog.tx} defaultType={requestDialog.type} />}

      <AlertDialog open={!!confirmDeleteTx} onOpenChange={(v) => { if (!v) setConfirmDeleteTx(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete Transaction?</AlertDialogTitle><AlertDialogDescription>Delete transaction for <strong>{confirmDeleteTx?.customer_name}</strong>? This will also reverse the balance.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { deleteTx.mutate(confirmDeleteTx); setConfirmDeleteTx(null); }} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={bulkDeleteConfirm} onOpenChange={(v) => { if (!v) setBulkDeleteConfirm(false); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle className="text-red-400">Delete {selectedIds.length} Transactions?</AlertDialogTitle><AlertDialogDescription>This will permanently delete selected transactions.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleBulkDelete} disabled={bulkDeleting} className="bg-destructive hover:bg-destructive/90">{bulkDeleting ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Deleting...</> : 'Delete All'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}