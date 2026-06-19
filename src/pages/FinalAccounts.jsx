import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Download, Scale, TrendingUp, WalletCards, Landmark, ReceiptText } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import moment from 'moment';
import GlassSummaryCard from '@/components/accounts/GlassSummaryCard';

const money = (value) => `AED ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinalAccounts() {
  const [dateFrom, setDateFrom] = useState(moment().startOf('month').format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(moment().format('YYYY-MM-DD'));
  const { data: transactions = [] } = useQuery({ queryKey: ['transactions'], queryFn: () => base44.entities.Transaction.list('-date', 2000) });
  const { data: pettyExpenses = [] } = useQuery({ queryKey: ['petty-expenses'], queryFn: () => base44.entities.PettyExpense.list('-date', 1000) });
  const { data: adjustments = [] } = useQuery({ queryKey: ['balance-adjustments'], queryFn: () => base44.entities.BalanceAdjustment.list('-date', 1000) });
  const { data: bankMovements = [] } = useQuery({ queryKey: ['bankMovements'], queryFn: () => base44.entities.BankMovement.list('-date', 1000) });

  const accounts = useMemo(() => {
    const filteredTransactions = transactions.filter((tx) => moment(tx.date || tx.created_date).isSameOrAfter(dateFrom, 'day') && moment(tx.date || tx.created_date).isSameOrBefore(dateTo, 'day'));
    const filteredPettyExpenses = pettyExpenses.filter((expense) => moment(expense.date || expense.created_date).isSameOrAfter(dateFrom, 'day') && moment(expense.date || expense.created_date).isSameOrBefore(dateTo, 'day'));
    const filteredAdjustments = adjustments.filter((adjustment) => moment(adjustment.date || adjustment.created_date).isSameOrAfter(dateFrom, 'day') && moment(adjustment.date || adjustment.created_date).isSameOrBefore(dateTo, 'day'));
    const filteredBankMovements = bankMovements.filter((movement) => moment(movement.date || movement.created_date).isSameOrAfter(dateFrom, 'day') && moment(movement.date || movement.created_date).isSameOrBefore(dateTo, 'day'));
    const activeTx = filteredTransactions.filter((tx) => !tx.is_muted && tx.transaction_type !== 'GOVT_FEE_DEDUCTION' && !['Cancelled', 'Refunded'].includes(tx.status));
    const revenue = activeTx.reduce((sum, tx) => sum + Number(tx.service_amount || tx.received || 0), 0);
    const transactionExpenses = activeTx.reduce((sum, tx) => sum + Number(tx.deducted || 0) + Number(tx.vendor_expense || 0) + Number(tx.medical_fee || 0) + Number(tx.courier_fee || 0) + Number(tx.external_expense || 0) + Number(tx.service_expense || 0), 0);
    const pettyTotal = filteredPettyExpenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const totalExpenses = transactionExpenses + pettyTotal;
    const grossProfit = revenue - transactionExpenses;
    const netProfit = revenue - totalExpenses;
    const receivables = activeTx.reduce((sum, tx) => sum + Number(tx.pending_amount || 0), 0);
    const cashAdjustments = filteredAdjustments.filter((a) => a.balance_type === 'cash').reduce((sum, a) => sum + (a.direction === 'credit' ? Number(a.amount || 0) : -Number(a.amount || 0)), 0);
    const bankAdjustments = filteredAdjustments.filter((a) => a.balance_type === 'bank').reduce((sum, a) => sum + (a.direction === 'credit' ? Number(a.amount || 0) : -Number(a.amount || 0)), 0);
    const cashExpenses = filteredPettyExpenses.filter((e) => e.payment_mode === 'Cash').reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const bankMovementNet = filteredBankMovements.reduce((sum, movement) => {
      if (movement.type === 'deposit' || movement.type === 'receiving') return sum + Number(movement.amount || 0);
      if (movement.type === 'transfer' || movement.type === 'govt_fee_payment') return sum - Number(movement.amount || 0);
      return sum;
    }, 0);
    const cashBalance = activeTx.reduce((sum, tx) => sum + (tx.payment_mode === 'Cash' ? Number(tx.received || tx.advance_amount || 0) : Number(tx.cash_amount || 0)), 0) + cashAdjustments - cashExpenses;
    const bankBalance = activeTx.reduce((sum, tx) => sum + (tx.payment_mode === 'Bank' ? Number(tx.received || tx.advance_amount || 0) : Number(tx.bank_amount || 0)), 0) + bankAdjustments + bankMovementNet;
    const liabilities = activeTx.reduce((sum, tx) => sum + (tx.govt_fee_status !== 'Paid' ? Number(tx.deducted || 0) : 0) + (tx.vendor_payment_status !== 'Paid' ? Number(tx.vendor_expense || 0) : 0), 0);
    const assets = Math.max(0, cashBalance) + Math.max(0, bankBalance) + receivables;
    const capital = assets - liabilities;

    return { revenue, transactionExpenses, pettyTotal, totalExpenses, grossProfit, netProfit, receivables, cashBalance, bankBalance, liabilities, assets, capital };
  }, [transactions, pettyExpenses, adjustments, bankMovements, dateFrom, dateTo]);

  const profitRows = [
    ['Revenue', accounts.revenue],
    ['Transaction Expenses', -accounts.transactionExpenses],
    ['Gross Profit', accounts.grossProfit],
    ['Petty Expenses', -accounts.pettyTotal],
    ['Net Profit / Loss', accounts.netProfit],
  ];

  const balanceRows = [
    ['Cash Balance', accounts.cashBalance],
    ['Bank Balance', accounts.bankBalance],
    ['Customer Receivables', accounts.receivables],
    ['Total Assets', accounts.assets],
    ['Payables / Liabilities', -accounts.liabilities],
    ['Capital / Closing Balance', accounts.capital],
  ];

  const downloadPdf = () => {
    const rowsHtml = (title, rows) => `<h2>${title}</h2><table>${rows.map(([label, value]) => `<tr><td>${label}</td><td>${money(value)}</td></tr>`).join('')}</table>`;
    const win = window.open('', '_blank');
    win.document.write(`<html><head><title>Final Accounts</title><style>body{font-family:Arial;padding:32px;color:#111}h1{margin:0 0 4px}p{color:#666}h2{margin-top:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:8px}td{border-bottom:1px solid #e5e7eb;padding:10px}td:last-child{text-align:right;font-weight:700}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:22px 0}.card{border:1px solid #ddd;border-radius:12px;padding:12px}.value{font-weight:800;font-size:18px}</style></head><body><h1>Final Accounts</h1><p>${moment(dateFrom).format('DD MMM YYYY')} to ${moment(dateTo).format('DD MMM YYYY')}</p><div class="summary"><div class="card">Revenue<div class="value">${money(accounts.revenue)}</div></div><div class="card">Expenses<div class="value">${money(accounts.totalExpenses)}</div></div><div class="card">Net Profit<div class="value">${money(accounts.netProfit)}</div></div><div class="card">Capital<div class="value">${money(accounts.capital)}</div></div></div>${rowsHtml('Profit and Loss Account', profitRows)}${rowsHtml('Balance Sheet', balanceRows)}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  return (
    <div className="min-h-full px-4 py-5 lg:px-7 lg:py-6 text-white" style={{ backgroundImage: 'radial-gradient(circle at 10% 10%, rgba(14,165,233,0.18), transparent 34%), radial-gradient(circle at 85% 24%, rgba(236,72,153,0.12), transparent 28%), linear-gradient(180deg, #07111F 0%, #020617 100%)' }}>
      <div className="mx-auto max-w-[1400px] space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Final Accounts</h1>
            <p className="mt-1 text-sm text-[#9CA3AF]">Balance Sheet and Profit and Loss Account summary.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-36 rounded-xl border-white/10 bg-[#0B1120]" />
            <span className="text-xs text-white/40">to</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-36 rounded-xl border-white/10 bg-[#0B1120]" />
            <Button variant="outline" size="sm" onClick={() => { setDateFrom(moment().startOf('month').format('YYYY-MM-DD')); setDateTo(moment().format('YYYY-MM-DD')); }}>Reset</Button>
            <Button size="sm" onClick={downloadPdf} className="gap-1.5 bg-cyan-500 hover:bg-cyan-600 text-white"><Download className="w-3.5 h-3.5" /> PDF</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <GlassSummaryCard title="Revenue" value={money(accounts.revenue)} subtitle="Total service income" icon={TrendingUp} accent="emerald" />
          <GlassSummaryCard title="Total Expenses" value={money(accounts.totalExpenses)} subtitle="Transaction + petty expenses" icon={WalletCards} accent="red" />
          <GlassSummaryCard title="Net Profit" value={money(accounts.netProfit)} subtitle="Profit and loss result" icon={ReceiptText} accent={accounts.netProfit >= 0 ? 'cyan' : 'red'} />
          <GlassSummaryCard title="Capital" value={money(accounts.capital)} subtitle="Assets minus liabilities" icon={Scale} accent="blue" />
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <AccountTable title="Profit and Loss Account" icon={TrendingUp} rows={profitRows} highlightLast />
          <AccountTable title="Balance Sheet" icon={Landmark} rows={balanceRows} highlightLast />
        </div>
      </div>
    </div>
  );
}

function AccountTable({ title, icon: Icon, rows, highlightLast }) {
  return (
    <div className="rounded-[1.65rem] border border-white/10 bg-[#111827]/70 p-5 backdrop-blur-2xl shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <Icon className="h-6 w-6 text-cyan-300" />
      </div>
      <div className="overflow-hidden rounded-xl border border-white/5 bg-[#0B1120]/60">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-white/5">
            {rows.map(([label, value], index) => {
              const isLast = highlightLast && index === rows.length - 1;
              return (
                <tr key={label} className={isLast ? 'bg-cyan-400/10' : ''}>
                  <td className="px-4 py-4 font-semibold text-white">{label}</td>
                  <td className={`px-4 py-4 text-right font-mono font-bold ${value < 0 ? 'text-red-300' : isLast ? 'text-cyan-300' : 'text-emerald-300'}`}>{money(value)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}