import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

const cardSizeOptions = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
];

const listSizeOptions = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
];

const positionOptions = [
  { value: 'standard', label: 'Standard' },
  { value: 'center', label: 'Center' },
  { value: 'wide', label: 'Wide' },
];

function OptionGroup({ title, value, options, onChange }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-black uppercase tracking-[0.24em] text-white/45">{title}</p>
      <div className="grid grid-cols-3 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-2xl border px-3 py-2.5 text-xs font-bold text-white/70 transition hover:-translate-y-0.5 hover:border-cyan-200/45 hover:bg-white/[0.08]',
              value === option.value
                ? 'border-cyan-200/60 bg-white/[0.12] text-white shadow-[0_0_24px_rgba(var(--nav-glow-rgb),0.30)]'
                : 'border-white/10 bg-white/[0.035]'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function DashboardCustomizeDialog({ open, onOpenChange, cardSize, listSize, position, onCardSizeChange, onListSizeChange, onPositionChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-[2rem] border-white/10 bg-[#05070d]/95 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <SlidersHorizontal className="h-4 w-4 text-cyan-300" /> Customize Dashboard
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-5 pt-2">
          <OptionGroup title="Cards Position" value={position} options={positionOptions} onChange={onPositionChange} />
          <OptionGroup title="Cards Size" value={cardSize} options={cardSizeOptions} onChange={onCardSizeChange} />
          <OptionGroup title="List Size" value={listSize} options={listSizeOptions} onChange={onListSizeChange} />
          <Button className="w-full rounded-full bg-cyan-500 font-bold text-white hover:bg-cyan-400" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}