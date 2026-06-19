import React, { useEffect, useMemo, useState } from 'react';
import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

function AnimatedMetricValue({ value }) {
  const textValue = String(value ?? '0');
  const numberText = textValue.match(/[\d,]+(?:\.\d+)?/)?.[0] || '0';
  const target = useMemo(() => Number(numberText.replace(/,/g, '')) || 0, [numberText]);
  const prefix = textValue.slice(0, textValue.indexOf(numberText));
  const suffix = textValue.slice(textValue.indexOf(numberText) + numberText.length);
  const hasDecimals = numberText.includes('.');
  const [display, setDisplay] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    let frameId;
    const duration = 1700;
    const startTime = performance.now();
    const animate = (time) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) frameId = requestAnimationFrame(animate);
    };
    setDisplay(0);
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [target, pulseKey]);

  useEffect(() => {
    const restart = () => setPulseKey((key) => key + 1);
    window.addEventListener('dlts-dashboard-count', restart);
    return () => window.removeEventListener('dlts-dashboard-count', restart);
  }, []);

  const formatted = hasDecimals ?
  display.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) :
  Math.round(display).toLocaleString('en-US');

  return <span className="tabular-nums transition-all duration-300">{prefix}{formatted}{suffix}</span>;
}

export default function MetricCard({ title, value, icon: Icon, accent = 'cyan', subtitle, onClick, size = 'normal' }) {
  const styles = {
    green: {
      card: 'from-emerald-500/[0.20] via-[#11231f] to-[#111827] border-emerald-400/20 shadow-emerald-500/10',
      icon: 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30 shadow-emerald-500/20'
    },
    cyan: {
      card: 'from-cyan-500/[0.20] via-[#102333] to-[#111827] border-cyan-400/20 shadow-cyan-500/10',
      icon: 'text-[#06B6D4] bg-[#06B6D4]/10 border-[#06B6D4]/30 shadow-cyan-500/20'
    },
    red: {
      card: 'from-red-500/[0.18] via-[#2a171d] to-[#111827] border-red-400/20 shadow-red-500/10',
      icon: 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30 shadow-red-500/20'
    }
  };
  const current = styles[accent] || styles.cyan;
  const sizeClasses = {
    compact: 'min-h-[118px] p-3 lg:p-4',
    normal: 'min-h-[150px] p-4 lg:min-h-0 lg:p-5',
    large: 'min-h-[178px] p-5 lg:p-6'
  };
  const valueClasses = {
    compact: 'mt-3 text-xl',
    normal: 'mt-4 text-2xl lg:mt-3',
    large: 'mt-5 text-3xl'
  };
  const iconClasses = {
    compact: 'h-10 w-10 rounded-2xl',
    normal: 'h-12 w-12 lg:h-10 lg:w-10 lg:rounded-2xl',
    large: 'h-14 w-14 rounded-3xl'
  };

  const CardTag = onClick ? 'button' : 'div';

  return (
    <CardTag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'professional-page-card group relative w-full overflow-hidden rounded-[1.65rem] bg-gradient-to-br border text-left transition duration-500 will-change-transform',
        sizeClasses[size] || sizeClasses.normal,
        onClick && 'cursor-pointer hover:-translate-y-1 hover:shadow-2xl focus:outline-none focus:ring-2 focus:ring-[#06B6D4]/60',
        current.card
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_34%)] opacity-70" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9CA3AF]">{title}</p>
          <p className={cn('font-extrabold leading-tight text-[#F9FAFB] tracking-tight', valueClasses[size] || valueClasses.normal)}><AnimatedMetricValue value={value} /></p>
          {subtitle && <p className="mt-2 text-xs text-[#9CA3AF]">{subtitle}</p>}
        </div>
        <div className={cn('border flex items-center justify-center shrink-0 shadow-lg transition group-hover:scale-110', iconClasses[size] || iconClasses.normal, current.icon)}>
          <Icon className="h-5 w-5 lg:h-4 lg:w-4" />
        </div>
      </div>
      <div className="absolute right-[-2px] top-1/2 hidden h-12 w-9 -translate-y-1/2 items-center justify-center rounded-l-2xl bg-cyan-400 text-white shadow-[0_0_22px_rgba(34,211,238,0.75)] sm:flex lg:hidden">
        <Zap className="h-4 w-4 fill-white" />
      </div>
    </CardTag>
  );
}