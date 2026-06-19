import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Plus, PenLine, ArrowDownToLine, Star, ClipboardCheck } from 'lucide-react';
import moment from 'moment';

export default function UserProfileHero({ user, onNewTransaction, onDrafts, onPettyExpense, onAttendance }) {
  const avatar = user?.avatar_url;
  const name = user?.full_name || user?.display_name || 'Staff';
  const initial = name?.[0]?.toUpperCase() || 'S';

  return (
    <motion.div
      initial={{ opacity: 0, y: -18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55 }}
      className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#080b12]/80 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.10)] backdrop-blur-2xl"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(239,68,68,0.24),transparent_30%),radial-gradient(circle_at_85%_20%,rgba(34,211,238,0.16),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_45%)]" />
      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 overflow-hidden rounded-[1.6rem] border border-white/15 bg-white/10 shadow-[0_0_34px_rgba(34,211,238,0.22)]">
            {avatar ? <img src={avatar} alt={name} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-cyan-400/25 to-red-400/20 text-3xl font-black text-white">{initial}</div>}
            <span className="absolute bottom-2 right-2 h-3 w-3 rounded-full border-2 border-[#080b12] bg-emerald-400" />
          </div>
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-bold text-white/80">
              <Star className="h-3.5 w-3.5 text-amber-300" /> Welcome back
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-4xl">Hi, {name}</h1>
            <p className="mt-1 text-sm font-medium text-white/45">{moment().format('dddd, D MMMM YYYY')} · Online now</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onDrafts} className="rounded-full border-amber-400/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/15">
            <PenLine className="h-3.5 w-3.5" /> Drafts
          </Button>
          <Button variant="outline" size="sm" onClick={onPettyExpense} className="rounded-full border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white">
            <ArrowDownToLine className="h-3.5 w-3.5" /> Petty Expense
          </Button>
          <Button variant="outline" size="sm" onClick={onAttendance} className="rounded-full border-emerald-400/30 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/15">
            <ClipboardCheck className="h-3.5 w-3.5" /> Attendance
          </Button>
          <Button size="sm" onClick={onNewTransaction} className="rounded-full bg-cyan-500 px-5 font-bold text-white shadow-[0_0_28px_rgba(6,182,212,0.38)] hover:bg-cyan-400">
            <Plus className="h-3.5 w-3.5" /> New Transaction
          </Button>
        </div>
      </div>
    </motion.div>
  );
}