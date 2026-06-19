import React, { useMemo, useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { WalletCards, Plus, ReceiptText, Landmark, Banknote, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import GlassSummaryCard from '@/components/accounts/GlassSummaryCard';
import moment from 'moment';

const ALL_CATEGORIES = [
  'Office Supplies', 'Food & Drinks', 'Transport', 'Utilities', 'Maintenance',
  'Government Fee', 'Vendor Expense', 'Medical Fee', 'Courier Fee',
  'External Expense', 'Service Expense', 'Miscellaneous',
];

const money = (value) => `AED ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Expenses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ description: '', amount: '', category: 'Miscellaneous', payment_mode: 'Cash' });
  const [dateFrom, setDateFrom] = useState(moment().startOf('month').format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(moment().format('YYYY-MM-DD'));
  const [selectedCategories, setSelectedCategories] = useState([]); // empty = all selected
  const [catDropOpen, setCatDropOpen] = useState(false);
  const catDropRef = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (catDropRef.current && !catDropRef.current.contains(e.target)) setCatDropOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const { data: pettyExpenses = [] } = useQuery({ queryKey: ['petty-expenses'], queryFn: () => base44.entities.PettyExpense.list('-date', 500) });
  const { data: transactions = [] } = useQuery({ queryKey: ['transactions'], queryFn: () => base44.entities.Transaction.list('-date', 1000) });

  const createPettyExpense = useMutation({
    mutationFn: () => base44.entities.PettyExpense.create({
      date: new Date().toISOString(),
      description: form.description,
      amount: Number(form.amount || 0),
      category: form.category,
      payment_mode: form.payment_mode,
      recorded_by: user?.full_name || user?.email || 'User',
      recorded_by_email: user?.email || '',
    }),
    onSuccess: () => {
      setForm({ description: '', amount: '', category: 'Miscellaneous', payment_mode: 'Cash' });
      queryClient.invalidateQueries({ queryKey: ['petty-expenses'] });
    },
  });

  const toggleCategory = (cat) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };
  const allSelected = selectedCategories.length === 0;
  const catTriggerLabel = allSelected
    ? 'All Categories'
    : selectedCategories.length === 1
    ? selectedCategories[0]
    : `${selectedCategories.length} Categories`;

  const rows = useMemo(() => {
    const transactionRows = [];
    transactions.forEach((tx) => {
      if (tx.is_muted || tx.transaction_type === 'GOVT_FEE_DEDUCTION') return;
      const fields = [
        ['Government Fee', tx.deducted, tx.govt_fee_payment_source || 'Bank'],
        ['Vendor Expense', tx.vendor_expense, tx.vendor_expense_payment_source || 'Bank'],
        ['Medical Fee', tx.medical_fee, tx.medical_fee_payment_source || 'Bank'],
        ['Courier Fee', tx.courier_fee, tx.courier_fee_payment_source || 'Cash'],
        ['External Expense', tx.external_expense, tx.external_expense_payment_source || 'Bank'],
        ['Service Expense', tx.service_expense, tx.service_expense_payment_source || 'Cash'],
      ];
      fields.forEach(([category, amount, mode]) => {
        if (Number(amount || 0) > 0) {
          transactionRows.push({
            id: `${tx.id}-${category}`,
            date: tx.date || tx.created_date,
            category,
            description: `${tx.customer_name || 'Transaction'}${tx.service_display ? ` — ${tx.service_display}` : ''}`,
            amount: Number(amount || 0),
            payment_mode: mode,
            source: tx.auto_ref || 'Transaction',
          });
        }
      });
    });

    const pettyRows = pettyExpenses.map((expense) => ({
      id: expense.id,
      date: expense.date || expense.created_date,
      category: expense.category || 'Miscellaneous',
      description: expense.description,
      amount: Number(expense.amount || 0),
      payment_mode: expense.payment_mode || 'Cash',
      source: 'Petty Expense',
    }));

    return [...pettyRows, ...transactionRows]
      .filter((row) => moment(row.date).isSameOrAfter(dateFrom, 'day') && moment(row.date).isSameOrBefore(dateTo, 'day'))
      .filter((row) => allSelected || selectedCategories.includes(row.category))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [pettyExpenses, transactions, dateFrom, dateTo, selectedCategories, allSelected]);

  const totals = rows.reduce((sum, row) => ({
    total: sum.total + row.amount,
    cash: sum.cash + (row.payment_mode === 'Cash' ? row.amount : 0),
    bank: sum.bank + (row.payment_mode === 'Bank' ? row.amount : 0),
  }), { total: 0, cash: 0, bank: 0 });

  const canSubmit = form.description.trim() && Number(form.amount || 0) > 0 && !createPettyExpense.isPending;

  return (
    <div className="min-h-full px-4 py-5 lg:px-7 lg:py-6 text-white" style={{ backgroundImage: 'radial-gradient(circle at 10% 10%, rgba(14,165,233,0.18), transparent 34%), radial-gradient(circle at 85% 24%, rgba(236,72,153,0.12), transparent 28%), linear-gradient(180deg, #07111F 0%, #020617 100%)' }}>
      <div className="mx-auto max-w-[1400px] space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Expenses</h1>
            <p className="mt-1 text-sm text-[#9CA3AF]">All transaction expenses and petty expenses in one place.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-36 rounded-xl border-white/10 bg-[#0B1120]" />
            <span className="text-xs text-white/40">to</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-36 rounded-xl border-white/10 bg-[#0B1120]" />
            {/* Multi-select category dropdown */}
            <div className="relative" ref={catDropRef}>
              <button
                onClick={() => setCatDropOpen(o => !o)}
                className="flex h-9 w-52 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-sm text-white/80 hover:border-cyan-500/40 transition-colors">
                <span className={allSelected ? 'text-white/50' : 'text-cyan-300 font-semibold'}>{catTriggerLabel}</span>
                <ChevronDown className={`h-4 w-4 text-white/40 transition-transform ${catDropOpen ? 'rotate-180' : ''}`} />
              </button>
              {catDropOpen && (
                <div className="absolute top-full left-0 z-50 mt-1 w-64 rounded-xl border border-white/10 bg-[#0d1424] shadow-[0_16px_40px_rgba(0,0,0,0.5)] overflow-hidden">
                  {/* All Categories toggle */}
                  <button
                    onClick={() => setSelectedCategories([])}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-sm hover:bg-white/[0.06] transition-colors border-b border-white/10">
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${allSelected ? 'border-cyan-400 bg-cyan-500' : 'border-white/20 bg-transparent'}`}>
                      {allSelected && <Check className="h-3 w-3 text-white" />}
                    </span>
                    <span className={`font-semibold ${allSelected ? 'text-cyan-300' : 'text-white/60'}`}>All Categories</span>
                  </button>
                  <div className="max-h-64 overflow-y-auto">
                    {ALL_CATEGORIES.map(cat => {
                      const checked = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-white/[0.06] transition-colors">
                          <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? 'border-cyan-400 bg-cyan-500' : 'border-white/20 bg-transparent'}`}>
                            {checked && <Check className="h-3 w-3 text-white" />}
                          </span>
                          <span className={checked ? 'text-white' : 'text-white/60'}>{cat}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={() => { setDateFrom(moment().startOf('month').format('YYYY-MM-DD')); setDateTo(moment().format('YYYY-MM-DD')); setSelectedCategories([]); }}>Reset</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <GlassSummaryCard title="Total Expense" value={money(totals.total)} subtitle={`${rows.length} expense records`} icon={WalletCards} accent="red" />
          <GlassSummaryCard title="Cash Expense" value={money(totals.cash)} subtitle="Paid from cash" icon={Banknote} accent="amber" />
          <GlassSummaryCard title="Bank Expense" value={money(totals.bank)} subtitle="Paid from bank" icon={Landmark} accent="cyan" />
        </div>

        <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
          <div className="rounded-[1.65rem] border border-white/10 bg-[#111827]/70 p-5 backdrop-blur-2xl shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <h2 className="text-lg font-bold">Add Petty Expense</h2>
            <p className="text-sm text-[#9CA3AF]">Petty expenses are automatically shown in this expense section.</p>
            <div className="mt-4 space-y-3">
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Expense description" className="rounded-xl border-white/10 bg-[#0B1120]" />
              <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount" className="rounded-xl border-white/10 bg-[#0B1120]" />
              <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                <SelectTrigger className="rounded-xl border-white/10 bg-[#0B1120]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={form.payment_mode} onValueChange={(value) => setForm({ ...form, payment_mode: value })}>
                <SelectTrigger className="rounded-xl border-white/10 bg-[#0B1120]"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="Cash">Cash</SelectItem><SelectItem value="Bank">Bank</SelectItem></SelectContent>
              </Select>
              <Button disabled={!canSubmit} onClick={() => createPettyExpense.mutate()} className="w-full rounded-full bg-cyan-500 hover:bg-cyan-600">
                <Plus className="h-4 w-4" /> Add Expense
              </Button>
            </div>
          </div>

          <div className="rounded-[1.65rem] border border-white/10 bg-[#111827]/70 p-5 backdrop-blur-2xl shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Expense List</h2>
                <p className="text-sm text-[#9CA3AF]">Petty expenses plus transaction-related expenses.</p>
              </div>
              <ReceiptText className="h-6 w-6 text-cyan-300" />
            </div>
            <div className="overflow-auto rounded-xl border border-white/5 bg-[#0B1120]/60 max-h-[620px]">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="sticky top-0 bg-[#0B1120] text-[#9CA3AF]"><tr>{['Date', 'Category', 'Description', 'Source', 'Mode', 'Amount'].map((h) => <th key={h} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-white/5">
                  {rows.length === 0 ? <tr><td colSpan="6" className="px-4 py-10 text-center text-[#9CA3AF]">No expenses recorded.</td></tr> : rows.map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 text-[#D1D5DB]">{moment(row.date).format('DD MMM YYYY')}</td>
                      <td className="px-4 py-3"><Badge className="bg-white/10 text-white border-white/10">{row.category}</Badge></td>
                      <td className="px-4 py-3 text-white max-w-xs truncate">{row.description}</td>
                      <td className="px-4 py-3 text-[#9CA3AF]">{row.source}</td>
                      <td className="px-4 py-3 text-[#9CA3AF]">{row.payment_mode}</td>
                      <td className="px-4 py-3 font-mono font-bold text-red-300">{money(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}