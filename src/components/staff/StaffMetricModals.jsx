import React, { useMemo } from 'react';
import { X, Clock, TrendingUp } from 'lucide-react';
import moment from 'moment';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

function ModalShell({ title, subtitle, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
        style={{ background: '#0d1424', border: '1px solid rgba(34,211,238,0.15)', boxShadow: '0 32px 80px rgba(0,0,0,0.7)' }}
        onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
          <div>
            <h2 className="text-sm font-black text-white">{title}</h2>
            {subtitle && <p className="text-[10px] text-white/40 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {/* Footer */}
        {footer && <div className="px-5 py-3 border-t border-white/[0.07] shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

function TxRow({ tx }) {
  const statusColor = { Paid: 'text-emerald-400', Pending: 'text-amber-400', Partial: 'text-blue-400', Cancelled: 'text-red-400', Refunded: 'text-rose-400', Advance: 'text-purple-400' }[tx.status] || 'text-white/40';
  const modeColor = { Cash: 'text-emerald-300', Bank: 'text-blue-300', Card: 'text-purple-300', Online: 'text-cyan-300', Split: 'text-orange-300' }[tx.payment_mode] || 'text-white/30';
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-white/[0.05] last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-white truncate">{tx.customer_name}</p>
        <p className="text-[10px] text-white/30 truncate">{tx.auto_ref} · {moment(tx.date).format('HH:mm')} · {tx.service_display}</p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-xs font-mono font-bold text-white">{Number(tx.received || 0).toLocaleString()} AED</p>
        <div className="flex items-center gap-1.5 justify-end mt-0.5">
          <span className={`text-[10px] font-semibold ${modeColor}`}>{tx.payment_mode}</span>
          <span className={`text-[10px] font-semibold ${statusColor}`}>{tx.status}</span>
        </div>
      </div>
    </div>
  );
}

function money(v) {
  return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── TRANSACTIONS MODAL ──
export function TransactionsModal({ open, onClose, transactions, dateLabel }) {
  if (!open) return null;
  const total = transactions.reduce((s, t) => s + Number(t.received || 0), 0);
  return (
    <ModalShell title="Transactions" subtitle={dateLabel} onClose={onClose}
      footer={<div className="flex justify-between text-sm"><span className="text-white/50">{transactions.length} transactions</span><span className="font-mono font-bold text-white">{money(total)} AED</span></div>}>
      {transactions.length === 0
        ? <p className="text-sm text-white/30 text-center py-8">No transactions for this period.</p>
        : transactions.map(tx => <TxRow key={tx.id} tx={tx} />)}
    </ModalShell>
  );
}

// ── CASH MODAL ──
export function CashModal({ open, onClose, transactions, dateLabel }) {
  if (!open) return null;
  const cash = transactions.filter(tx => tx.payment_mode === 'Cash' || Number(tx.cash_amount || 0) > 0);
  const total = cash.reduce((s, t) => s + Number(t.cash_amount || (t.payment_mode === 'Cash' ? t.received : 0) || 0), 0);
  return (
    <ModalShell title="Cash Collected" subtitle={dateLabel} onClose={onClose}
      footer={<div className="flex justify-between text-sm"><span className="text-white/50">{cash.length} cash transactions</span><span className="font-mono font-bold text-emerald-400">{money(total)} AED</span></div>}>
      {cash.length === 0
        ? <p className="text-sm text-white/30 text-center py-8">No cash transactions for this period.</p>
        : cash.map(tx => (
          <div key={tx.id} className="flex items-center gap-3 py-2.5 border-b border-white/[0.05] last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{tx.customer_name}</p>
              <p className="text-[10px] text-white/30">{tx.auto_ref} · {moment(tx.date).format('HH:mm')}</p>
            </div>
            <span className="font-mono font-bold text-emerald-400 text-xs shrink-0">
              {money(tx.cash_amount || (tx.payment_mode === 'Cash' ? tx.received : 0))} AED
            </span>
          </div>
        ))}
    </ModalShell>
  );
}

// ── BANK MODAL ──
export function BankModal({ open, onClose, transactions, dateLabel }) {
  if (!open) return null;
  const bank = transactions.filter(tx => tx.payment_mode === 'Bank' || Number(tx.bank_amount || 0) > 0);
  const total = bank.reduce((s, t) => s + Number(t.bank_amount || (t.payment_mode === 'Bank' ? t.received : 0) || 0), 0);
  return (
    <ModalShell title="Bank Collected" subtitle={dateLabel} onClose={onClose}
      footer={<div className="flex justify-between text-sm"><span className="text-white/50">{bank.length} bank transactions</span><span className="font-mono font-bold text-blue-400">{money(total)} AED</span></div>}>
      {bank.length === 0
        ? <p className="text-sm text-white/30 text-center py-8">No bank transactions for this period.</p>
        : bank.map(tx => (
          <div key={tx.id} className="flex items-center gap-3 py-2.5 border-b border-white/[0.05] last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{tx.customer_name}</p>
              <p className="text-[10px] text-white/30">{tx.auto_ref} · {moment(tx.date).format('HH:mm')}</p>
            </div>
            <span className="font-mono font-bold text-blue-400 text-xs shrink-0">
              {money(tx.bank_amount || (tx.payment_mode === 'Bank' ? tx.received : 0))} AED
            </span>
          </div>
        ))}
    </ModalShell>
  );
}

// ── PENDING MODAL ──
export function PendingModal({ open, onClose, transactions, dateLabel }) {
  if (!open) return null;
  const pending = transactions.filter(tx => tx.status === 'Pending');
  const total = pending.reduce((s, t) => s + Number(t.pending_amount || t.received || 0), 0);
  return (
    <ModalShell title="Pending Transactions" subtitle={dateLabel} onClose={onClose}
      footer={<div className="flex justify-between text-sm"><span className="text-white/50">{pending.length} pending</span><span className="font-mono font-bold text-amber-400">{money(total)} AED due</span></div>}>
      {pending.length === 0
        ? <p className="text-sm text-white/30 text-center py-8">No pending transactions. 🎉</p>
        : pending.map(tx => (
          <div key={tx.id} className="flex items-center gap-3 py-2.5 border-b border-white/[0.05] last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{tx.customer_name}</p>
              <p className="text-[10px] text-white/30 truncate">{tx.auto_ref} · {tx.service_display}</p>
              {tx.due_date && <p className="text-[10px] text-amber-400/70">Due: {moment(tx.due_date).format('DD MMM YYYY')}</p>}
            </div>
            <span className="font-mono font-bold text-amber-400 text-xs shrink-0">
              {money(tx.pending_amount || tx.received)} AED
            </span>
          </div>
        ))}
    </ModalShell>
  );
}

// ── SESSION MODAL ──
export function SessionModal({ open, onClose, sessionMinutes, checkinTime, dateLabel }) {
  if (!open) return null;
  const h = Math.floor(sessionMinutes / 60);
  const m = sessionMinutes % 60;
  const sessionStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
  const timeline = [];
  if (checkinTime) {
    timeline.push({ label: 'Checked In', time: moment(checkinTime).format('HH:mm'), icon: '🟢' });
    timeline.push({ label: 'Now (active)', time: moment().format('HH:mm'), icon: '⏳' });
  }
  return (
    <ModalShell title="Session Log" subtitle={dateLabel} onClose={onClose}>
      <div className="flex flex-col items-center gap-4 py-4">
        <div className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(139,92,246,0.1)', border: '2px solid rgba(139,92,246,0.3)', boxShadow: '0 0 24px rgba(139,92,246,0.2)' }}>
          <Clock className="w-10 h-10" style={{ color: '#8B5CF6' }} />
        </div>
        <div className="text-center">
          <p className="text-4xl font-black text-white font-mono">{sessionStr}</p>
          <p className="text-xs text-white/40 mt-1">Active session duration</p>
        </div>
        {timeline.length > 0 && (
          <div className="w-full mt-2 space-y-2">
            {timeline.map((t, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/[0.06] bg-white/[0.03]">
                <span className="text-lg">{t.icon}</span>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-white">{t.label}</p>
                </div>
                <span className="font-mono text-sm font-bold text-white/60">{t.time}</span>
              </div>
            ))}
          </div>
        )}
        {!checkinTime && <p className="text-sm text-white/30">No check-in recorded today.</p>}
      </div>
    </ModalShell>
  );
}

// ── PROFIT MODAL ──
export function ProfitModal({ open, onClose, transactions, dateLabel }) {
  if (!open) return null;
  const profitable = transactions.filter(tx => Number(tx.profit || 0) > 0);
  const total = profitable.reduce((s, t) => s + Number(t.profit || 0), 0);
  return (
    <ModalShell title="Profit Breakdown" subtitle={dateLabel} onClose={onClose}
      footer={<div className="flex justify-between text-sm"><span className="text-white/50">{profitable.length} transactions</span><span className="font-mono font-bold text-cyan-400">{money(total)} AED profit</span></div>}>
      {profitable.length === 0
        ? <p className="text-sm text-white/30 text-center py-8">No profitable transactions for this period.</p>
        : profitable.map(tx => (
          <div key={tx.id} className="flex items-center gap-3 py-2.5 border-b border-white/[0.05] last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{tx.customer_name}</p>
              <p className="text-[10px] text-white/30 truncate">{tx.auto_ref} · {tx.service_display}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-mono text-white/50">{money(tx.received)} AED</p>
              <p className="text-xs font-mono font-bold text-cyan-400">+{money(tx.profit)} profit</p>
            </div>
          </div>
        ))}
    </ModalShell>
  );
}

// ── 7-DAY CHART MODAL ──
export function PerformanceChartModal({ open, onClose, transactions }) {
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = moment().subtract(6 - i, 'days');
      const dateStr = d.format('YYYY-MM-DD');
      const dayTxns = transactions.filter(tx => (tx.date || '').startsWith(dateStr));
      return {
        date: d.format('DD MMM'),
        dateStr,
        total: dayTxns.reduce((s, t) => s + Number(t.received || 0), 0),
        count: dayTxns.length,
      };
    });
  }, [transactions]);

  if (!open) return null;

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-xl border border-white/10 bg-[#0d1424] px-3 py-2 text-xs shadow-xl">
        <p className="text-white/50 mb-1">{label}</p>
        <p className="font-mono font-bold text-cyan-400">{money(payload[0]?.value)} AED</p>
      </div>
    );
  };

  return (
    <ModalShell title="7-Day Performance" subtitle="Last 7 days collection trend" onClose={onClose}>
      <div className="h-48 mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={days}>
            <defs>
              <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.3)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.3)' }} axisLine={false} tickLine={false} width={45} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="total" stroke="#00D4FF" strokeWidth={2} fill="url(#perfGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2">
        {days.map((d, i) => (
          <div key={i} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${d.dateStr === moment().format('YYYY-MM-DD') ? 'border-cyan-500/25 bg-cyan-500/[0.06]' : 'border-white/[0.05] bg-white/[0.02]'}`}>
            <div className="flex-1">
              <p className={`text-xs font-semibold ${d.dateStr === moment().format('YYYY-MM-DD') ? 'text-cyan-300' : 'text-white/60'}`}>{d.date}</p>
              <p className="text-[10px] text-white/30">{d.count} transaction{d.count !== 1 ? 's' : ''}</p>
            </div>
            <span className="font-mono font-bold text-sm text-white">{money(d.total)} AED</span>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}