import React, { useEffect, useState } from 'react';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/AuthContext';

export default function OpeningBalanceEntryDialog({ open, onOpenChange, onSuccess }) {
  const { user } = useAuth();
  const [date, setDate] = useState(moment().format('YYYY-MM-DD'));
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setDate(moment().format('YYYY-MM-DD'));
      setAmount('');
      setError('');
    }
  }, [open]);

  const handleSubmit = async () => {
    const value = Number(amount || 0);
    if (value < 0) return;
    setSaving(true);
    setError('');
    const reasonKey = `__opening__${date}__bank`;
    const existing = await base44.entities.BalanceAdjustment.filter({ balance_type: 'bank' }, '-created_date', 500);
    const match = existing.find(item => item.reason?.startsWith(reasonKey));
    if (match) {
      setError('Opening bank balance is already added for this date.');
      setSaving(false);
      return;
    }
    const payload = {
      date: new Date().toISOString(),
      ref: `OPEN-${moment(date).format('YYYYMMDD')}-BANK`,
      balance_type: 'bank',
      direction: 'credit',
      amount: value,
      reason: reasonKey,
      adjusted_by: user?.full_name || 'Admin',
      adjusted_by_email: user?.email || '',
      balance_before: 0,
      balance_after: value,
    };

    await base44.entities.BalanceAdjustment.create(payload);

    setSaving(false);
    onSuccess?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Opening Bank Balance</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setError(''); }} />
          </div>
          <div className="space-y-1.5">
            <Label>Opening Bank Amount (AED)</Label>
            <Input type="number" min="0" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} className="font-mono" />
            {error && <p className="text-xs font-semibold text-red-400">{error}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving || amount === ''}>{saving ? 'Saving...' : 'Save Opening'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}