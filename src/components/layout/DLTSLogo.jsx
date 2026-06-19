import React from 'react';
import { cn } from '@/lib/utils';

export default function DLTSLogo({ compact = false, className = '' }) {
  return (
    <div className={cn('flex items-center gap-3 select-none', className)}>
      <div className="relative h-11 w-11 rounded-full border border-amber-300/35 bg-gradient-to-br from-red-700 via-red-600 to-red-950 shadow-[0_0_28px_rgba(245,158,11,0.34),inset_0_1px_0_rgba(255,255,255,0.22)] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-1 rounded-full border border-black/30" />
        <svg viewBox="0 0 64 64" className="relative z-10 h-8 w-8 text-white drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="5" />
          <circle cx="32" cy="32" r="5" fill="currentColor" />
          <path d="M32 32 L32 13 M32 32 L16 42 M32 32 L48 42" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <span className="absolute -left-8 top-0 h-full w-6 rotate-12 bg-white/45 blur-sm animate-shimmer" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <p className="text-sm font-black tracking-[0.22em] text-white drop-shadow-[0_0_10px_rgba(245,158,11,0.45)]">DLTS</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">Office</p>
        </div>
      )}
    </div>
  );
}