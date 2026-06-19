import React from 'react';
import DLTSLogo from './DLTSLogo';

export default function IntroLoader() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#05070d] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(245,158,11,0.22),transparent_34%),radial-gradient(circle_at_20%_20%,rgba(239,68,68,0.16),transparent_26%)]" />
      <div className="relative flex flex-col items-center gap-6 animate-in fade-in zoom-in-95 duration-700">
        <div className="scale-150 animate-pulse drop-shadow-[0_0_40px_rgba(245,158,11,0.75)]">
          <DLTSLogo />
        </div>
        <div className="h-1.5 w-56 overflow-hidden rounded-full border border-amber-300/25 bg-white/10 shadow-[0_0_22px_rgba(245,158,11,0.28)]">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-red-500 via-amber-300 to-yellow-100 animate-shimmer" />
        </div>
        <p className="text-xs font-black uppercase tracking-[0.35em] text-amber-200/70">Loading DLTS</p>
      </div>
    </div>
  );
}