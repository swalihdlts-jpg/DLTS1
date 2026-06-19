import React, { useMemo } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, X } from 'lucide-react';
import moment from 'moment';

export default function WeeklySummaryChart({ transactions, onClose }) {
  const data = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = moment().subtract(6 - i, 'days');
      const label = d.format('ddd');
      const dateStr = d.format('YYYY-MM-DD');
      const dayTx = transactions.filter(tx => (tx.date || '').startsWith(dateStr));
      const collected = dayTx.reduce((s, tx) => s + Number(tx.cash_amount || 0) + Number(tx.bank_amount || 0), 0);
      return { label, collected: Math.round(collected), count: dayTx.length };
    });
    return days;
  }, [transactions]);

  return (
    <div className="bg-[#07101F] border border-blue-500/20 rounded-2xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-cyan-400" />
          <span className="text-sm font-bold text-white">Weekly Summary</span>
          <span className="text-[10px] text-slate-500">Last 7 days</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-white/30 hover:text-white/60">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div>
        <p className="text-[10px] text-slate-500 uppercase font-semibold mb-2 tracking-wide">Collections (AED)</p>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={data} barSize={20}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: '#0d1829', border: '1px solid rgba(6,182,212,0.2)', borderRadius: 8, fontSize: 11 }}
              labelStyle={{ color: '#94a3b8' }}
              formatter={(v) => [`${v} AED`, 'Collected']}
            />
            <Bar dataKey="collected" fill="#06B6D4" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div>
        <p className="text-[10px] text-slate-500 uppercase font-semibold mb-2 tracking-wide">Transaction Count</p>
        <ResponsiveContainer width="100%" height={80}>
          <LineChart data={data}>
            <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: '#0d1829', border: '1px solid rgba(6,182,212,0.2)', borderRadius: 8, fontSize: 11 }}
              formatter={(v) => [v, 'Transactions']}
            />
            <Line type="monotone" dataKey="count" stroke="#818cf8" strokeWidth={2} dot={{ fill: '#818cf8', r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}