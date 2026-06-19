import React, { useMemo } from 'react';
import { Trophy, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import moment from 'moment';

export default function StaffLeaderboard({ currentUserName, onClose }) {
  const weekStart = moment().startOf('isoWeek').format('YYYY-MM-DD');

  const { data: allTx = [], isLoading } = useQuery({
    queryKey: ['leaderboard-transactions', weekStart],
    queryFn: () => base44.entities.Transaction.list('-date', 2000),
    staleTime: 60000,
  });

  const leaderboard = useMemo(() => {
    const thisWeek = allTx.filter(tx => (tx.date || '').slice(0, 10) >= weekStart);
    const byStaff = {};
    thisWeek.forEach(tx => {
      const name = tx.staff || 'Unknown';
      if (!byStaff[name]) byStaff[name] = { name, collected: 0, count: 0 };
      byStaff[name].collected += Number(tx.cash_amount || 0) + Number(tx.bank_amount || 0);
      byStaff[name].count += 1;
    });
    return Object.values(byStaff).sort((a, b) => b.collected - a.collected).slice(0, 10);
  }, [allTx, weekStart]);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div className="bg-[#07101F] border border-blue-500/20 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-bold text-white">Leaderboard</span>
          <span className="text-[10px] text-slate-500">This week</span>
        </div>
        {onClose && (
        <button onClick={onClose} className="text-white/30 hover:text-white/60">
          <X className="w-4 h-4" />
        </button>
      )}
      </div>

      {isLoading ? (
        <div className="text-xs text-slate-500 py-4 text-center">Loading...</div>
      ) : leaderboard.length === 0 ? (
        <div className="text-xs text-slate-600 py-4 text-center italic">No transactions this week yet.</div>
      ) : (
        <div className="space-y-2">
          {leaderboard.map((entry, i) => {
            const isMe = entry.name === currentUserName;
            const maxCollected = leaderboard[0]?.collected || 1;
            const barPct = Math.round((entry.collected / maxCollected) * 100);
            return (
              <div key={entry.name}
                className={`rounded-xl px-3 py-2.5 border transition-colors ${isMe
                  ? 'bg-cyan-500/10 border-cyan-500/30'
                  : 'bg-white/[0.03] border-white/[0.06]'}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-base w-5 text-center shrink-0">{medals[i] || `#${i + 1}`}</span>
                  <span className={`text-xs font-semibold flex-1 truncate ${isMe ? 'text-cyan-300' : 'text-white/80'}`}>
                    {entry.name} {isMe && <span className="text-[10px] text-cyan-500 font-normal">(you)</span>}
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 shrink-0">{entry.collected.toFixed(0)} AED</span>
                  <span className="text-[10px] text-slate-600 shrink-0">{entry.count} txn</span>
                </div>
                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${isMe ? 'bg-cyan-500' : 'bg-blue-600'}`} style={{ width: `${barPct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}