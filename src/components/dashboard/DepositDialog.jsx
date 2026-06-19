import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowDownToLine } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

export default function DepositDialog({ open, onOpenChange, cashBalance, bankBalance, onDeposit }) {
  const { toast } = useToast();
  const [amount, setAmount] = useState('');

  const handleDeposit = () => {
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      toast({ title: 'Error', description: 'Enter a valid amount', variant: 'destructive' });
      return;
    }
    if (val > cashBalance) {
      toast({ title: 'Error', description: 'Insufficient cash', variant: 'destructive' });
      return;
    }
    onDeposit(val);
    setAmount('');
    onOpenChange(false);
    toast({ title: 'Deposit complete', description: `${val.toFixed(2)} AED deposited to bank` });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Deposit Cash to Bank</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-amber-50 rounded-lg p-3 text-center border border-amber-200">
              <p className="text-xs text-amber-600 font-medium">Cash on Hand</p>
              <p className="text-lg font-bold text-amber-700">{cashBalance.toFixed(2)}</p>
            </div>
            <div className="bg-teal-50 rounded-lg p-3 text-center border border-teal-200">
              <p className="text-xs text-teal-600 font-medium">Bank Balance</p>
              <p className="text-lg font-bold text-teal-700">{bankBalance.toFixed(2)}</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Deposit Amount (AED)</Label>
            <Input type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} className="font-mono text-lg" />
          </div>
          <Button className="w-full" onClick={handleDeposit}>
            <ArrowDownToLine className="w-4 h-4 mr-2" /> Deposit to Bank
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}