import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

function AnimatedCounter({ value }) {
  const [display, setDisplay] = useState(0);
  const numVal = parseFloat(String(value).replace(/[^0-9.]/g, '')) || 0;
  const prefix = String(value).match(/^[^0-9]*/)?.[0] || '';
  const suffix = String(value).match(/[^0-9.]*$/)?.[0] || '';

  useEffect(() => {
    let start = 0;
    const duration = 1500;
    const step = 20;
    const increment = numVal / (duration / step);
    const timer = setInterval(() => {
      start += increment;
      if (start >= numVal) { setDisplay(numVal); clearInterval(timer); }
      else setDisplay(start);
    }, step);
    return () => clearInterval(timer);
  }, [numVal]);

  const formatted = numVal % 1 !== 0
    ? display.toFixed(2)
    : Math.round(display).toLocaleString();

  return <span>{prefix}{formatted}{suffix}</span>;
}

const colorConfig = {
  blue:   {
    gradient: 'from-blue-600/20 via-blue-500/10 to-blue-400/5',
    border: 'border-blue-400/25',
    icon: 'bg-blue-500/20 text-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.3)]',
    value: 'text-blue-300',
    glow: 'shadow-[0_4px_30px_rgba(59,130,246,0.2)]',
    ring: 'ring-blue-400/30',
    bar: 'from-blue-500 to-cyan-400',
    dot: 'bg-blue-400',
    orb: 'bg-blue-500/20',
  },
  green:  {
    gradient: 'from-emerald-600/20 via-emerald-500/10 to-emerald-400/5',
    border: 'border-emerald-400/25',
    icon: 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)]',
    value: 'text-emerald-300',
    glow: 'shadow-[0_4px_30px_rgba(16,185,129,0.2)]',
    ring: 'ring-emerald-400/30',
    bar: 'from-emerald-500 to-teal-400',
    dot: 'bg-emerald-400',
    orb: 'bg-emerald-500/20',
  },
  amber:  {
    gradient: 'from-amber-600/20 via-amber-500/10 to-amber-400/5',
    border: 'border-amber-400/25',
    icon: 'bg-amber-500/20 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)]',
    value: 'text-amber-300',
    glow: 'shadow-[0_4px_30px_rgba(245,158,11,0.2)]',
    ring: 'ring-amber-400/30',
    bar: 'from-amber-500 to-orange-400',
    dot: 'bg-amber-400',
    orb: 'bg-amber-500/20',
  },
  purple: {
    gradient: 'from-purple-600/20 via-purple-500/10 to-purple-400/5',
    border: 'border-purple-400/25',
    icon: 'bg-purple-500/20 text-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.3)]',
    value: 'text-purple-300',
    glow: 'shadow-[0_4px_30px_rgba(168,85,247,0.2)]',
    ring: 'ring-purple-400/30',
    bar: 'from-purple-500 to-pink-400',
    dot: 'bg-purple-400',
    orb: 'bg-purple-500/20',
  },
  teal:   {
    gradient: 'from-teal-600/20 via-teal-500/10 to-teal-400/5',
    border: 'border-teal-400/25',
    icon: 'bg-teal-500/20 text-teal-400 shadow-[0_0_20px_rgba(20,184,166,0.3)]',
    value: 'text-teal-300',
    glow: 'shadow-[0_4px_30px_rgba(20,184,166,0.2)]',
    ring: 'ring-teal-400/30',
    bar: 'from-teal-500 to-cyan-400',
    dot: 'bg-teal-400',
    orb: 'bg-teal-500/20',
  },
  red:    {
    gradient: 'from-red-600/20 via-red-500/10 to-red-400/5',
    border: 'border-red-400/25',
    icon: 'bg-red-500/20 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.3)]',
    value: 'text-red-300',
    glow: 'shadow-[0_4px_30px_rgba(239,68,68,0.2)]',
    ring: 'ring-red-400/30',
    bar: 'from-red-500 to-rose-400',
    dot: 'bg-red-400',
    orb: 'bg-red-500/20',
  },
};

export default function StatCard({ title, value, icon: Icon, color = 'blue', subtitle, onClick, large = false }) {
  const cfg = colorConfig[color] || colorConfig.blue;
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      whileHover={{ y: -4, scale: 1.015 }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-gradient-to-br backdrop-blur-md transition-all duration-500 will-change-transform",
        cfg.gradient,
        cfg.border,
        hovered ? `${cfg.glow} ring-1 ${cfg.ring}` : 'shadow-sm',
        onClick && "cursor-pointer",
        large ? "p-6" : "p-5"
      )}
    >
      {/* Glass overlay */}
      <div className="absolute inset-0 bg-white/[0.02] rounded-2xl pointer-events-none" />

      {/* Corner orb glow */}
      <div className={cn("absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-40 pointer-events-none", cfg.orb)} />

      {/* Shimmer streak on hover */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        initial={{ x: '-100%', opacity: 0 }}
        animate={hovered ? { x: '200%', opacity: 1 } : { x: '-100%', opacity: 0 }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)',
          width: '60%',
          skewX: '-15deg',
        }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">{title}</p>
          <p className={cn(
            "font-extrabold tracking-tight leading-none font-mono",
            cfg.value,
            large ? "text-3xl" : "text-xl"
          )}>
            <AnimatedCounter value={value} />
          </p>
          {subtitle && (
            <p className="text-[10px] text-white/30 mt-2 font-medium">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={cn(
            "p-2.5 rounded-xl shrink-0 transition-all duration-300",
            cfg.icon,
            hovered && "scale-110"
          )}>
            <Icon className={large ? "w-6 h-6" : "w-4 h-4"} />
          </div>
        )}
      </div>

      {/* Animated bottom bar */}
      <motion.div
        className={cn("absolute bottom-0 left-0 h-[2px] bg-gradient-to-r rounded-full", cfg.bar)}
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: hovered ? 1 : 0, opacity: hovered ? 1 : 0 }}
        transition={{ duration: 0.35 }}
        style={{ originX: 0, width: '100%' }}
      />

      {/* Pulse dot top-right */}
      <div className={cn("absolute top-4 right-4 w-1.5 h-1.5 rounded-full opacity-50 animate-pulse", cfg.dot)} />
    </motion.div>
  );
}