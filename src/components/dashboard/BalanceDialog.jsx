import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Minus, RefreshCw } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

export default function BalanceDialog({ open, onOpenChange, title, currentBalance, onUpdate }) {
  const { toast } = useToast();
  const [amount, setAmount] = useState('');

  const handleAction = (action) => {
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      toast({ title: 'Error', description: 'Enter a valid positive number', variant: 'destructive' });
      return;
    }
    let newBalance;
    if (action === 'set') newBalance = val;
    else if (action === 'add') newBalance = currentBalance + val;
    else if (action === 'deduct') {
      if (val > currentBalance) {
        toast({ title: 'Error', description: 'Insufficient funds', variant: 'destructive' });
        return;
      }
      newBalance = currentBalance - val;
    }
    onUpdate(newBalance);
    setAmount('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">Current Balance</p>
            <p className="text-3xl font-bold text-foreground mt-1">{currentBalance.toFixed(2)} <span className="text-base font-normal text-muted-foreground">AED</span></p>
          </div>
          <div className="space-y-2">
            <Label>Amount (AED)</Label>
            <Input 
              type="number" 
              placeholder="0.00" 
              value={amount} 
              onChange={e => setAmount(e.target.value)}
              className="text-lg font-mono"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button onClick={() => handleAction('set')} variant="outline" className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Set
            </Button>
            <Button onClick={() => handleAction('add')} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-3.5 h-3.5" /> Add
            </Button>
            <Button onClick={() => handleAction('deduct')} variant="destructive" className="gap-1.5">
              <Minus className="w-3.5 h-3.5" /> Deduct
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}