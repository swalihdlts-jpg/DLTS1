import React from 'react';
import { Sparkles, SunMedium } from 'lucide-react';
import { cn } from '@/lib/utils';

const glowColors = [
  { id: 'cyan', name: 'Ice Cyan', value: '6 182 212', preview: 'bg-cyan-400' },
  { id: 'red', name: 'Ruby Red', value: '239 68 68', preview: 'bg-red-500' },
  { id: 'blue', name: 'Neon Blue', value: '59 130 246', preview: 'bg-blue-500' },
  { id: 'violet', name: 'Violet', value: '139 92 246', preview: 'bg-violet-500' },
  { id: 'emerald', name: 'Emerald', value: '16 185 129', preview: 'bg-emerald-500' },
  { id: 'amber', name: 'Amber', value: '245 158 11', preview: 'bg-amber-500' },
];

const applyAppearance = (brightness, glow) => {
  document.documentElement.style.setProperty('--app-brightness', String(brightness / 100));
  document.documentElement.style.setProperty('--nav-glow-rgb', glow);
};

export default function AppearanceControls() {
  const [brightness, setBrightness] = React.useState(() => Number(localStorage.getItem('dlts-brightness-level') || 100));
  const [glow, setGlow] = React.useState(() => localStorage.getItem('dlts-nav-glow') || glowColors[0].value);

  React.useEffect(() => {
    applyAppearance(brightness, glow);
    localStorage.setItem('dlts-brightness-level', String(brightness));
    localStorage.setItem('dlts-nav-glow', glow);
  }, [brightness, glow]);

  return (
    <div className="rounded-[1.65rem] border border-white/10 bg-white/[0.04] p-5 space-y-5">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-cyan-300" />
        <div>
          <h2 className="text-sm font-semibold text-white/80 uppercase tracking-widest">Brightness and Navigation Glow</h2>
          <p className="text-xs text-white/40">Adjust the full app brightness and sidebar edge-light color</p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-white/60">
          <span className="flex items-center gap-2"><SunMedium className="w-4 h-4 text-amber-300" /> Brightness</span>
          <span className="font-mono text-white/80">{brightness}%</span>
        </div>
        <input
          type="range"
          min="85"
          max="130"
          value={brightness}
          onChange={(event) => setBrightness(Number(event.target.value))}
          className="w-full accent-cyan-300"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {glowColors.map((color) => (
          <button
            key={color.id}
            type="button"
            onClick={() => setGlow(color.value)}
            className={cn(
              'flex items-center gap-2 rounded-2xl border p-3 text-left text-xs font-semibold text-white/75 transition-all hover:-translate-y-0.5',
              glow === color.value ? 'border-white/50 bg-white/12 shadow-[0_0_24px_rgba(var(--nav-glow-rgb),0.28)]' : 'border-white/10 bg-white/[0.03]'
            )}
          >
            <span className={cn('h-5 w-5 rounded-full shadow-lg', color.preview)} />
            {color.name}
          </button>
        ))}
      </div>
    </div>
  );
}