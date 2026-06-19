import React from 'react';
import { Target } from 'lucide-react';

export default function DailyTargetCard({ cashTotal, bankTotal }) {
  const TARGET = 5000;
  const total = cashTotal + bankTotal;
  const pct = Math.min(100, Math.round((total / TARGET) * 100));
  const color = pct >= 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-cyan-500' : pct >= 30 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="bg-[#07101F] border border-blue-500/20 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-cyan-400" />
          <span className="text-sm font-bold text-white">Daily Target</span>
        </div>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pct >= 100 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-blue-500/10 text-blue-300'}`}>
          {pct}%
        </span>
      </div>
      <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="font-mono text-white/70">{total.toFixed(0)} <span className="text-slate-500">AED collected</span></span>
        <span className="font-mono">Target: {TARGET.toLocaleString()} AED</span>
      </div>
    </div>
  );
}