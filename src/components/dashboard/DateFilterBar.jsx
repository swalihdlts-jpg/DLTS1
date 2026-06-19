import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';

const QUICK = [
  { label: 'Today', key: 'today' },
  { label: 'Yesterday', key: 'yesterday' },
  { label: 'This Week', key: 'week' },
  { label: 'This Month', key: 'month' },
  { label: 'Last Month', key: 'lastmonth' },
];

export default function DateFilterBar({ startDate, endDate, activeQuick, onQuickSelect, onStartChange, onEndChange, onApply, onReset }) {
  return (
    <div className="rounded-xl border border-[#2D3748] bg-[#1E293B] p-3 flex flex-wrap items-center gap-2">
      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
      <div className="flex flex-wrap gap-1">
        {QUICK.map(q => (
          <button
            key={q.key}
            onClick={() => onQuickSelect(q.key)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-150',
              activeQuick === q.key
                ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(59,130,246,0.4)]'
                : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-white border border-white/[0.06]'
            )}
          >{q.label}</button>
        ))}
      </div>
      <div className="flex items-center gap-2 ml-auto">
        <input
          type="date"
          value={startDate}
          onChange={e => onStartChange(e.target.value)}
          className="h-8 px-2 rounded-lg border border-[#2D3748] bg-[#0F172A] text-white text-xs focus:border-blue-500 outline-none"
        />
        <span className="text-slate-600 text-xs">→</span>
        <input
          type="date"
          value={endDate}
          min={startDate}
          onChange={e => onEndChange(e.target.value)}
          className="h-8 px-2 rounded-lg border border-[#2D3748] bg-[#0F172A] text-white text-xs focus:border-blue-500 outline-none"
        />
        <Button size="sm" onClick={onApply} className="h-8 px-3 text-xs bg-blue-600 hover:bg-blue-500 border-0 text-white">Apply</Button>
        <Button size="sm" variant="ghost" onClick={onReset} className="h-8 w-8 p-0 text-slate-400 hover:text-white">
          <RotateCcw className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}