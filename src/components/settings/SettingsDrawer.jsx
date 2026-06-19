import React, { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Settings, LogOut, SlidersHorizontal, UserCircle2, Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import ThemeSelector from '@/components/settings/ThemeSelector';
import AppearanceControls from '@/components/settings/AppearanceControls';
import DashboardCustomizeDialog from '@/components/dashboard/pro/DashboardCustomizeDialog';
import { isAdminUser } from '@/lib/roles';

export default function SettingsDrawer({ open, onOpenChange }) {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [resetStep, setResetStep] = useState(0); // 0=closed, 1=first confirm, 2=type confirm
  const [resetInput, setResetInput] = useState('');
  const [resetting, setResetting] = useState(false);

  const [cardSize, setCardSize] = useState(() => localStorage.getItem('dlts-dashboard-card-size') || 'normal');
  const [listSize, setListSize] = useState(() => localStorage.getItem('dlts-dashboard-list-size') || 'normal');
  const [cardPosition, setCardPosition] = useState(() => localStorage.getItem('dlts-dashboard-card-position') || 'standard');

  const handleFactoryReset = async () => {
    setResetting(true);
    try {
      const entities = [
        'Transaction', 'TransactionDraft', 'AccountingLedger', 'BalanceAuditLog',
        'BalanceRecord', 'BalanceAdjustment', 'BankMovement', 'PettyExpense',
        'InvoiceCounter', 'InvoiceRecord', 'TransactionRequest'
      ];
      for (const entity of entities) {
        await base44.entities[entity].filter({}).then(async (records) => {
          for (const r of records) {
            await base44.entities[entity].delete(r.id);
          }
        });
      }
      toast({ title: '✓ Factory reset complete', description: 'All transactions and financial records have been cleared.', duration: 5000 });
      setResetStep(0);
      setResetInput('');
    } catch (err) {
      toast({ title: 'Reset failed', description: err.message, duration: 6000 });
    } finally {
      setResetting(false);
    }
  };

  const updateDashboardSetting = (key, setter) => (value) => {
    setter(value);
    localStorage.setItem(`dlts-dashboard-${key}`, value);
    window.dispatchEvent(new Event('dlts-dashboard-settings-changed'));
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-[92vw] overflow-y-auto border-white/10 bg-[#05070d]/95 text-white backdrop-blur-2xl sm:max-w-md">
          <SheetHeader className="mb-5">
            <SheetTitle className="flex items-center gap-2 text-white">
              <Settings className="h-5 w-5 text-cyan-300" /> Settings
            </SheetTitle>
          </SheetHeader>

          <div className="space-y-5">
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.05] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/10">
                  <UserCircle2 className="h-7 w-7 text-cyan-200" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{user?.full_name || user?.email || 'User'}</p>
                  <p className="truncate text-xs text-white/45">{user?.email}</p>
                  <span className="mt-1 inline-flex rounded-full border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">{user?.role || 'user'}</span>
                </div>
              </div>
            </div>

            <Button variant="outline" className="w-full justify-start rounded-2xl border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]" onClick={() => setCustomizeOpen(true)}>
              <SlidersHorizontal className="h-4 w-4 text-cyan-300" /> Dashboard Customisation
            </Button>

            <ThemeSelector />
            <AppearanceControls />

            <div className="rounded-[1.5rem] border border-red-500/20 bg-red-500/[0.04] p-4 space-y-3">
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-red-300">Account</p>
              <Button className="w-full rounded-full bg-red-600 font-bold text-white hover:bg-red-700" onClick={() => setConfirmLogout(true)}>
                <LogOut className="h-4 w-4" /> Sign Out
              </Button>
              {isAdminUser(user) && (
                <Button variant="outline" className="w-full rounded-full border-red-900/60 bg-red-950/40 font-bold text-red-400 hover:bg-red-950/70 hover:text-red-300" onClick={() => setResetStep(1)}>
                  <Trash2 className="h-4 w-4" /> Factory Data Reset
                </Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader><DialogTitle>Sign Out</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to sign out?</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmLogout(false)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 text-white hover:bg-red-700" onClick={() => logout(true, 'manual')}>Sign Out</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Step 1: First warning */}
      <Dialog open={resetStep === 1} onOpenChange={(v) => { if (!v) setResetStep(0); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" /> Factory Data Reset
            </DialogTitle>
            <DialogDescription className="text-muted-foreground pt-1">
              This will <strong className="text-red-400">permanently delete ALL transactions, ledger entries, bank movements, expenses, invoices, and financial records</strong>. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Are you absolutely sure you want to wipe all data and start fresh?</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setResetStep(0)}>Cancel</Button>
            <Button size="sm" className="bg-red-700 text-white hover:bg-red-800" onClick={() => { setResetStep(2); setResetInput(''); }}>
              Yes, continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Step 2: Type confirmation */}
      <Dialog open={resetStep === 2} onOpenChange={(v) => { if (!v) { setResetStep(0); setResetInput(''); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-5 w-5" /> Final Confirmation
            </DialogTitle>
            <DialogDescription className="text-muted-foreground pt-1">
              Type <strong className="text-white font-mono">RESET</strong> below to confirm you want to permanently erase all financial data.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder='Type RESET to confirm'
            value={resetInput}
            onChange={e => setResetInput(e.target.value)}
            className="mt-1 font-mono"
            autoComplete="off"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => { setResetStep(0); setResetInput(''); }}>Cancel</Button>
            <Button
              size="sm"
              className="bg-red-700 text-white hover:bg-red-800 disabled:opacity-40"
              disabled={resetInput !== 'RESET' || resetting}
              onClick={handleFactoryReset}
            >
              {resetting ? 'Resetting…' : 'Erase All Data'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <DashboardCustomizeDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        cardSize={cardSize}
        listSize={listSize}
        position={cardPosition}
        onCardSizeChange={updateDashboardSetting('card-size', setCardSize)}
        onListSizeChange={updateDashboardSetting('list-size', setListSize)}
        onPositionChange={updateDashboardSetting('card-position', setCardPosition)}
      />
    </>
  );
}