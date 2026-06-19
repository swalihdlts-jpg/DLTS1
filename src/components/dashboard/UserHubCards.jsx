import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function UserHubCards({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <Link key={item.path} to={item.path}>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.035, duration: 0.35 }}
              whileHover={{ y: -4, scale: 1.025 }}
              className={`group relative min-h-[128px] overflow-hidden rounded-[1.7rem] border border-white/10 bg-gradient-to-br ${item.color} p-4 shadow-2xl transition-all ${item.glow}`}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_15%,rgba(255,255,255,0.18),transparent_32%)] opacity-80" />
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-2xl transition group-hover:bg-white/15" />
              <div className="relative z-10 flex h-full flex-col justify-between gap-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white shadow-lg shadow-black/20">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-white">{item.label}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Open module</p>
                </div>
              </div>
            </motion.div>
          </Link>
        );
      })}
    </div>
  );
}