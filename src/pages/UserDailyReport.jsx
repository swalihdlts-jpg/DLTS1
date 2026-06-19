import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { FileText, Share2, Camera, Hash, TrendingUp, Banknote, Landmark } from 'lucide-react';
import moment from 'moment';
import { useToast } from '@/components/ui/use-toast';
import StatCard from '@/components/dashboard/StatCard';

const statusStyles = {
  Paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  Pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  Partial: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  Advance: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
  Cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
  Refunded: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
};

export default function UserDailyReport() {
  const { user } = useAuth();
  const { toast } = useToast();
  const reportRef = useRef(null);
  const [date, setDate] = useState(moment().format('YYYY-MM-DD'));
  const [appliedDate, setAppliedDate] = useState(date);
  const [isListOpen, setIsListOpen] = useState(false);

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  const myName = user?.full_name;
  const dayTx = transactions.filter(t => moment(t.date).format('YYYY-MM-DD') === appliedDate && t.staff === myName);
  const completed = dayTx.filter(t => ['Paid', 'Partial'].includes(t.status));
  const pending = dayTx.filter(t => t.status === 'Pending');

  const cashReceived = completed.reduce((sum, tx) => {
    const collected = tx.status === 'Partial' ? (tx.partial_amount || 0) : (tx.received || 0);
    if (tx.payment_mode === 'Cash') return sum + collected;
    if (tx.payment_mode === 'Split') return sum + (tx.cash_amount || 0);
    return sum;
  }, 0);

  const bankReceived = completed.reduce((sum, tx) => {
    const collected = tx.status === 'Partial' ? (tx.partial_amount || 0) : (tx.received || 0);
    if (tx.payment_mode === 'Bank') return sum + collected;
    if (tx.payment_mode === 'Split') return sum + (tx.bank_amount || 0);
    return sum;
  }, 0);

  const totalProfit = completed.reduce((sum, tx) => sum + (tx.profit || 0), 0);
  const totalPending = pending.reduce((sum, tx) => sum + (tx.received || 0), 0);
  const totalDeducted = completed.reduce((sum, tx) => sum + (tx.deducted || 0), 0);

  const applyDate = () => {
    setAppliedDate(date);
    setIsListOpen(true);
  };

  const showToday = () => {
    const today = moment().format('YYYY-MM-DD');
    setDate(today);
    setAppliedDate(today);
    setIsListOpen(true);
  };

  const captureSnapshot = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(reportRef.current, { scale: 1.5, useCORS: true, backgroundColor: '#0d1117' });
    const link = document.createElement('a');
    link.download = `my-report-${appliedDate}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast({ title: 'Snapshot saved', duration: 3000 });
  };

  const sendWhatsApp = () => {
    const lines = [
      `📊 *My Daily Report — ${moment(appliedDate).format('DD MMM YYYY')}*`,
      `👤 Staff: ${myName}`,
      '',
      `📋 Transactions: ${dayTx.length}`,
      `💵 Cash Received: ${cashReceived.toFixed(2)} AED`,
      `🏦 Bank Received: ${bankReceived.toFixed(2)} AED`,
      `📈 Net Profit: ${totalProfit.toFixed(2)} AED`,
      `⏳ Pending: ${totalPending.toFixed(2)} AED`,
      `🏛 Govt Fees: ${totalDeducted.toFixed(2)} AED`,
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
  };

  return (
    <div className="professional-page-bg service-come-in min-h-full p-4 lg:p-6 space-y-6 text-white" ref={reportRef}>
      <div className="professional-page-card rounded-[2rem] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">My Daily Report</h1>
          <p className="text-sm text-white/40">{myName} — personal summary</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-40 text-sm" />
          <Button variant="outline" size="sm" onClick={showToday} className="rounded-full px-4">Today</Button>
          <Button size="sm" onClick={applyDate} className="rounded-full px-4">Apply</Button>
          <Button variant="outline" size="sm" onClick={sendWhatsApp} className="gap-1.5 rounded-full text-green-400 border-green-500/30 hover:bg-green-500/10">
            <Share2 className="w-3.5 h-3.5" /> WhatsApp
          </Button>
          <Button variant="outline" size="sm" onClick={captureSnapshot} className="gap-1.5 rounded-full text-primary border-primary/30 hover:bg-primary/10">
            <Camera className="w-3.5 h-3.5" /> Snapshot
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard title="Transactions" value={dayTx.length} icon={Hash} color="blue" />
        <StatCard title="Cash Received" value={`${cashReceived.toFixed(2)} AED`} icon={Banknote} color="amber" />
        <StatCard title="Bank Received" value={`${bankReceived.toFixed(2)} AED`} icon={Landmark} color="teal" />
        <StatCard title="Net Profit" value={`${totalProfit.toFixed(2)} AED`} icon={TrendingUp} color="green" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="professional-page-card rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
          <p className="text-[10px] text-amber-400 font-semibold uppercase tracking-wide">Pending Amount</p>
          <p className="text-xl font-bold font-mono text-amber-400 mt-1">{totalPending.toFixed(2)} AED</p>
          <p className="text-xs text-white/35 mt-0.5">{pending.length} pending txns</p>
        </div>
        <div className="professional-page-card rounded-xl border border-red-500/20 bg-red-500/[0.04] p-4">
          <p className="text-[10px] text-red-400 font-semibold uppercase tracking-wide">Govt Fees</p>
          <p className="text-xl font-bold font-mono text-red-400 mt-1">{totalDeducted.toFixed(2)} AED</p>
        </div>
        <div className="professional-page-card rounded-xl border border-primary/20 bg-primary/[0.06] p-4">
          <p className="text-[10px] text-primary font-semibold uppercase tracking-wide">Total Received</p>
          <p className="text-xl font-bold font-mono text-primary mt-1">{(cashReceived + bankReceived).toFixed(2)} AED</p>
        </div>
      </div>

      {isListOpen ? (dayTx.length > 0 ? (
        <div className="professional-page-card overflow-x-auto rounded-[1.5rem]">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 border-b border-border/50">
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">#</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5 text-primary">TXN #</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">Time</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">Customer</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">Service</TableHead>
                <TableHead className="text-xs font-bold uppercase text-right whitespace-nowrap px-3 py-2.5">Received</TableHead>
                <TableHead className="text-xs font-bold uppercase text-right whitespace-nowrap px-3 py-2.5">Fees</TableHead>
                <TableHead className="text-xs font-bold uppercase text-right whitespace-nowrap px-3 py-2.5">Profit</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">Status</TableHead>
                <TableHead className="text-xs font-bold uppercase whitespace-nowrap px-3 py-2.5">Mode</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...dayTx].sort((a, b) => new Date(a.date) - new Date(b.date)).map((tx, index) => {
                const isPaid = ['Paid', 'Partial'].includes(tx.status);
                return (
                  <TableRow key={tx.id} className="border-b border-border/30 hover:bg-primary/[0.04] transition-colors">
                    <TableCell className="text-xs text-white/40 px-3 py-2.5">{index + 1}</TableCell>
                    <TableCell className="px-3 py-2.5">
                      {tx.auto_ref ? (
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(tx.auto_ref);
                            toast({ title: `Copied ${tx.auto_ref}`, duration: 2000 });
                          }}
                          className="text-primary hover:text-cyan-400 font-bold text-[10px] font-mono underline underline-offset-2 decoration-primary/40 hover:decoration-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
                          title="Click to copy TXN number"
                        >
                          {tx.auto_ref}
                        </button>
                      ) : <span className="text-muted-foreground/40 text-[10px]">—</span>}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-white/60 px-3 py-2.5 whitespace-nowrap">{moment(tx.date).format('HH:mm')}</TableCell>
                    <TableCell className="px-3 py-2.5">
                      <p className="text-sm font-semibold text-white">{tx.customer_name?.toUpperCase()}</p>
                      {tx.emirates_id && <p className="text-[10px] text-white/35 font-mono">{tx.emirates_id}</p>}
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <p className="text-xs font-medium text-white/80">{tx.main_category}</p>
                      <p className="text-[10px] text-white/45">{tx.service_display}</p>
                    </TableCell>
                    <TableCell className={cn('text-right font-mono text-sm font-bold px-3 py-2.5', isPaid ? 'text-emerald-400' : 'text-white/40')}>
                      {(tx.received || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-red-400 px-3 py-2.5">{(tx.deducted || 0).toFixed(2)}</TableCell>
                    <TableCell className={cn('text-right font-mono text-sm font-semibold px-3 py-2.5', isPaid ? 'text-emerald-400' : 'text-white/40')}>
                      {(tx.profit || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <Badge variant="outline" className={cn('text-[10px]', statusStyles[tx.status])}>{tx.status}</Badge>
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <Badge variant="secondary" className="text-[10px]">{tx.payment_mode}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-white/25">
          <FileText className="w-12 h-12 mb-3 opacity-40" />
          <p className="text-sm">No transactions on {moment(appliedDate).format('MMMM D, YYYY')}</p>
        </div>
      )) : (
        <button type="button" onClick={applyDate} className="professional-page-card flex w-full items-center justify-center rounded-[1.5rem] px-5 py-8 text-sm font-bold uppercase tracking-[0.18em] text-white/55 hover:text-white">
          Click Apply or Today to show transactions
        </button>
      )}
    </div>
  );
}