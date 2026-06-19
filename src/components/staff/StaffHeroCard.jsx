import React, { useState, useEffect, useRef } from 'react';
import { LogIn, LogOut, Loader2, Sun, Moon, Sunset, Plus } from 'lucide-react';
import moment from 'moment';

function useCountUp(target, duration = 1200) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!target) { setVal(0); return; }
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(ease * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration]);
  return val;
}

function LiveTimer({ checkinTimestamp }) {
  const [elapsed, setElapsed] = useState('');
  useEffect(() => {
    if (!checkinTimestamp) return;
    const tick = () => {
      const start = moment(checkinTimestamp);
      const diff = moment().diff(start, 'seconds');
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      setElapsed(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [checkinTimestamp]);
  return <span className="font-mono text-emerald-400 text-sm tabular-nums">{elapsed || '00:00:00'}</span>;
}

export default function StaffHeroCard({ user, attendanceStatus, checkingIn, onAttendance, checkinTime, onNewTransaction }) {
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
  const TimeIcon = h < 6 || h >= 20 ? Moon : h < 17 ? Sun : Sunset;
  const timeColor = h < 6 || h >= 20 ? 'text-indigo-400' : h < 17 ? 'text-amber-400' : 'text-orange-400';
  const firstName = user?.full_name?.split(' ')[0] || 'Staff';
  const profilePic = user?.profile_picture || user?.avatar_url || null;
  const initials = user?.full_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';

  return (
    <div className="sp-glass-card rounded-3xl p-5 relative overflow-hidden sp-fade-in">
      {/* BG glow */}
      <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />

      <div className="flex items-start gap-4 relative z-10">
        {/* Avatar with gradient ring */}
        <div className="relative shrink-0">
          <div className="w-16 h-16 rounded-full p-[2px]" style={{ background: 'linear-gradient(135deg, #00D4FF, #3B82F6, #8B5CF6)' }}>
            <div className="w-full h-full rounded-full overflow-hidden bg-[#0A0E17] flex items-center justify-center">
              {profilePic
                ? <img src={profilePic} className="w-full h-full object-cover" alt="" />
                : <span className="text-white font-bold text-xl">{initials}</span>
              }
            </div>
          </div>
          {/* Online dot */}
          <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0A0E17] bg-emerald-400 sp-pulse-dot" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <TimeIcon className={`w-4 h-4 ${timeColor}`} style={{ filter: `drop-shadow(0 0 6px currentColor)` }} />
            <span className="text-xs text-white/50 font-medium tracking-wide">{greeting}</span>
          </div>
          <h2 className="text-xl font-bold text-white leading-tight truncate">{firstName}!</h2>
          <p className="text-xs text-white/40 mt-0.5 truncate">{user?.email}</p>
          <p className="text-xs text-cyan-400/70 mt-0.5">{moment().format('dddd, DD MMMM YYYY')}</p>
        </div>
      </div>

      {/* Check-in area */}
      <div className="mt-4 relative z-10 flex items-center gap-2">
        {attendanceStatus === 'in' ? (
          <>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 sp-pulse-dot shrink-0" />
              <LiveTimer checkinTimestamp={checkinTime} />
            </div>
            <button
              onClick={onAttendance}
              disabled={checkingIn}
              className="sp-btn-checkout flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 hover:scale-105 disabled:opacity-50 shrink-0">
              {checkingIn ? <Loader2 className="w-3 h-3 animate-spin" /> : <LogOut className="w-3 h-3" />}
              Out
            </button>
          </>
        ) : (
          <button
            onClick={onAttendance}
            disabled={checkingIn || attendanceStatus === null}
            className="sp-btn-checkin flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 hover:scale-105 disabled:opacity-50 shrink-0">
            {checkingIn
              ? <Loader2 className="w-3 h-3 animate-spin" />
              : attendanceStatus === null
                ? <Loader2 className="w-3 h-3 animate-spin opacity-50" />
                : <LogIn className="w-3 h-3" />
            }
            {attendanceStatus === null ? 'Loading…' : 'Check In'}
          </button>
        )}

        {/* New Transaction button */}
        <button
          onClick={onNewTransaction}
          className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white transition-all duration-200 hover:scale-105 shrink-0"
          style={{ background: 'linear-gradient(135deg, #00D4FF, #3B82F6)', boxShadow: '0 4px 16px rgba(0,212,255,0.35)' }}>
          <Plus className="w-3.5 h-3.5" />
          New Transaction
        </button>
      </div>
    </div>
  );
}