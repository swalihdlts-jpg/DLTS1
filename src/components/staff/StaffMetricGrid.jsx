import React, { useState, useEffect } from 'react';
import { ArrowLeftRight, Banknote, Building2, Clock, AlertCircle, TrendingUp, ChevronRight } from 'lucide-react';
import {
  TransactionsModal, CashModal, BankModal, PendingModal,
  SessionModal, ProfitModal, PerformanceChartModal
} from './StaffMetricModals';
import moment from 'moment';

function useCountUp(target, duration = 900, delay = 0) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (target === 0) { setVal(0); return; }
    const timeout = setTimeout(() => {
      let start = null;
      const step = (ts) => {
        if (!start) start = ts;
        const progress = Math.min((ts - start) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        setVal(Math.round(ease * target));
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, delay);
    return () => clearTimeout(timeout);
  }, [target, duration, delay]);
  return val;
}

function MetricCard({ icon: Icon, label, value, display, color, delay, highlight, onClick }) {
  const animated = useCountUp(value, 900, delay);
  const formatted = display ? display(animated) : animated;

  return (
    <div
      onClick={onClick}
      className={`sp-metric-card group rounded-2xl p-4 flex flex-col gap-2 transition-all duration-300 cursor-pointer ${highlight ? 'sp-metric-highlight' : ''}`}
      style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shrink-0"
          style={{ background: `${color}1a`, boxShadow: `0 0 12px ${color}30` }}>
          <Icon className="w-4 h-4" style={{ color }} />
        </div>
        <ChevronRight className="w-3 h-3 text-white/15 group-hover:text-white/40 transition-colors mt-0.5" />
      </div>
      <div>
        <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">{label}</p>
        <p className="text-xl font-bold text-white mt-0.5 font-mono tabular-nums leading-none">{formatted}</p>
      </div>
    </div>
  );
}

export default function StaffMetricGrid({ stats, sessionMinutes, transactions = [], checkinTime }) {
  const [modal, setModal] = useState(null);

  const sessionH = Math.floor(sessionMinutes / 60);
  const sessionM = sessionMinutes % 60;
  const sessionStr = sessionH > 0 ? `${sessionH}h ${sessionM}m` : `${sessionM}m`;

  const todayLabel = moment().format('dddd, D MMM YYYY');

  // Today's transactions only (for modals)
  const todayDate = moment().format('YYYY-MM-DD');
  const todayTxns = transactions.filter(tx => (tx.date || '').startsWith(todayDate));
  const totalProfit = todayTxns.reduce((s, t) => s + Number(t.profit || 0), 0);
  const profitAnimVal = Math.round(totalProfit);

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sp-fade-in" style={{ animationDelay: '100ms' }}>
        <MetricCard
          icon={ArrowLeftRight} label="Transactions" value={stats.count} color="#00D4FF" delay={0}
          onClick={() => setModal('transactions')}
        />
        <MetricCard
          icon={Banknote} label="Cash Collected" value={stats.cashTotal}
          display={v => `${v.toLocaleString()} AED`} color="#10B981" delay={80}
          onClick={() => setModal('cash')}
        />
        <MetricCard
          icon={Building2} label="Bank Collected" value={stats.bankTotal}
          display={v => `${v.toLocaleString()} AED`} color="#3B82F6" delay={160}
          onClick={() => setModal('bank')}
        />
        <MetricCard
          icon={TrendingUp} label="Profit" value={profitAnimVal}
          display={v => `${v.toLocaleString()} AED`} color="#00D4FF" delay={200}
          onClick={() => setModal('profit')}
        />
        <MetricCard
          icon={AlertCircle} label="Pending" value={stats.pendingCount} color="#F59E0B" delay={240}
          highlight={stats.pendingCount > 0}
          onClick={() => setModal('pending')}
        />
        <MetricCard
          icon={Clock} label="Session Time" value={0} display={() => sessionStr} color="#8B5CF6" delay={320}
          onClick={() => setModal('session')}
        />
      </div>

      {/* Modals */}
      <TransactionsModal
        open={modal === 'transactions'} onClose={() => setModal(null)}
        transactions={todayTxns} dateLabel={todayLabel}
      />
      <CashModal
        open={modal === 'cash'} onClose={() => setModal(null)}
        transactions={todayTxns} dateLabel={todayLabel}
      />
      <BankModal
        open={modal === 'bank'} onClose={() => setModal(null)}
        transactions={todayTxns} dateLabel={todayLabel}
      />
      <PendingModal
        open={modal === 'pending'} onClose={() => setModal(null)}
        transactions={todayTxns} dateLabel={todayLabel}
      />
      <SessionModal
        open={modal === 'session'} onClose={() => setModal(null)}
        sessionMinutes={sessionMinutes} checkinTime={checkinTime} dateLabel={todayLabel}
      />
      <ProfitModal
        open={modal === 'profit'} onClose={() => setModal(null)}
        transactions={todayTxns} dateLabel={todayLabel}
      />
      <PerformanceChartModal
        open={modal === 'performance'} onClose={() => setModal(null)}
        transactions={transactions}
      />
    </>
  );
}