import React from 'react';

export default function PortalHero({ title, subtitle, icon, cards }) {
  return (
    <div className="relative overflow-hidden rounded-[2.4rem] border border-white/10 bg-[#111827]/70 p-6 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.10)]">
      <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="absolute -bottom-14 left-10 h-40 w-40 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[1.35rem] border border-white/15 bg-white/10 text-2xl shadow-[0_0_30px_rgba(125,211,252,0.25)]">
            {icon}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white lg:text-4xl">{title}</h1>
          <p className="mt-2 max-w-xl text-sm text-white/45">{subtitle}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[520px]">
          {cards.map((card) => (
            <div key={card.label} className={`rounded-[1.75rem] border ${card.border} bg-gradient-to-br ${card.gradient} p-4 shadow-[0_18px_45px_rgba(0,0,0,0.25)]`}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/55">{card.label}</p>
              <p className="mt-2 font-mono text-2xl font-black text-white">{card.value}</p>
              <p className="mt-1 text-[10px] text-white/45">{card.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}