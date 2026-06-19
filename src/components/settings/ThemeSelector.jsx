import React from 'react';
import { Check, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

const themes = [
  { id: 'dark', name: 'DLTS Dark', desc: 'Current dark glass theme', bg: 'from-slate-950 via-slate-900 to-cyan-950', accent: 'bg-cyan-400' },
  { id: 'emerald', name: 'Emerald Soft', desc: 'Green 3D soft control style', bg: 'from-emerald-950 via-green-900 to-lime-950', accent: 'bg-emerald-400' },
  { id: 'blue', name: 'Blue Glass', desc: 'Clear blue glass profile style', bg: 'from-blue-950 via-sky-900 to-indigo-950', accent: 'bg-blue-400' },
  { id: 'pastel', name: 'Pastel Control', desc: 'Light pastel control dashboard', bg: 'from-rose-100 via-sky-100 to-indigo-200', accent: 'bg-violet-500' },
];

export default function ThemeSelector() {
  const [selected, setSelected] = React.useState(() => localStorage.getItem('dlts-theme') || 'dark');

  const applyTheme = (themeId) => {
    setSelected(themeId);
    localStorage.setItem('dlts-theme', themeId);
    document.documentElement.setAttribute('data-theme', themeId);
  };

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', selected);
  }, [selected]);

  return (
    <div className="rounded-[1.65rem] border border-white/10 bg-white/[0.04] p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Palette className="w-5 h-5 text-cyan-300" />
        <div>
          <h2 className="text-sm font-semibold text-white/80 uppercase tracking-widest">App Themes</h2>
          <p className="text-xs text-white/40">Available for admin and users</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {themes.map((theme) => (
          <button
            key={theme.id}
            onClick={() => applyTheme(theme.id)}
            className={cn(
              'relative overflow-hidden rounded-3xl border p-4 text-left transition-all hover:-translate-y-0.5',
              selected === theme.id ? 'border-cyan-300/60 ring-2 ring-cyan-300/20' : 'border-white/10'
            )}
          >
            <div className={cn('absolute inset-0 bg-gradient-to-br opacity-90', theme.bg)} />
            <div className="relative space-y-4">
              <div className="flex justify-between">
                <div className="h-10 w-10 rounded-2xl bg-white/20 backdrop-blur-md" />
                {selected === theme.id && <div className="h-7 w-7 rounded-full bg-white text-slate-900 flex items-center justify-center"><Check className="w-4 h-4" /></div>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="h-12 rounded-2xl bg-white/20 backdrop-blur-md" />
                <div className="h-12 rounded-2xl bg-white/15 backdrop-blur-md" />
                <div className="h-12 rounded-2xl bg-white/20 backdrop-blur-md" />
              </div>
              <div>
                <p className="text-sm font-bold text-white drop-shadow">{theme.name}</p>
                <p className="text-xs text-white/75">{theme.desc}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}