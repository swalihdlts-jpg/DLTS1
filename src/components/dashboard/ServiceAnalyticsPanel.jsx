import React from 'react';
import { BarChart2, TrendingUp, Activity } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function ServiceAnalyticsPanel({ paidCount, totalReceived, totalProfit, serviceBreakdown }) {
  const chartData = serviceBreakdown.length
    ? serviceBreakdown.map(([service, stats]) => ({
        name: service.length > 12 ? `${service.slice(0, 12)}…` : service,
        received: Math.round(stats.received || 0),
        profit: Math.round(stats.profit || 0),
      }))
    : [{ name: 'No Data', received: 0, profit: 0 }];

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#080b12]/85 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.10)] backdrop-blur-2xl">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(239,68,68,0.18),transparent_28%),radial-gradient(circle_at_82%_16%,rgba(34,211,238,0.14),transparent_30%)]" />
      <div className="relative z-10 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-white">My Service Analytics</h2>
            <p className="text-xs text-white/40">Trading-style graph view for income and profit</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
            <BarChart2 className="h-5 w-5" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-center"><Activity className="mx-auto mb-2 h-4 w-4 text-white/45" /><p className="text-2xl font-black text-white">{paidCount}</p><p className="text-[10px] font-bold uppercase tracking-widest text-white/35">Jobs</p></div>
          <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-4 text-center"><TrendingUp className="mx-auto mb-2 h-4 w-4 text-emerald-200" /><p className="text-2xl font-black text-emerald-200">{totalReceived.toFixed(0)}</p><p className="text-[10px] font-bold uppercase tracking-widest text-emerald-100/45">Received</p></div>
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-400/10 p-4 text-center"><TrendingUp className="mx-auto mb-2 h-4 w-4 text-cyan-200" /><p className="text-2xl font-black text-cyan-200">{totalProfit.toFixed(0)}</p><p className="text-[10px] font-bold uppercase tracking-widest text-cyan-100/45">Profit</p></div>
        </div>

        <div className="h-72 rounded-[1.5rem] border border-white/10 bg-black/25 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 12, right: 12, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="receivedGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22d3ee" stopOpacity={0.55}/><stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/></linearGradient>
                <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#34d399" stopOpacity={0.45}/><stop offset="95%" stopColor="#34d399" stopOpacity={0}/></linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.42)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#08111f', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 16, color: '#fff' }} />
              <Area type="monotone" dataKey="received" stroke="#22d3ee" strokeWidth={3} fill="url(#receivedGradient)" />
              <Area type="monotone" dataKey="profit" stroke="#34d399" strokeWidth={3} fill="url(#profitGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}