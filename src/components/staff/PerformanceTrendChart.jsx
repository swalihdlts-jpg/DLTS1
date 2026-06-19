import React, { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, ChevronRight } from 'lucide-react';
import moment from 'moment';
import { PerformanceChartModal } from './StaffMetricModals';

export default function PerformanceTrendChart({ transactions }) {
  const [modalOpen, setModalOpen] = useState(false);
  const data = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = moment().subtract(6 - i, 'days');
      const dateStr = d.format('YYYY-MM-DD');
      const dayTx = transactions.filter(tx => (tx.date || '').startsWith(dateStr));
      const collected = dayTx.reduce((s, tx) => s + Number(tx.cash_amount || 0) + Number(tx.bank_amount || 0), 0);
      return { label: d.format('ddd'), collected: Math.round(collected), count: dayTx.length };
    });
  }, [transactions]);

  const totalThisWeek = data.reduce((s, d) => s + d.collected, 0);
  const prevHalf = data.slice(0, 3).reduce((s, d) => s + d.collected, 0);
  const currHalf = data.slice(4).reduce((s, d) => s + d.collected, 0);
  const trend = currHalf >= prevHalf;

  return (
    <>
    <div onClick={() => setModalOpen(true)} className="sp-glass-card rounded-2xl p-4 sp-fade-in cursor-pointer group" style={{ animationDelay: '150ms' }}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">7-Day Performance</p>
          <p className="text-xl font-bold text-white mt-0.5 font-mono">
            {totalThisWeek.toLocaleString()} <span className="text-sm font-normal text-white/40">AED</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${trend ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : 'text-rose-400 bg-rose-500/10 border border-rose-500/20'}`}>
            {trend ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {trend ? 'Up' : 'Down'}
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-white/15 group-hover:text-white/40 transition-colors" />
        </div>
      </div>
      <ResponsiveContainer width="100%" height={80}>
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="sp-trend-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={{ fill: 'rgba(255,255,255,0.25)', fontSize: 9 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: '#0d1829', border: '1px solid rgba(0,212,255,0.2)', borderRadius: 8, fontSize: 11, padding: '4px 8px' }}
            labelStyle={{ color: '#94a3b8' }}
            formatter={(v) => [`${v} AED`]}
          />
          <Area type="monotone" dataKey="collected" stroke="#00D4FF" strokeWidth={2} fill="url(#sp-trend-grad)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
    <PerformanceChartModal open={modalOpen} onClose={() => setModalOpen(false)} transactions={transactions} />
    </>
  );
}