import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, ArrowUpCircle, ArrowDownCircle, ArrowLeftRight, Trash2, Landmark, Settings } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';

const typeConfig = {
  deposit: { label: 'Cash → Bank', icon: ArrowDownCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', badge: 'bg-emerald-100 text-emerald-700' },
  transfer: { label: 'Bank Transfer Out', icon: ArrowUpCircle, color: 'text-red-500', bg: 'bg-red-50', badge: 'bg-red-100 text-red-700' },
  receiving: { label: 'Incoming Transfer', icon: ArrowLeftRight, color: 'text-blue-600', bg: 'bg-blue-50', badge: 'bg-blue-100 text-blue-700' },
};

const emptyForm = { date: moment().format('YYYY-MM-DDTHH:mm'), type: 'deposit', amount: '', description: '' };

export default function BankStatements() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filterDate, setFilterDate] = useState(moment().format('YYYY-MM'));
  const [overwriteBalance, setOverwriteBalance] = useState('');

  const { data: movements = [], isLoading } = useQuery({
    queryKey: ['bank-movements'],
    queryFn: () => base44.entities.BankMovement.list('-date', 500),
  });

  const { data: balances = [], refetch: refetchBalances } = useQuery({
    queryKey: ['balances'],
    queryFn: () => base44.entities.BalanceRecord.list(),
  });

  const bankBalance = balances.find(b => b.type === 'bank')?.balance || 0;
  const bankRecord = balances.find(b => b.type === 'bank');
  const cashRecord = balances.find(b => b.type === 'cash');
  const cashBalance = balances.find(b => b.type === 'cash')?.balance || 0;

  // ── Validate before adjusting balance ────────────────────
  const adjustBalance = async (type, delta) => {
    try {
      const freshBalances = await base44.entities.BalanceRecord.list();
      const record = freshBalances.find(b => b.type === type);
      const current = record?.balance || 0;
      const newBalance = current + delta;

      // Prevent negative balances (except for temporary calculations)
      if (newBalance < 0 && type === 'cash') {
        throw new Error('Cash balance cannot go negative');
      }

      if (record) {
        await base44.entities.BalanceRecord.update(record.id, {
          balance: newBalance,
          last_updated: new Date().toISOString(),
        });
      } else {
        await base44.entities.BalanceRecord.create({
          type,
          balance: newBalance,
          last_updated: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('Balance adjustment error:', error);
      throw error;
    }
  };

  // ── Set starting bank balance (override) ────────────────────
  const setStartingBalance = useMutation({
    mutationFn: async (amount) => {
      const numAmount = parseFloat(amount);
      if (isNaN(numAmount) || numAmount < 0) {
        throw new Error('Invalid amount');
      }

      const freshBalances = await base44.entities.BalanceRecord.list();
      const record = freshBalances.find(b => b.type === 'bank');

      if (record) {
        await base44.entities.BalanceRecord.update(record.id, {
          balance: numAmount,
          last_updated: new Date().toISOString(),
          is_starting_balance: true, // Flag for audit purposes
        });
      } else {
        await base44.entities.BalanceRecord.create({
          type: 'bank',
          balance: numAmount,
          last_updated: new Date().toISOString(),
          is_starting_balance: true,
        });
      }
    },
    onSuccess: () => {
      // ✅ FIX: Invalidate ALL related queries to update everywhere
      refetchBalances();
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
      queryClient.invalidateQueries({ queryKey: ['accounting-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      
      setSettingsOpen(false);
      setOverwriteBalance('');
      toast({
        title: 'Starting balance updated',
        description: `Bank balance set to ${overwriteBalance} AED`,
        duration: 3000,
      });
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update balance',
        variant: 'destructive',
      });
    },
  });

  // ── Create bank movement ────────────────────
  const createMovement = useMutation({
    mutationFn: async (data) => {
      const amount = parseFloat(data.amount);

      if (isNaN(amount) || amount <= 0) {
        throw new Error('Invalid amount');
      }

      // Validate movement type
      if (!typeConfig[data.type]) {
        throw new Error('Invalid movement type');
      }

      // Create movement record
      const mv = await base44.entities.BankMovement.create({
        ...data,
        amount,
        date: new Date(data.date).toISOString(), // Ensure ISO format
      });

      // Adjust balances based on type
      try {
        if (data.type === 'deposit') {
          // Cash decreases, Bank increases
          await adjustBalance('cash', -amount);
          await adjustBalance('bank', +amount);
        } else if (data.type === 'transfer') {
          // Bank decreases (money going out)
          await adjustBalance('bank', -amount);
        } else if (data.type === 'receiving') {
          // Bank increases (money coming in)
          await adjustBalance('bank', +amount);
        }
      } catch (balanceError) {
        // If balance adjustment fails, delete the movement
        await base44.entities.BankMovement.delete(mv.id);
        throw balanceError;
      }

      return mv;
    },
    onSuccess: () => {
      // ✅ FIX: Invalidate ALL related queries
      queryClient.invalidateQueries({ queryKey: ['bank-movements'] });
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
      queryClient.invalidateQueries({ queryKey: ['accounting-ledger'] });
      
      setDialogOpen(false);
      setForm(emptyForm);
      toast({
        title: 'Movement recorded',
        duration: 3000,
      });
    },
    onError: (error) => {
      toast({
        title: 'Error recording movement',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  // ── Delete movement and reverse balance adjustments ────────
  const deleteMovement = useMutation({
    mutationFn: async (movementId) => {
      const movement = movements.find(m => m.id === movementId);
      if (!movement) throw new Error('Movement not found');

      const amount = movement.amount || 0;

      // Delete movement first
      await base44.entities.BankMovement.delete(movementId);

      // Reverse balance adjustments
      try {
        if (movement.type === 'deposit') {
          await adjustBalance('cash', +amount); // Cash back
          await adjustBalance('bank', -amount); // Bank back
        } else if (movement.type === 'transfer') {
          await adjustBalance('bank', +amount); // Bank back
        } else if (movement.type === 'receiving') {
          await adjustBalance('bank', -amount); // Bank back
        }
      } catch (balanceError) {
        console.error('Failed to reverse balance:', balanceError);
        throw new Error('Movement deleted but balance reversal failed');
      }
    },
    onSuccess: () => {
      // ✅ FIX: Invalidate ALL related queries
      queryClient.invalidateQueries({ queryKey: ['bank-movements'] });
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });
      queryClient.invalidateQueries({ queryKey: ['accounting-ledger'] });
      
      toast({
        title: 'Movement deleted',
        duration: 3000,
      });
    },
    onError: (error) => {
      toast({
        title: 'Error deleting movement',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    },
  });

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  // Filter by month
  const filtered = movements.filter(m => moment(m.date).format('YYYY-MM') === filterDate);

  // Month summary
  const monthIn = filtered.filter(m => m.type !== 'transfer').reduce((s, m) => s + (m.amount || 0), 0);
  const monthOut = filtered.filter(m => m.type === 'transfer').reduce((s, m) => s + (m.amount || 0), 0);

  return (
    <div className="p-4 lg:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Bank Statements</h1>
          <p className="text-sm text-muted-foreground">Record and track bank movements</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSettingsOpen(true)}
            className="gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setForm(emptyForm);
              setDialogOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Movement
          </Button>
        </div>
      </div>

      {/* Balance + Month Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border bg-teal-50 border-teal-200 p-4 text-center">
          <Landmark className="w-5 h-5 text-teal-600 mx-auto mb-1" />
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Bank Balance</p>
          <p className="text-xl font-bold font-mono text-teal-700">{bankBalance.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
        <div className="rounded-xl border bg-amber-50 border-amber-200 p-4 text-center">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Cash on Hand</p>
          <p className="text-xl font-bold font-mono text-amber-700">{cashBalance.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
        <div className="rounded-xl border bg-emerald-50 border-emerald-200 p-4 text-center">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Month In</p>
          <p className="text-xl font-bold font-mono text-emerald-600">{monthIn.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
        <div className="rounded-xl border bg-red-50 border-red-200 p-4 text-center">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Month Out</p>
          <p className="text-xl font-bold font-mono text-red-500">{monthOut.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
      </div>

      {/* Month Filter */}
      <div className="flex items-center gap-3">
        <Label className="text-xs font-semibold shrink-0">Filter by Month:</Label>
        <Input
          type="month"
          value={filterDate}
          onChange={e => setFilterDate(e.target.value)}
          className="w-44"
        />
      </div>

      {/* Movements List */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {moment(filterDate, 'YYYY-MM').format('MMMM YYYY')} — {filtered.length} movements
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">No movements for this month</p>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map(m => {
                const cfg = typeConfig[m.type] || typeConfig.deposit;
                return (
                  <div key={m.id} className="flex items-center justify-between p-4 hover:bg-muted/30">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${cfg.bg}`}>
                        <cfg.icon className={`w-4 h-4 ${cfg.color}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${cfg.badge}`}>
                            {cfg.label}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            {moment(m.date).format('DD MMM YYYY HH:mm')}
                          </span>
                        </div>
                        {m.description && (
                          <p className="text-sm text-muted-foreground mt-0.5">{m.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-base font-bold font-mono ${
                          m.type === 'transfer' ? 'text-red-500' : 'text-emerald-600'
                        }`}
                      >
                        {m.type === 'transfer' ? '-' : '+'}{(m.amount || 0).toFixed(2)} AED
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive h-7 w-7"
                        onClick={() => deleteMovement.mutate(m.id)}
                        disabled={deleteMovement.isPending}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Movement Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Bank Movement</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Type</Label>
              <Select value={form.type} onValueChange={v => set('type', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit">💵 Cash → Bank (Deposit)</SelectItem>
                  <SelectItem value="transfer">🏦 Bank Transfer Out</SelectItem>
                  <SelectItem value="receiving">📥 Incoming Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date & Time</Label>
              <Input
                type="datetime-local"
                value={form.date}
                onChange={e => set('date', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount (AED)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={e => set('amount', e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description / Reference</Label>
              <Input
                placeholder="e.g. ENBD ref #12345"
                value={form.description}
                onChange={e => set('description', e.target.value)}
              />
            </div>
            <Button
              onClick={() => {
                if (!form.amount || parseFloat(form.amount) <= 0) {
                  toast({
                    title: 'Invalid amount',
                    description: 'Please enter a valid amount greater than 0',
                    variant: 'destructive',
                  });
                  return;
                }
                createMovement.mutate(form);
              }}
              disabled={createMovement.isPending}
            >
              {createMovement.isPending ? 'Saving...' : 'Save Movement'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog - Set Starting Bank Balance */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-4 h-4" /> Bank Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-3">
                Update the starting bank balance. This will override the current balance.
              </p>
              <div className="space-y-1">
                <Label className="text-xs">Current Bank Balance: <span className="font-bold text-teal-600">{bankBalance.toFixed(2)} AED</span></Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Enter new starting balance"
                  value={overwriteBalance}
                  onChange={e => setOverwriteBalance(e.target.value)}
                  className="font-mono text-base"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setSettingsOpen(false)}
                disabled={setStartingBalance.isPending}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  if (!overwriteBalance || parseFloat(overwriteBalance) < 0) {
                    toast({
                      title: 'Invalid amount',
                      description: 'Please enter a valid amount',
                      variant: 'destructive',
                    });
                    return;
                  }
                  setStartingBalance.mutate(overwriteBalance);
                }}
                disabled={setStartingBalance.isPending}
              >
                {setStartingBalance.isPending ? 'Updating...' : 'Update Balance'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
