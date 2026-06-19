import React from 'react';
import moment from 'moment';

export default function ShiftScheduleWidget() {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = moment().startOf('isoWeek').add(i, 'days');
    const isToday = d.isSame(moment(), 'day');
    const isPast = d.isBefore(moment(), 'day');
    // Weekends (Fri=5, Sat=6 in isoWeek) are "off"
    const isOff = i >= 4;
    return { d, isToday, isPast, isOff };
  });

  return (
    <div className="sp-glass-card rounded-2xl p-4 sp-fade-in" style={{ animationDelay: '350ms' }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">Shift Schedule</p>
          <p className="text-sm font-bold text-white mt-0.5">This Week</p>
        </div>
        <span className="text-xs text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-full px-2.5 py-0.5 font-semibold">
          {days.filter(d => !d.isOff).length} work days
        </span>
      </div>
      <div className="flex gap-2">
        {days.map(({ d, isToday, isPast, isOff }) => (
          <div key={d.format('ddd')} className="flex-1 flex flex-col items-center gap-1.5">
            <span className="text-[9px] font-semibold text-white/30 uppercase">{d.format('ddd')}</span>
            <div
              className={`w-full aspect-square rounded-xl flex items-center justify-center text-xs font-bold transition-all duration-300
                ${isToday
                  ? 'sp-today-ring text-white'
                  : isPast && !isOff
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    : isOff
                      ? 'bg-white/[0.03] text-white/15 border border-white/5'
                      : 'bg-white/[0.06] text-white/40 border border-white/10'
                }`}
              style={isToday ? {
                background: 'linear-gradient(135deg, rgba(0,212,255,0.2), rgba(59,130,246,0.2))',
                border: '1px solid rgba(0,212,255,0.4)',
                boxShadow: '0 0 12px rgba(0,212,255,0.3), inset 0 1px 0 rgba(255,255,255,0.1)'
              } : {}}>
              {d.format('D')}
            </div>
            {!isOff && (
              <span className={`text-[8px] font-medium ${isToday ? 'text-cyan-400' : isPast ? 'text-emerald-500/60' : 'text-white/20'}`}>
                {isToday ? '09-18' : isPast ? '✓' : '09-18'}
              </span>
            )}
            {isOff && <span className="text-[8px] text-white/15">Off</span>}
          </div>
        ))}
      </div>
    </div>
  );
}