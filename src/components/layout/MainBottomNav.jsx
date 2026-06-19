import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, ArrowLeftRight, FileText, Grid3X3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isAdminUser } from '@/lib/roles';

export default function MainBottomNav({ user }) {
  const location = useLocation();
  const isAdmin = isAdminUser(user);
  const items = [
    { path: '/', icon: Home, label: 'Home' },
    { path: '/transactions', icon: ArrowLeftRight, label: 'Transacitons' },
    { path: isAdmin ? '/daily-report' : '/user-daily-report', icon: FileText, label: 'Daily Report' },
    { path: isAdmin ? '/services' : '/services-manager', icon: Grid3X3, label: 'Services' },
  ];

  return (
    <nav className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-3 py-2 backdrop-blur-xl shadow-[0_18px_45px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] select-none">
      <div className="flex items-center gap-3 sm:gap-4">
        {items.map((item) => {
          const active = location.pathname === item.path || (item.path === '/services' && location.pathname === '/services-manager');
          const isHome = item.path === '/';
          const isServices = item.path === '/services' || item.path === '/services-manager';
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => { if (item.path === '/') window.dispatchEvent(new Event('dlts-dashboard-count')); }}
              aria-label={item.label}
              title={item.label}
              className={cn(
                'nav-bubble group relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border text-white/82 transition-all duration-200 sm:h-16 sm:w-16',
                active
                  ? 'border-cyan-200/65 bg-white/[0.16] text-white shadow-[0_0_22px_rgba(34,211,238,0.28),inset_0_2px_16px_rgba(255,255,255,0.22)]'
                  : 'border-white/16 bg-white/[0.06] shadow-[inset_0_1px_12px_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.30)] hover:-translate-y-1 hover:border-cyan-200/45 hover:text-white hover:bg-white/[0.1]'
              )}
            >
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_22%,rgba(255,255,255,0.22),transparent_34%),radial-gradient(circle_at_72%_82%,rgba(34,211,238,0.08),transparent_48%)]" />
              <item.icon className={cn('relative z-10 h-6 w-6 transition-transform duration-200 group-hover:scale-110', active && 'text-cyan-50')} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}