import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, RefreshCw, Calendar } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';

export default function Recurring() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    customer_name: '', emirates_id: '', mobile: '', service_type: '',
    amount: 0, deducted: 0, period: 'Monthly', payment_mode: 'Cash',
    next_date: moment().format('YYYY-MM-DD'), is_active: true,
  });

  const { data: services = [] } = useQuery({
    queryKey: ['recurring-services'],
    queryFn: () => base44.entities.RecurringService.list('-created_date', 100),
  });

  const createSvc = useMutation({
    mutationFn: (data) => base44.entities.RecurringService.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['recurring-services'] }); setDialogOpen(false); toast({ title: 'Recurring service added' }); },
  });

  const deleteSvc = useMutation({
    mutationFn: (id) => base44.entities.RecurringService.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['recurring-services'] }); toast({ title: 'Removed' }); },
  });

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const dueSoon = services.filter(s => s.is_active && moment(s.next_date).isSameOrBefore(moment().add(3, 'days')));

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Recurring Services</h1>
          <p className="text-sm text-muted-foreground">{services.length} active subscriptions</p>
        </div>
        <Button size="sm" onClick={() => setDialogOpen(true)} className="gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Add Recurring
        </Button>
      </div>

      {dueSoon.length > 0 && (
        <Card className="p-4 border-amber-200 bg-amber-50">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-700">Due Soon ({dueSoon.length})</span>
          </div>
          <div className="space-y-1">
            {dueSoon.map(s => (
              <div key={s.id} className="text-sm text-amber-800">{s.customer_name} — {s.service_type} — {s.amount} AED — Due: {moment(s.next_date).format('DD MMM')}</div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-3">
        {services.map(svc => (
          <Card key={svc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{svc.customer_name}</span>
                <Badge variant="secondary" className="text-[10px]">{svc.period}</Badge>
                <Badge variant={svc.is_active ? 'default' : 'outline'} className="text-[10px]">{svc.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{svc.service_type} · {svc.emirates_id}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>Amount: <strong className="text-foreground">{svc.amount} AED</strong></span>
                <span>Mode: {svc.payment_mode}</span>
                <span>Next: <strong>{moment(svc.next_date).format('DD MMM YYYY')}</strong></span>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteSvc.mutate(svc.id)}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </Card>
        ))}
        {services.length === 0 && (
          <div className="flex flex-col items-center py-16 text-muted-foreground">
            <RefreshCw className="w-12 h-12 mb-3 opacity-30" />
            <p>No recurring services configured</p>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Add Recurring Service</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs">Customer Name</Label><Input value={form.customer_name} onChange={e => set('customer_name', e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Emirates ID</Label><Input value={form.emirates_id} onChange={e => set('emirates_id', e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs">Mobile</Label><Input value={form.mobile} onChange={e => set('mobile', e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Service Type</Label><Input value={form.service_type} onChange={e => set('service_type', e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label className="text-xs">Amount</Label><Input type="number" value={form.amount} onChange={e => set('amount', parseFloat(e.target.value) || 0)} /></div>
              <div className="space-y-1"><Label className="text-xs">Period</Label>
                <Select value={form.period} onValueChange={v => set('period', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{['Weekly', 'Monthly', 'Quarterly', 'Yearly'].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label className="text-xs">Next Date</Label><Input type="date" value={form.next_date} onChange={e => set('next_date', e.target.value)} /></div>
            </div>
            <Button onClick={() => createSvc.mutate(form)}>Save Recurring Service</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}