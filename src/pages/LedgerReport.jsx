import React, { useState, useMemo, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import moment from 'moment';
import { Camera, Share2, FileText } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { computeDailyBalances } from '@/lib/accounting';

// Normalize payment mode
function effectiveMode(tx) {
  const raw = (tx.payment_mode || 'Cash').trim();
  const m = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  if (['Card', 'Online', 'Transfer'].includes(m)) return 'Bank';
  if (m === 'Split') return 'Split';
  if (m === 'Bank') return 'Bank';
  return 'Cash';
}

// Bank portion received for a single transaction
function bankReceived(tx) {
  const COLLECTED = ['Paid', 'Partial', 'Advance'];
  if (!COLLECTED.includes(tx.status)) return 0;
  const collected = tx.status === 'Partial' ? (tx.partial_amount || 0) : (tx.received || 0);
  const mode = effectiveMode(tx);
  if (mode === 'Bank') return collected;
  if (mode === 'Split') {
    if (tx.status === 'Partial') {
      const splitTotal = (tx.cash_amount || 0) + (tx.bank_amount || 0);
      return splitTotal > 0 ? (tx.bank_amount || 0) * (collected / splitTotal) : 0;
    }
    return tx.bank_amount || 0;
  }
  return 0;
}

// Govt fees to deduct — ONLY if govt_fee_status === 'Paid'
function feesPaid(tx) {
  if (tx.govt_fee_status !== 'Paid') return 0;
  return tx.deducted_paid > 0 ? tx.deducted_paid : (tx.deducted || 0);
}

// Total received shown in table (bank or partial_amount as applicable)
function totalReceived(tx) {
  const COLLECTED = ['Paid', 'Partial', 'Advance'];
  if (!COLLECTED.includes(tx.status)) return 0;
  return tx.status === 'Partial' ? (tx.partial_amount || 0) : (tx.received || 0);
}

export default function LedgerReport() {
  const { toast } = useToast();
  const tableRef = useRef(null);
  const [date, setDate] = useState(moment().format('YYYY-MM-DD'));

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });
  const { data: movements = [] } = useQuery({
    queryKey: ['bankMovements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 500),
  });
  const { data: allAdjustments = [] } = useQuery({
    queryKey: ['balance-adjustments'],
    queryFn: () => base44.entities.BalanceAdjustment.list('-created_date', 500),
  });

  const toDay = (d) => moment(d).format('YYYY-MM-DD');

  // Daily balances engine for opening bank
  const dailyBal = useMemo(
    () => computeDailyBalances(transactions, movements, allAdjustments, date),
    [transactions, movements, allAdjustments, date]
  );

  const openingBank = dailyBal.openingBank;

  // Day transactions (regular only, sorted by time)
  const dayTx = useMemo(() =>
    transactions
      .filter(t => t.transaction_type !== 'GOVT_FEE_DEDUCTION')
      .filter(t => toDay(t.date || t.created_date) === date)
      .filter(t => !['Cancelled', 'Refunded'].includes(t.status))
      .sort((a, b) => moment(a.date || a.created_date).valueOf() - moment(b.date || b.created_date).valueOf()),
    [transactions, date]
  );

  // Day movements (deposit/transfer/receiving)
  const dayMov = useMemo(() =>
    movements
      .filter(m => toDay(m.date || m.created_date) === date)
      .sort((a, b) => moment(a.date || a.created_date).valueOf() - moment(b.date || b.created_date).valueOf()),
    [movements, date]
  );

  // Build unified timeline: transactions + movements merged by time
  const timeline = useMemo(() => {
    const txItems = dayTx.map(tx => ({
      _type: 'tx',
      _time: moment(tx.date || tx.created_date).valueOf(),
      tx,
    }));
    const movItems = dayMov.map(m => ({
      _type: 'mov',
      _time: moment(m.date || m.created_date).valueOf(),
      mov: m,
    }));
    return [...txItems, ...movItems].sort((a, b) => a._time - b._time);
  }, [dayTx, dayMov]);

  // Compute running bank balance per row
  // Formula: bankBal[i] = bankBal[i-1] + bankReceived(tx) - feesPaid(tx) ± movement
  const rows = useMemo(() => {
    let bal = openingBank;
    return timeline.map((item, idx) => {
      let bankIn = 0, govtFee = 0, deposit = 0, transfer = 0;
      if (item._type === 'tx') {
        bankIn  = bankReceived(item.tx);
        govtFee = feesPaid(item.tx);
        bal = bal + bankIn - govtFee;
      } else {
        const m = item.mov;
        if (m.type === 'deposit')   { deposit  = m.amount; bal += m.amount; }
        if (m.type === 'transfer')  { transfer = m.amount; bal -= m.amount; }
        if (m.type === 'receiving') { deposit  = m.amount; bal += m.amount; }
      }
      return { ...item, bankIn, govtFee, deposit, transfer, bankBalance: bal };
    });
  }, [timeline, openingBank]);

  // Summary totals
  const totals = useMemo(() => {
    let totalReceive = 0, totalGovt = 0, totalDeposit = 0, totalTransfer = 0;
    rows.forEach(r => {
      if (r._type === 'tx') {
        totalReceive += totalReceived(r.tx);
        totalGovt   += r.govtFee;
      } else {
        totalDeposit   += r.deposit || 0;
        totalTransfer  += r.transfer || 0;
      }
    });
    return { totalReceive, totalGovt, totalDeposit, totalTransfer };
  }, [rows]);

  const captureSnapshot = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(tableRef.current, { scale: 1.5, useCORS: true, backgroundColor: '#ffffff' });
    const link = document.createElement('a');
    link.download = `ledger-${date}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast({ title: 'Snapshot saved', duration: 3000 });
  };

  const sendWhatsApp = () => {
    const lines = [
      `📊 *Ledger Report — ${moment(date).format('DD MMM YYYY')}*`,
      ``,
      `🏦 Opening Bank: ${openingBank.toFixed(2)} AED`,
      `💰 Total Received: ${totals.totalReceive.toFixed(2)} AED`,
      `🏛 Govt Fees Paid: ${totals.totalGovt.toFixed(2)} AED`,
      `🏦 Closing Bank: ${dailyBal.closingBank.toFixed(2)} AED`,
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
  };

  return (
    <div className="p-4 lg:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Ledger Report</h1>
          <p className="text-sm text-muted-foreground">Excel-style running bank balance per transaction</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-40" />
          <Button variant="outline" size="sm" onClick={() => setDate(moment().format('YYYY-MM-DD'))}>Today</Button>
          <Button variant="outline" size="sm" onClick={sendWhatsApp} className="gap-1.5 text-green-600 border-green-500/40 hover:bg-green-500/10">
            <Share2 className="w-3.5 h-3.5" /> WhatsApp
          </Button>
          <Button variant="outline" size="sm" onClick={captureSnapshot} className="gap-1.5 text-blue-400 border-blue-500/40 hover:bg-blue-500/10">
            <Camera className="w-3.5 h-3.5" /> Snapshot
          </Button>
        </div>
      </div>

      {/* Opening balance strip */}
      <div className="flex items-center gap-4 px-4 py-2.5 rounded-lg bg-teal-500/10 border border-teal-500/30 text-sm">
        <span className="text-teal-400 font-bold uppercase text-xs tracking-widest">Opening Bank Balance</span>
        <span className="font-mono font-bold text-teal-300 text-lg">{openingBank.toFixed(2)} AED</span>
        <span className="ml-auto text-xs text-muted-foreground">{moment(date).format('dddd, DD MMM YYYY')}</span>
      </div>

      {/* Table */}
      <div ref={tableRef} className="overflow-x-auto rounded-lg border border-border">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <FileText className="w-10 h-10 mb-2 opacity-30" />
            <p>No transactions on {moment(date).format('MMMM D, YYYY')}</p>
          </div>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-800 text-white border-b-2 border-border">
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left w-8">S.NO</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left">DATE</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left">CUSTOMER NAME</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left">TRANSACTION DESCRIPTION</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left">Done By</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-left">Source</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-right">Total Received</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-right bg-red-900/40 text-red-300">GOV FEES</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-right bg-blue-900/40 text-blue-300">DEPOSIT / TRANSFER</th>
                <th className="px-2 py-2.5 text-xs font-bold uppercase text-right bg-teal-900/50 text-teal-300">BANK BALANCE</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                if (row._type === 'mov') {
                  const m = row.mov;
                  const isDeposit = m.type === 'deposit' || m.type === 'receiving';
                  const isTransfer = m.type === 'transfer';
                  return (
                    <tr key={`mov-${m.id}`} className="border-b border-border/50 bg-blue-500/[0.05]">
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">—</td>
                      <td className="px-2 py-1.5 text-xs font-mono text-muted-foreground">{moment(m.date).format('DD.MM.YYYY')}</td>
                      <td colSpan={4} className="px-2 py-1.5">
                        <span className={cn('text-xs font-semibold', isDeposit ? 'text-teal-400' : 'text-red-400')}>
                          {m.type === 'deposit' ? '↓ Deposit (Cash→Bank)' : m.type === 'receiving' ? '↓ Receiving (Bank In)' : '↑ Transfer (Bank→Out)'}
                        </span>
                        {m.description && <span className="text-xs text-muted-foreground ml-2">— {m.description}</span>}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-xs">—</td>
                      <td className="px-2 py-1.5 text-right font-mono text-xs bg-red-500/5">—</td>
                      <td className="px-2 py-1.5 text-right font-mono font-bold text-xs bg-blue-500/10">
                        <span className={isDeposit ? 'text-teal-400' : 'text-red-400'}>
                          {isDeposit ? '+' : '-'}{m.amount.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono font-bold text-teal-300 bg-teal-500/10">
                        {row.bankBalance.toFixed(2)}
                      </td>
                    </tr>
                  );
                }

                // Transaction row
                const tx = row.tx;
                const isBank = effectiveMode(tx) === 'Bank';
                const isSplit = effectiveMode(tx) === 'Split';
                const isPending = tx.status === 'Pending';
                const rcv = totalReceived(tx);
                const txRowNum = rows.slice(0, idx + 1).filter(r => r._type === 'tx').length;

                return (
                  <tr
                    key={`tx-${tx.id}`}
                    className={cn(
                      'border-b border-border/50 hover:bg-muted/20',
                      isBank && 'bg-yellow-500/[0.06]',
                      isSplit && 'bg-purple-500/[0.05]',
                      isPending && 'opacity-60'
                    )}
                  >
                    <td className="px-2 py-1.5 text-xs text-muted-foreground">{txRowNum}</td>
                    <td className="px-2 py-1.5 text-xs font-mono whitespace-nowrap text-muted-foreground">
                      {moment(tx.date || tx.created_date).format('DD.MM.YYYY')}
                    </td>
                    <td className="px-2 py-1.5 text-sm font-semibold whitespace-nowrap">
                      {tx.customer_name?.toUpperCase()}
                    </td>
                    <td className="px-2 py-1.5 text-xs max-w-[200px]">
                      <div>{tx.service_display || tx.service_type || tx.main_category}</div>
                      {tx.notes && <div className="text-amber-400 text-[10px]">{tx.notes}</div>}
                    </td>
                    <td className="px-2 py-1.5 text-xs capitalize">{tx.staff || '—'}</td>
                    <td className="px-2 py-1.5 text-xs capitalize">{tx.walk_in_type || 'walkin'}</td>
                    {/* Total Received */}
                    <td className={cn(
                      'px-2 py-1.5 text-right font-mono font-bold text-sm whitespace-nowrap',
                      isBank || isSplit ? 'text-yellow-300 bg-yellow-500/[0.08]' : ''
                    )}>
                      {rcv > 0 ? rcv.toFixed(2) : <span className="text-muted-foreground">0.00</span>}
                    </td>
                    {/* GOV FEES — only show if paid */}
                    <td className="px-2 py-1.5 text-right font-mono text-xs bg-red-500/5">
                      {row.govtFee > 0
                        ? <span className="text-red-400 font-bold">{row.govtFee.toFixed(2)}</span>
                        : <span className="text-muted-foreground/50">0.00</span>
                      }
                      {tx.deducted > 0 && tx.govt_fee_status !== 'Paid' && (
                        <div className="text-[9px] text-amber-500 whitespace-nowrap">({tx.deducted.toFixed(2)} pending)</div>
                      )}
                    </td>
                    {/* Deposit/Transfer */}
                    <td className="px-2 py-1.5 text-right font-mono text-xs bg-blue-500/5 text-muted-foreground">0.00</td>
                    {/* Running Bank Balance */}
                    <td className={cn(
                      'px-2 py-1.5 text-right font-mono font-bold text-sm whitespace-nowrap bg-teal-500/10',
                      row.bankIn > 0 ? 'text-teal-300' : 'text-teal-500/70'
                    )}>
                      {row.bankBalance.toFixed(2)}
                    </td>
                  </tr>
                );
              })}

              {/* Totals row */}
              <tr className="bg-slate-800 border-t-2 border-border font-bold">
                <td colSpan={6} className="px-2 py-2 text-xs font-bold uppercase text-muted-foreground">
                  TOTALS — {rows.filter(r => r._type === 'tx').length} transactions
                </td>
                <td className="px-2 py-2 text-right font-mono text-sm text-yellow-300">
                  {totals.totalReceive.toFixed(2)}
                </td>
                <td className="px-2 py-2 text-right font-mono text-sm text-red-400 bg-red-500/5">
                  {totals.totalGovt.toFixed(2)}
                </td>
                <td className="px-2 py-2 text-right font-mono text-sm text-blue-400 bg-blue-500/5">
                  {(totals.totalDeposit - totals.totalTransfer).toFixed(2)}
                </td>
                <td className="px-2 py-2 text-right font-mono text-base text-teal-300 bg-teal-500/10">
                  {dailyBal.closingBank.toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground uppercase font-semibold">Opening Bank</p>
          <p className="font-mono font-bold text-teal-400 text-lg mt-0.5">{openingBank.toFixed(2)}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground uppercase font-semibold">Bank Received</p>
          <p className="font-mono font-bold text-yellow-400 text-lg mt-0.5">
            {rows.filter(r => r._type === 'tx').reduce((s, r) => s + r.bankIn, 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground uppercase font-semibold">Govt Fees Deducted</p>
          <p className="font-mono font-bold text-red-400 text-lg mt-0.5">{totals.totalGovt.toFixed(2)}</p>
        </div>
        <div className="rounded-lg border border-teal-500/40 bg-teal-500/10 p-3">
          <p className="text-xs text-teal-400 uppercase font-semibold">Closing Bank</p>
          <p className="font-mono font-bold text-teal-300 text-lg mt-0.5">{dailyBal.closingBank.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
}