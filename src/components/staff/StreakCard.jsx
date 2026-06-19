import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import moment from 'moment';

export default function StreakCard({ userEmail }) {
  const { data: logs = [] } = useQuery({
    queryKey: ['staff-streak', userEmail],
    queryFn: () => base44.entities.StaffLog.filter({ staff_email: userEmail, event: 'login' }, '-date', 60),
    enabled: !!userEmail,
    staleTime: 300000,
  });

  const streak = React.useMemo(() => {
    const days = [...new Set(logs.map(l => l.date || (l.timestamp || '').slice(0, 10)))].sort().reverse();
    let count = 0;
    let cursor = moment().format('YYYY-MM-DD');
    for (const day of days) {
      if (day === cursor) { count++; cursor = moment(cursor).subtract(1, 'day').format('YYYY-MM-DD'); }
      else if (day < cursor) break;
    }
    return count;
  }, [logs]);

  const flameSize = Math.min(28 + streak * 2, 42);
  const intensity = Math.min(streak / 14, 1);

  return (
    <div className="sp-glass-card rounded-2xl p-4 flex items-center gap-4 sp-fade-in" style={{ animationDelay: '200ms' }}>
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: 52, height: 52 }}>
        <div className="absolute inset-0 rounded-full" style={{
          background: `radial-gradient(circle, rgba(251,146,60,${0.15 + intensity * 0.25}), transparent 70%)`,
          animation: streak > 0 ? 'flamePulse 2s ease-in-out infinite' : 'none'
        }} />
        <span style={{ fontSize: flameSize, lineHeight: 1, filter: streak >= 7 ? 'drop-shadow(0 0 8px #fb923c)' : 'none' }}>🔥</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest mb-0.5">Check-in Streak</p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold text-white font-mono">{streak}</span>
          <span className="text-sm text-white/50">day{streak !== 1 ? 's' : ''}</span>
        </div>
        <p className="text-[11px] text-white/30 mt-0.5">
          {streak === 0 ? 'Check in today to start your streak!' : streak >= 7 ? '🏆 On fire! Keep it going!' : streak >= 3 ? '⚡ Great momentum!' : '💪 Building consistency'}
        </p>
      </div>
      {/* Mini day dots */}
      <div className="flex flex-col gap-1 shrink-0">
        {Array.from({ length: 7 }, (_, i) => {
          const day = moment().subtract(6 - i, 'days').format('YYYY-MM-DD');
          const logDays = logs.map(l => l.date || (l.timestamp || '').slice(0, 10));
          const active = logDays.includes(day);
          const isToday = i === 6;
          return (
            <div key={i} className="w-2 h-2 rounded-full transition-all duration-300"
              style={{
                background: active ? (isToday ? '#00D4FF' : '#10B981') : 'rgba(255,255,255,0.08)',
                boxShadow: active && isToday ? '0 0 6px #00D4FF' : 'none'
              }} />
          );
        })}
      </div>
    </div>
  );
}