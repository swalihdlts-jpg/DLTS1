import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Banknote, AlertTriangle, Clock } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import moment from 'moment';

export default function GovtFeePendingPanel({ transactions = [] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [payingTx, setPayingTx] = useState(null);
  const [confirming, setConfirming] = useState(false);

  // Filter transactions with govt_fee_status = Pending
  const pending = transactions.filter(
    tx => tx.deducted > 0 && tx.govt_fee_status === 'Pending'
  ).sort((a, b) => new Date(a.date) - new Date(b.date));

  const totalPendingFees = pending.reduce((s, tx) => s + (tx.deducted || 0), 0);

  const handlePay = async () => {
    if (!payingTx) return;
    setConfirming(true);
    try {
      const res = await base44.functions.invoke('payGovtFee', { transaction_id: payingTx.id });
      if (res.data?.success) {
        toast({
          title: 'Govt fee paid',
          description: `Bank deduction of ${(payingTx.deducted || 0).toFixed(2)} AED recorded for ${payingTx.auto_ref}.`,
          duration: 4000,
        });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      }
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
    setConfirming(false);
    setPayingTx(null);
  };

  if (pending.length === 0) return null;

  return (
    <div className="rounded-2xl border border-orange-500/25 bg-orange-500/[0.04] glass-card">
      <div className="flex items-center justify-between px-4 py-3 border-b border-orange-500/15">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-orange-400" />
          <h2 className="text-base font-semibold text-orange-300">Govt Fees Pending</h2>
          <span className="bg-orange-500/20 text-orange-300 border border-orange-500/30 text-xs font-bold px-2 py-0.5 rounded-full shadow-[0_0_8px_rgba(249,115,22,0.2)] animate-pulse">
            {pending.length}
          </span>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold font-mono text-orange-300">{totalPendingFees.toFixed(2)} AED</div>
          <div className="text-[10px] text-orange-400/60">total unpaid</div>
        </div>
      </div>

      <div className="divide-y divide-orange-500/10">
        {pending.slice(0, 8).map(tx => {
          const daysPending = moment().diff(moment(tx.date), 'days');
          return (
            <div key={tx.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-orange-500/[0.04] transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-primary font-bold">{tx.auto_ref || '—'}</span>
                  <span className="text-xs font-medium text-white/80 truncate">{tx.customer_name}</span>
                  {daysPending > 2 && (
                    <span className="flex items-center gap-1 text-[9px] text-red-400 font-bold">
                      <Clock className="w-2.5 h-2.5" />{daysPending}d
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {moment(tx.date).format('DD MMM YYYY')} · {tx.service_display || tx.service_type || '—'}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold font-mono text-orange-300">{(tx.deducted || 0).toFixed(2)} AED</div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 h-7 px-2.5 text-xs border-orange-500/40 text-orange-400 hover:bg-orange-500/15 hover:text-orange-300 hover:border-orange-400/60"
                onClick={() => setPayingTx(tx)}
              >
                <Banknote className="w-3 h-3 mr-1" /> Pay
              </Button>
            </div>
          );
        })}
        {pending.length > 8 && (
          <div className="px-4 py-2 text-center text-xs text-orange-400/60">
            +{pending.length - 8} more transactions with pending fees
          </div>
        )}
      </div>

      <AlertDialog open={!!payingTx} onOpenChange={(o) => { if (!o) setPayingTx(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-orange-400" /> Pay Govt Fee
            </AlertDialogTitle>
            <AlertDialogDescription>
              Pay <strong>{(payingTx?.deducted || 0).toFixed(2)} AED</strong> government fee for{' '}
              <strong>{payingTx?.customer_name}</strong> ({payingTx?.auto_ref})?
              <span className="block mt-2 text-orange-400/80 text-xs">
                This will create a bank deduction of {(payingTx?.deducted || 0).toFixed(2)} AED and mark the fee as paid.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePay}
              disabled={confirming}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {confirming ? 'Processing…' : 'Confirm Payment'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}