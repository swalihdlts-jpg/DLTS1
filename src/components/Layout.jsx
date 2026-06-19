import React, { useEffect, useMemo, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ArrowLeftRight, Calendar,
  FileText, RefreshCw, Users, Settings,
  LogOut, UserCircle2, UserCog, Store, MessageSquare,
  Bell, WalletCards, Scale, ArrowLeft, Search, AlertTriangle, X } from
'lucide-react';
import moment from 'moment';
import DLTSLogo from '@/components/layout/DLTSLogo';
import MainBottomNav from '@/components/layout/MainBottomNav';
import IntroLoader from '@/components/layout/IntroLoader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import GlobalUndoRedoControls from '@/components/GlobalUndoRedoControls';
import ExpenseAlertsPanel from '@/components/layout/ExpenseAlertsPanel';
import BrightnessToggle from '@/components/settings/BrightnessToggle';
import SettingsDrawer from '@/components/settings/SettingsDrawer';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';
import { useAutoLogout } from '@/hooks/useAutoLogout';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const adminNavItems = [
{ path: '/', icon: LayoutDashboard, label: 'Dashboard' },
{ path: '/transactions', icon: ArrowLeftRight, label: 'Transactions' },
{ path: '/daily-report', icon: FileText, label: 'Daily Report' },
{ path: '/messages', icon: MessageSquare, label: 'Messages' },
{ path: '/calendar', icon: Calendar, label: 'Calendar' },
{ path: '/recurring', icon: RefreshCw, label: 'Recurring' },
{ path: '/customers', icon: Users, label: 'Customers' },
{ path: '/services', icon: Settings, label: 'Services' },
{ path: '/invoices', icon: FileText, label: 'Invoices' },
{ path: '/expenses', icon: WalletCards, label: 'Expenses' },
{ path: '/final-accounts', icon: Scale, label: 'Final Accounts' },
{ path: '/vendors', icon: Store, label: 'Vendors' },
{ path: '/staff', icon: UserCog, label: 'Staff' }];


const userNavItems = [
{ path: '/', icon: LayoutDashboard, label: 'Dashboard' },
{ path: '/transactions', icon: ArrowLeftRight, label: 'Transactions' },
{ path: '/messages', icon: MessageSquare, label: 'Messages' },
{ path: '/user-daily-report', icon: FileText, label: 'Daily Report' },
{ path: '/customers', icon: Users, label: 'Customers' },
{ path: '/calendar', icon: Calendar, label: 'Calendar' },
{ path: '/invoices', icon: FileText, label: 'Invoices' },
{ path: '/expenses', icon: WalletCards, label: 'Expenses' },
{ path: '/vendors', icon: Store, label: 'Vendors' },
{ path: '/services-manager', icon: Settings, label: 'Services' }];

const customerNavItems = [
{ path: '/', icon: UserCircle2, label: 'Customer Portal' }];

const vendorNavItems = [
{ path: '/', icon: Store, label: 'Vendor Portal' }];

const staffPortalNavItems = [
{ path: '/', icon: ArrowLeftRight, label: 'Transactions' }];



// Map paths to titles for the mobile TopBar
const pathTitles = {
  '/': 'Dashboard',
  '/transactions': 'Transactions',
  '/messages': 'Message Inbox',
  '/calendar': 'Calendar',
  '/daily-report': 'Daily Report',
  '/recurring': 'Recurring',
  '/customers': 'Customers',
  '/services': 'Services',
  '/invoices': 'Invoices',
  '/expenses': 'Expenses',
  '/final-accounts': 'Final Accounts',
  '/vendors': 'Vendors',
  '/staff': 'Staff',
  '/services-manager': 'Services',
  '/user-daily-report': 'Daily Report',
  '/account-settings': 'Account Settings',
  '/customer-portal': 'Customer Portal',
  '/vendor-portal': 'Vendor Portal',
  '/customer': 'Customer Detail',
  '/profit-analytics': 'Profit Analytics',
  '/bank-statements': 'Bank Statements',
  '/user-dashboard': 'Dashboard'
};

// Top-level routes that should NOT show a back button
const rootPaths = new Set(['/', '/user-dashboard']);

export default function Layout() {
  const [showIntro, setShowIntro] = useState(() => !sessionStorage.getItem('dlts-intro-seen'));
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Auto-logout after 5 min of inactivity for non-admin users
  useAutoLogout({
    enabled: !!user && !isAdminUser(user),
    onLogout: () => logout(true, 'auto')
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--app-brightness', String(Number(localStorage.getItem('dlts-brightness-level') || 100) / 100));
    document.documentElement.style.setProperty('--nav-glow-rgb', localStorage.getItem('dlts-nav-glow') || '6 182 212');
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('dlts-intro-seen', 'true');
      setShowIntro(false);
    }, 1450);
    return () => window.clearTimeout(timer);
  }, []);

  const isAdmin = isAdminUser(user);
  const isCustomerPortal = user?.role === 'customer_portal';
  const isVendorPortal = user?.role === 'vendor_portal';
  const isStaffPortal = user?.role === 'staff_portal' || user?.role === 'user';
  const navItems = isAdmin ? adminNavItems : isCustomerPortal ? customerNavItems : isVendorPortal ? vendorNavItems : isStaffPortal ? staffPortalNavItems : userNavItems;

  const { data: alertTransactions = [] } = useQuery({
    queryKey: ['layout-expense-alerts'],
    queryFn: () => base44.entities.Transaction.list('-due_date', 100),
    enabled: !!user && !isCustomerPortal && !isVendorPortal && !isStaffPortal
  });
  const expenseAlerts = useMemo(() => alertTransactions.
  filter((tx) => tx.due_date && ['Pending', 'Partial', 'Advance'].includes(tx.status) && !tx.is_muted).
  slice(0, 20).
  map((tx) => ({ title: tx.customer_name || 'Pending Expense', ref: tx.auto_ref || tx.reference_number || 'Transaction', amount: tx.pending_amount || tx.deducted || tx.vendor_expense || 0, date: tx.due_date })), [alertTransactions]);

  // Overdue due-date alerts (today or past, Pending/Partial)
  const overdueAlerts = useMemo(() => alertTransactions.filter(tx =>
    tx.due_date &&
    ['Pending', 'Partial'].includes(tx.status) &&
    !tx.is_muted &&
    moment(tx.due_date).isSameOrBefore(moment(), 'day')
  ), [alertTransactions]);
  const [dismissedOverdue, setDismissedOverdue] = useState(false);
  useEffect(() => { setDismissedOverdue(false); }, [location.pathname]);

  // Staff portal has its own full-screen layout — bypass the shared layout entirely
  if (isStaffPortal) {
    return (
      <div className="h-screen overflow-y-auto no-scrollbar bg-[#0B1120]">
        <Outlet />
      </div>
    );
  }

  const pageTitle = pathTitles[location.pathname] || 'DLTS Office';
  const isRootPath = rootPaths.has(location.pathname);
  const useGlassPageTheme = !['/', '/user-dashboard'].includes(location.pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B1120]">
      {showIntro && <IntroLoader />}

      {/* Sign out confirmation dialog */}
      <Dialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Sign Out</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to sign out?</p>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmLogout(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={() => logout(true, 'manual')}>Sign Out</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Desktop top bar */}
        <header className="hidden lg:flex h-16 border-b border-amber-300/10 bg-[#080b12]/82 backdrop-blur-2xl items-center gap-4 px-7 shrink-0 shadow-[0_0_35px_rgba(180,83,9,0.12)] opacity-75">
          <DLTSLogo />
          <div className="ml-4 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white/80">{pageTitle}</div>
          <div className="ml-auto flex items-center gap-3">
            <GlobalUndoRedoControls />
            <BrightnessToggle />
            <button onClick={() => setAlertsOpen(true)} className="relative h-9 w-9 rounded-full border border-white/10 bg-[#111827] text-[#9CA3AF] flex items-center justify-center hover:text-white">
              <Bell className="h-4 w-4" />
              {expenseAlerts.length > 0 && <span className="absolute -right-1 -top-1 min-w-4 h-4 rounded-full bg-amber-400 text-[9px] font-bold text-black flex items-center justify-center">{expenseAlerts.length}</span>}
            </button>
            <button onClick={() => setSettingsOpen(true)} className="h-9 w-9 rounded-full border border-white/10 bg-[#111827] text-[#9CA3AF] flex items-center justify-center hover:text-white" title="Settings">
              <Settings className="h-4 w-4" />
            </button>
            <div className="text-xs text-[#9CA3AF] font-medium bg-[#111827] border border-white/10 px-4 py-2 rounded-full select-none">
              {new Date().toLocaleDateString('en-AE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          </div>
        </header>

        {/* Mobile TopBar — shows current page title + optional back button */}
        <header
          className="lg:hidden flex items-center gap-2 px-3 border-b border-amber-300/10 bg-[#080b12]/90 backdrop-blur-2xl shrink-0 select-none"
          style={{ paddingTop: `calc(env(safe-area-inset-top) + 0.5rem)`, paddingBottom: '0.5rem', minHeight: '3rem' }}>
          
          {!isRootPath ?
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/60 hover:text-white hover:bg-white/10 select-none"
            onClick={() => navigate(-1)}>
            
              <ArrowLeft className="w-4 h-4" />
            </Button> :

          <DLTSLogo compact />
          }
          <span className="text-sm font-semibold text-white flex-1 truncate">{pageTitle}</span>
          <button onClick={() => setAlertsOpen(true)} className="relative h-8 w-8 rounded-full bg-white/10 text-white/60 flex items-center justify-center">
            <Bell className="w-4 h-4" />
            {expenseAlerts.length > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-3.5 h-3.5 rounded-full bg-amber-400 text-[8px] font-bold text-black flex items-center justify-center">{expenseAlerts.length}</span>}
          </button>
          <BrightnessToggle compact />
          <button onClick={() => setSettingsOpen(true)} className="h-8 w-8 rounded-full bg-white/10 text-white/60 flex items-center justify-center">
            <Settings className="w-4 h-4" />
          </button>
          <GlobalUndoRedoControls compact />
          {isRootPath &&
          <div className="text-[10px] text-white/30 font-mono bg-white/[0.04] border border-white/[0.05] px-2 py-0.5 rounded-full">
              {new Date().toLocaleDateString('en-AE', { month: 'short', day: 'numeric' })}
            </div>
          }
        </header>

        {/* Page content */}
        <div
          className={cn(
            "flex-1 overflow-y-auto no-scrollbar pb-[calc(env(safe-area-inset-bottom)+6rem)] lg:pb-28",
            useGlassPageTheme && "glass-page-theme"
          )}>
          
          {/* Overdue due-date alert banner */}
          {overdueAlerts.length > 0 && !dismissedOverdue && (
            <div className="mx-3 mt-3 mb-1 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 backdrop-blur-sm">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-red-300">
                  {overdueAlerts.length} overdue payment{overdueAlerts.length > 1 ? 's' : ''} — due date passed
                </p>
                <p className="text-[11px] text-red-400/80 mt-0.5 truncate">
                  {overdueAlerts.slice(0, 3).map(tx => tx.customer_name).join(', ')}
                  {overdueAlerts.length > 3 ? ` +${overdueAlerts.length - 3} more` : ''}
                </p>
              </div>
              <button onClick={() => setDismissedOverdue(true)} className="text-red-400/60 hover:text-red-300 transition-colors shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <Outlet />
        </div>

        <MainBottomNav user={user} />
      </main>
      <ExpenseAlertsPanel open={alertsOpen} onClose={() => setAlertsOpen(false)} alerts={expenseAlerts} />
      <SettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} />
      </div>);

}