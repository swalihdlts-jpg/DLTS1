import React from 'react';
import { Moon, SunMedium } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function BrightnessToggle({ compact = false }) {
  const [isBright, setIsBright] = React.useState(() => localStorage.getItem('dlts-brightness') === 'bright');

  React.useEffect(() => {
    document.documentElement.setAttribute('data-brightness', isBright ? 'bright' : 'normal');
    localStorage.setItem('dlts-brightness', isBright ? 'bright' : 'normal');
  }, [isBright]);

  const Icon = isBright ? SunMedium : Moon;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title={isBright ? 'Normal brightness' : 'Bright mode'}
      aria-label={isBright ? 'Switch to normal brightness' : 'Switch to bright mode'}
      onClick={() => setIsBright((value) => !value)}
      className={cn(
        'rounded-full border border-white/10 bg-[#111827] text-[#9CA3AF] hover:text-white hover:bg-white/10',
        compact ? 'h-8 w-8' : 'h-9 w-9'
      )}
    >
      <Icon className={compact ? 'h-4 w-4' : 'h-4 w-4'} />
    </Button>
  );
}