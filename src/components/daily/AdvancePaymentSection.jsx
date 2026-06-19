import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, ChevronDown, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';
import { toast } from 'sonner';
import { useAuth } from '@/lib/AuthContext';

export default function AdvancePaymentSection({ selectedDate }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ customer_name: '', mobile: '', amount: '', payment_mode: 'Cash', notes: '' });

  // Staff selector for admin
  const [staffList, setStaffList] = useState([]);
  const [selectedStaffName, setSelectedStaffName] = useState('');

  useEffect(() => {
    setSelectedStaffName(user?.full_name || '');
    if (isAdmin) {
      base44.entities.User.list().then(users => setStaffList(users.filter(u => u.full_name)));
    }
  }, [user]);

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  // Advances for selected date
  const dayAdvances = transactions.filter(t => {
    const d = t.date || t.created_date;
    return moment(d).format('YYYY-MM-DD') === selectedDate && t.status === 'Advance' && !t.is_muted;
  });

  const totalAdvance = dayAdvances.reduce((s, t) => s + (Number(t.advance_amount || t.received || 0)), 0);

  const addMutation = useMutation({
    mutationFn: async (data) => {
      const stamp = moment().format('YYYYMMDD-HHmmss');
      const amount = parseFloat(data.amount) || 0;
      const staffName = isAdmin ? (selectedStaffName || user?.full_name || 'Admin') : (user?.full_name || 'Staff');
      return await base44.entities.Transaction.create({
        date: moment(selectedDate).toISOString(),
        auto_ref: `ADV-${stamp}`,
        customer_name: data.customer_name.toUpperCase(),
        mobile: data.mobile || 'N/A',
        main_category: 'Advance',
        sub_category: 'Advance Payment',
        service_type: 'Advance',
        service_display: 'Advance Payment',
        staff: staffName,
        service_amount: amount,
        received: amount,
        advance_amount: amount,
        advance_remaining_amount: amount,
        cash_amount: data.payment_mode === 'Cash' ? amount : 0,
        bank_amount: data.payment_mode === 'Bank' ? amount : 0,
        payment_mode: data.payment_mode,
        status: 'Advance',
        tx_status: 'Done',
        profit: 0,
        notes: data.notes || '',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Advance recorded');
      setOpen(false);
      setForm({ customer_name: '', mobile: '', amount: '', payment_mode: 'Cash', notes: '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => await base44.entities.Transaction.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Advance deleted');
      setDeleteTarget(null);
    },
  });

  return (
    <div className="service-card-pro group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.065] backdrop-blur-xl hover:border-orange-200/35 hover:shadow-orange-400/20">
      <div className="absolute inset-0 bg-gradient-to-br from-orange-300/28 via-amber-500/14 to-slate-950/30 opacity-100" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-50" />
      {/* Header */}
      <div
        className="relative z-10 flex items-center justify-between px-5 py-4 cursor-pointer border-b border-orange-500/15"
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white shadow-[0_0_24px_rgba(251,146,60,0.22)]">
            <Wallet className="w-4 h-4 text-orange-300" />
          </div>
          <div>
            <p className="text-base font-black text-white">Advance Payments</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mt-0.5">
              {dayAdvances.length} advance{dayAdvances.length !== 1 ? 's' : ''} · {totalAdvance.toFixed(2)} AED
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            onClick={e => { e.stopPropagation(); setOpen(true); }}
            className="h-8 rounded-full px-4 gap-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </Button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/20 text-orange-200">
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', !collapsed && 'rotate-180')} />
          </div>
        </div>
      </div>

      {/* List */}
      {!collapsed && (
        <div className="relative z-10 border-t border-border/50 px-4 py-3 space-y-2">
          {dayAdvances.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">No advances for {moment(selectedDate).format('DD MMM YYYY')}</p>
          ) : dayAdvances.map(adv => (
            <div key={adv.id} className="flex items-center justify-between bg-orange-500/[0.05] border border-orange-500/20 rounded-xl px-3 py-2.5">
              <div>
                <p className="text-sm font-semibold text-orange-300">{adv.customer_name}</p>
                <p className="text-[10px] text-muted-foreground">{adv.payment_mode} · {adv.mobile}{adv.staff ? ` · ${adv.staff}` : ''}</p>
                {adv.notes && <p className="text-[10px] text-amber-400">{adv.notes}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-orange-400 text-sm">{Number(adv.advance_amount || adv.received || 0).toFixed(2)} AED</span>
                {isAdmin && (
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-red-400 hover:bg-red-500/10" onClick={() => setDeleteTarget(adv)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
          {dayAdvances.length > 0 && (
            <div className="flex justify-between px-3 pt-1 border-t border-border/30">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Total Advances</span>
              <span className="font-mono font-bold text-orange-400 text-sm">{totalAdvance.toFixed(2)} AED</span>
            </div>
          )}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-orange-400" /> Add Advance Payment
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {/* Staff field */}
            <div className="space-y-1.5">
              <Label>Staff</Label>
              {isAdmin ? (
                <Select value={selectedStaffName} onValueChange={setSelectedStaffName}>
                  <SelectTrigger><SelectValue placeholder="Select staff..." /></SelectTrigger>
                  <SelectContent>
                    {staffList.map(u => <SelectItem key={u.id} value={u.full_name}>{u.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={user?.full_name || ''} readOnly className="text-muted-foreground cursor-default" />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Customer Name <span className="text-red-400">*</span></Label>
              <Input placeholder="Full name" value={form.customer_name}
                onChange={e => setForm(f => ({ ...f, customer_name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Mobile</Label>
              <Input placeholder="05XXXXXXXX" value={form.mobile}
                onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount (AED) <span className="text-red-400">*</span></Label>
                <Input type="number" placeholder="0.00" className="font-mono" value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <Select value={form.payment_mode} onValueChange={v => setForm(f => ({ ...f, payment_mode: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Bank">Bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input placeholder="Reference / notes" value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={() => addMutation.mutate(form)}
              disabled={!form.customer_name.trim() || !form.amount || addMutation.isPending}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              {addMutation.isPending ? 'Saving...' : 'Save Advance'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={v => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Advance?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete advance for <strong>{deleteTarget?.customer_name}</strong> — {Number(deleteTarget?.advance_amount || deleteTarget?.received || 0).toFixed(2)} AED?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate(deleteTarget.id)} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}