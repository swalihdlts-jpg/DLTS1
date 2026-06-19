import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import SalaryBreakdownModal from './SalaryBreakdownModal';

export default function PremiumDailyTarget({ cashTotal, bankTotal, transactions = [] }) {
  const { user } = useAuth();
  const TARGET = 5000;
  const total = cashTotal + bankTotal;
  const pct = Math.min(100, (total / TARGET) * 100);
  const [animPct, setAnimPct] = useState(0);
  const [animNum, setAnimNum] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const duration = 1200;
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setAnimPct(ease * pct);
      setAnimNum(Math.round(ease * total));
      if (progress < 1) requestAnimationFrame(step);
    };
    const id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [pct, total]);

  const color = pct >= 100 ? '#10B981' : pct >= 60 ? '#00D4FF' : pct >= 30 ? '#F59E0B' : '#EF4444';
  const label = pct >= 100 ? '🎯 Target Achieved!' : pct >= 60 ? '⚡ Almost there!' : pct >= 30 ? '📈 Keep going!' : '🚀 Just starting';

  const R = 34;
  const C = 2 * Math.PI * R;
  const offset = C - (C * animPct) / 100;

  return (
    <>
      <div
        onClick={() => setModalOpen(true)}
        className="sp-glass-card rounded-2xl p-4 sp-fade-in cursor-pointer transition-all duration-200 hover:border-cyan-400/30 hover:shadow-[0_0_20px_rgba(0,212,255,0.12)] select-none"
        style={{ animationDelay: '180ms' }}
        title="View Salary & Commission">
        <div className="flex items-center gap-4">
          {/* Circle */}
          <div className="relative shrink-0" style={{ width: 84, height: 84 }}>
            <svg width="84" height="84" viewBox="0 0 84 84" className="-rotate-90">
              <circle cx="42" cy="42" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <circle
                cx="42" cy="42" r={R}
                fill="none"
                stroke={color}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={offset}
                style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: 'stroke-dashoffset 0.05s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-sm font-bold text-white font-mono tabular-nums">{Math.round(animPct)}%</span>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <Target className="w-3.5 h-3.5 text-white/40" />
              <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">Salary & Commission</p>
            </div>
            <p className="text-xl font-bold text-white font-mono">
              {animNum.toLocaleString()} <span className="text-xs font-normal text-white/30">AED</span>
            </p>
            <div className="w-full h-1.5 rounded-full mt-2 mb-1.5" style={{ background: 'rgba(255,255,255,0.06)' }}>
              <div className="h-full rounded-full transition-all duration-100"
                style={{ width: `${animPct}%`, background: `linear-gradient(90deg, ${color}, ${color}99)`, boxShadow: `0 0 8px ${color}80` }} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color }}>{label}</span>
              <span className="text-[10px] text-cyan-400/60 font-medium">Tap for breakdown →</span>
            </div>
          </div>
        </div>
      </div>

      <SalaryBreakdownModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        staffEmail={user?.email}
        staffName={user?.full_name}
        transactions={transactions}
      />
    </>
  );
}