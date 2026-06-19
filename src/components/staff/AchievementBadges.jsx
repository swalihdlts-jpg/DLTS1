import React from 'react';

const BADGES = [
  { id: 'first_txn', icon: '⚡', label: 'First Sale', desc: 'Complete your first transaction', req: (s) => s.totalTxns >= 1 },
  { id: 'txn_10', icon: '🌟', label: 'Rising Star', desc: '10 transactions', req: (s) => s.totalTxns >= 10 },
  { id: 'txn_50', icon: '🚀', label: 'Launcher', desc: '50 transactions', req: (s) => s.totalTxns >= 50 },
  { id: 'txn_100', icon: '💯', label: 'Centurion', desc: '100 transactions', req: (s) => s.totalTxns >= 100 },
  { id: 'streak_3', icon: '🔥', label: 'On a Roll', desc: '3-day streak', req: (s) => s.streak >= 3 },
  { id: 'streak_7', icon: '🏆', label: 'Week Warrior', desc: '7-day streak', req: (s) => s.streak >= 7 },
  { id: 'streak_30', icon: '👑', label: 'Legend', desc: '30-day streak', req: (s) => s.streak >= 30 },
  { id: 'cash_1k', icon: '💰', label: 'Cash King', desc: '1,000 AED in a day', req: (s) => s.bestDayCash >= 1000 },
  { id: 'cash_5k', icon: '💎', label: 'Diamond Day', desc: '5,000 AED in a day', req: (s) => s.bestDayCash >= 5000 },
  { id: 'top_performer', icon: '🥇', label: 'Top Performer', desc: '#1 on leaderboard', req: (s) => s.leaderboardRank === 1 },
];

export default function AchievementBadges({ stats }) {
  return (
    <div className="sp-glass-card rounded-2xl p-4 sp-fade-in" style={{ animationDelay: '300ms' }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">Achievements</p>
          <p className="text-sm font-bold text-white mt-0.5">
            {BADGES.filter(b => b.req(stats)).length} / {BADGES.length} unlocked
          </p>
        </div>
        <div className="text-2xl">🎖️</div>
      </div>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {BADGES.map((badge) => {
          const unlocked = badge.req(stats);
          return (
            <div key={badge.id} className="flex flex-col items-center gap-1.5 shrink-0 group cursor-default" style={{ minWidth: 64 }}>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl transition-all duration-300 relative overflow-hidden
                ${unlocked
                  ? 'sp-badge-unlocked group-hover:scale-110'
                  : 'bg-white/[0.04] grayscale opacity-40'
                }`}>
                {unlocked && (
                  <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-transparent sp-badge-shine" />
                )}
                {badge.icon}
              </div>
              <span className={`text-[9px] font-semibold text-center leading-tight max-w-[64px] ${unlocked ? 'text-white/70' : 'text-white/20'}`}>
                {badge.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}