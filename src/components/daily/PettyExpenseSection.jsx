import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Plus, Trash2, Receipt, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';

const CATEGORIES = ['Office Supplies', 'Food & Drinks', 'Transport', 'Utilities', 'Maintenance', 'Miscellaneous'];

const CATEGORY_COLORS = {
  'Office Supplies': 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  'Food & Drinks':   'text-orange-400 bg-orange-500/10 border-orange-500/20',
  'Transport':       'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  'Utilities':       'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  'Maintenance':     'text-purple-400 bg-purple-500/10 border-purple-500/20',
  'Miscellaneous':   'text-slate-400 bg-slate-500/10 border-slate-500/20',
};

const emptyForm = {
  description: '',
  amount: '',
  category: 'Miscellaneous',
  payment_mode: 'Cash',
};

export default function PettyExpenseSection({ selectedDate }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [collapsed, setCollapsed] = useState(true);

  // Staff selector for admin
  const [staffList, setStaffList] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null); // { full_name, email }

  useEffect(() => {
    setSelectedStaff({ full_name: user?.full_name || '', email: user?.email || '' });
    if (isAdmin) {
      base44.entities.User.list().then(users => setStaffList(users.filter(u => u.full_name)));
    }
  }, [user]);

  const { data: expenses = [] } = useQuery({
    queryKey: ['petty-expenses', selectedDate],
    queryFn: () => base44.entities.PettyExpense.list('-date', 500),
  });

  // Filter to selected date
  const dayExpenses = expenses.filter(e => {
    const d = moment(e.date).format('YYYY-MM-DD');
    return d === selectedDate;
  });

  const totalCashExpenses = dayExpenses.filter(e => e.payment_mode === 'Cash').reduce((s, e) => s + (e.amount || 0), 0);
  const totalBankExpenses = dayExpenses.filter(e => e.payment_mode === 'Bank').reduce((s, e) => s + (e.amount || 0), 0);
  const totalExpenses = totalCashExpenses + totalBankExpenses;

  const addMutation = useMutation({
    mutationFn: async (data) => {
      const staffName = selectedStaff?.full_name || user?.full_name || '';
      const staffEmail = selectedStaff?.email || user?.email || '';
      return base44.entities.PettyExpense.create({
        ...data,
        amount: parseFloat(data.amount) || 0,
        date: moment(selectedDate).toISOString(),
        recorded_by: staffName,
        recorded_by_email: staffEmail,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty-expenses'] });
      setOpen(false);
      setForm(emptyForm);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PettyExpense.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['petty-expenses'] });
      setDeleteTarget(null);
    },
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="service-card-pro group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.065] backdrop-blur-xl hover:border-rose-200/35 hover:shadow-rose-400/20">
      <div className="absolute inset-0 bg-gradient-to-br from-rose-300/28 via-pink-500/14 to-slate-950/30 opacity-100" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-50" />
      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-5 py-4 border-b border-rose-500/15">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white shadow-[0_0_24px_rgba(244,63,94,0.22)]">
            <Receipt className="w-4 h-4 text-rose-300" />
          </div>
          <div>
            <span className="text-base font-black text-white">Petty Expenses</span>
            {dayExpenses.length > 0 && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
                {dayExpenses.length} entries · {totalExpenses.toFixed(2)} AED
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {totalExpenses > 0 && (
            <div className="hidden sm:flex items-center gap-3 text-xs font-mono">
              {totalCashExpenses > 0 && <span className="text-amber-400">💵 {totalCashExpenses.toFixed(2)}</span>}
              {totalBankExpenses > 0 && <span className="text-blue-400">🏦 {totalBankExpenses.toFixed(2)}</span>}
            </div>
          )}
          <Button
            size="sm"
            onClick={() => setOpen(true)}
            className="h-8 rounded-full px-4 text-xs gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold"
          >
            <Plus className="w-3 h-3" /> Add
          </Button>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-rose-200 hover:bg-white/10"
          >
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !collapsed && 'rotate-180')} />
          </button>
        </div>
      </div>

      {/* Expense List */}
      {!collapsed && (dayExpenses.length === 0 ? (
        <div className="py-8 text-center">
          <Receipt className="w-7 h-7 text-white/10 mx-auto mb-2" />
          <p className="text-xs text-white/25">No petty expenses recorded for this day</p>
        </div>
      ) : (
        <div className="divide-y divide-border/20">
          {dayExpenses.map(expense => (
            <div key={expense.id} className="flex items-center justify-between px-4 py-3 hover:bg-white/[0.02]">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-white">{expense.description}</span>
                    <Badge variant="outline" className={cn('text-[10px]', CATEGORY_COLORS[expense.category] || CATEGORY_COLORS['Miscellaneous'])}>
                      {expense.category}
                    </Badge>
                    <Badge variant="outline" className={cn('text-[10px]', expense.payment_mode === 'Cash' ? 'text-amber-400 border-amber-500/20 bg-amber-500/10' : 'text-blue-400 border-blue-500/20 bg-blue-500/10')}>
                      {expense.payment_mode === 'Cash' ? '💵 Cash' : '🏦 Bank'}
                    </Badge>
                  </div>
                  <div className="text-[10px] text-white/35">
                    {moment(expense.date).format('HH:mm')} · by {expense.recorded_by || '—'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono font-bold text-rose-400 text-sm">{(expense.amount || 0).toFixed(2)} AED</span>
                {isAdmin && (
                  <button
                    onClick={() => setDeleteTarget(expense)}
                    className="w-6 h-6 flex items-center justify-center rounded text-white/20 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}

      {/* Add Expense Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm bg-[#080F1E] border border-[#1E2D42]">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-rose-400" /> Add Petty Expense
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            {/* Staff field */}
            <div>
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Staff</label>
              {isAdmin ? (
                <Select
                  value={selectedStaff?.full_name || ''}
                  onValueChange={v => {
                    const found = staffList.find(u => u.full_name === v);
                    setSelectedStaff(found ? { full_name: found.full_name, email: found.email } : { full_name: v, email: '' });
                  }}
                >
                  <SelectTrigger className="bg-[#0A1628] border-[#2D3748] text-white h-10">
                    <SelectValue placeholder="Select staff..." />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                    {staffList.map(u => (
                      <SelectItem key={u.id} value={u.full_name} className="text-white">{u.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={user?.full_name || ''} readOnly className="bg-[#0A1628] border-[#2D3748] text-white/60 cursor-default h-10" />
              )}
            </div>
            <div>
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Description *</label>
              <Input
                placeholder="What was purchased?"
                value={form.description}
                onChange={e => set('description', e.target.value)}
                className="bg-[#0A1628] border-[#2D3748] text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Amount (AED) *</label>
                <Input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={e => set('amount', e.target.value)}
                  className="bg-[#0A1628] border-[#2D3748] text-white font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Paid Via</label>
                <Select value={form.payment_mode} onValueChange={v => set('payment_mode', v)}>
                  <SelectTrigger className="bg-[#0A1628] border-[#2D3748] text-white h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                    <SelectItem value="Cash" className="text-white">💵 Cash</SelectItem>
                    <SelectItem value="Bank" className="text-white">🏦 Bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Category</label>
              <Select value={form.category} onValueChange={v => set('category', v)}>
                <SelectTrigger className="bg-[#0A1628] border-[#2D3748] text-white h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                  {CATEGORIES.map(c => (
                    <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" onClick={() => { setOpen(false); setForm(emptyForm); }} className="flex-1 text-white/60">
                Cancel
              </Button>
              <Button
                onClick={() => addMutation.mutate(form)}
                disabled={!form.description || !form.amount || addMutation.isPending}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white"
              >
                {addMutation.isPending ? 'Saving...' : 'Add Expense'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={v => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Expense?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove "{deleteTarget?.description}" — AED {(deleteTarget?.amount || 0).toFixed(2)}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate(deleteTarget.id)} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}