import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Banknote, Landmark, Plus, Minus, AlertCircle, Loader2, History } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';

/**
 * BalanceAdjustDialog - Create manual balance adjustments
 * ========================================================
 * Writes to the BalanceAdjustment entity with full audit trail.
 * All fields are now required and validated per the updated schema.
 * The accounting engine applies adjustments on top of transaction-derived totals.
 */
export default function BalanceAdjustDialog({ open, onOpenChange, type, currentBalance, onSuccess }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState('credit');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const isCash = type === 'cash';
  const colorClass  = isCash ? 'text-amber-400'  : 'text-teal-400';
  const borderClass = isCash ? 'border-amber-400/30' : 'border-teal-400/30';
  const bgClass     = isCash ? 'bg-amber-500/10'  : 'bg-teal-500/10';

  /**
   * Validates and submits the balance adjustment
   * - Validates amount is positive
   * - Validates reason is not empty (REQUIRED per schema)
   * - Validates sufficient balance for debit operations
   * - Generates ref in format ADJ-YYYYMMDD-NNNN
   * - Captures balance snapshots before/after
   * - Writes to BalanceAdjustment and BalanceAuditLog entities
   */
  const handleSubmit = async () => {
    const val = parseFloat(amount);

    // Validation: amount must be positive
    if (isNaN(val) || val <= 0) {
      toast({
        title: 'Invalid amount',
        description: 'Enter a positive number',
        variant: 'destructive',
      });
      return;
    }

    // Validation: reason is REQUIRED (per updated schema)
    if (!reason || reason.trim().length === 0) {
      toast({
        title: 'Reason required',
        description: 'Please provide a reason for this adjustment (required for audit trail)',
        variant: 'destructive',
      });
      return;
    }

    // Validation: sufficient balance for debit
    if (direction === 'debit' && val > currentBalance) {
      toast({
        title: 'Insufficient balance',
        description: `Cannot deduct more than current balance (${currentBalance.toFixed(2)} AED)`,
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    try {
      // Generate auto-ref in format ADJ-YYYYMMDD-NNNN
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}${month}${day}`;
      const randomPart = String(Math.floor(1000 + Math.random() * 9000));
      const ref = `ADJ-${dateStr}-${randomPart}`;

      // Calculate balance snapshots
      const balanceBefore = currentBalance;
      const balanceAfter = direction === 'credit'
        ? currentBalance + val
        : currentBalance - val;

      // Admin info from auth context
      const adminName = user?.full_name || 'Admin';
      const adminEmail = user?.email || '';

      // Create BalanceAdjustment record with ALL required fields
      await base44.entities.BalanceAdjustment.create({
        date: new Date().toISOString(),
        ref,
        balance_type: type,
        direction,
        amount: val,
        reason: reason.trim(), // Use user-provided reason (required)
        adjusted_by: adminName,
        adjusted_by_email: adminEmail,
        balance_before: balanceBefore,
        balance_after: balanceAfter,
      });

      // Write audit log for compliance tracking
      await base44.entities.BalanceAuditLog.create({
        timestamp: new Date().toISOString(),
        event_type: 'balance_adjusted',
        transaction_ref: ref,
        staff: adminName,
        cash_delta: isCash ? (direction === 'credit' ? val : -val) : 0,
        bank_delta: !isCash ? (direction === 'credit' ? val : -val) : 0,
        description: `${isCash ? 'Cash' : 'Bank'} balance ${direction}: ${val.toFixed(2)} AED — ${reason.trim()}`,
      });

      // Reset form and notify success
      setLoading(false);
      setAmount('');
      setReason('');
      toast({
        title: `Balance ${direction === 'credit' ? 'credited' : 'debited'} successfully`,
        description: `${val.toFixed(2)} AED ${direction === 'credit' ? 'added to' : 'deducted from'} ${isCash ? 'cash' : 'bank'} (Ref: ${ref})`,
        duration: 4000,
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      setLoading(false);
      console.error('Error submitting balance adjustment:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to save balance adjustment',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-[#0A1628] border border-[#1E2D42]">
        <DialogHeader>
          <DialogTitle className={cn("flex items-center gap-2 text-base font-bold", colorClass)}>
            {isCash ? <Banknote className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
            Adjust {isCash ? 'Cash on Hand' : 'Bank Balance'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Current balance display */}
          <div className={cn("rounded-xl border p-4 text-center", bgClass, borderClass)}>
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1">Current Balance</p>
            <p className={cn("text-3xl font-extrabold font-mono", colorClass)}>
              {currentBalance.toFixed(2)} <span className="text-base font-normal text-white/40">AED</span>
            </p>
          </div>

          {/* Direction selector: Credit (add) or Debit (subtract) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setDirection('credit')}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-semibold transition-all",
                direction === 'credit'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-transparent border-white/10 text-white/40 hover:border-white/20'
              )}
            >
              <Plus className="w-4 h-4" /> Add / Credit
            </button>
            <button
              onClick={() => setDirection('debit')}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-semibold transition-all",
                direction === 'debit'
                  ? 'bg-red-500/20 border-red-400/50 text-red-300'
                  : 'bg-transparent border-white/10 text-white/40 hover:border-white/20'
              )}
            >
              <Minus className="w-4 h-4" /> Deduct / Debit
            </button>
          </div>

          {/* Amount input (must be positive) */}
          <div className="space-y-1.5">
            <Label className="text-xs text-white/50 font-semibold uppercase tracking-wider">Amount (AED)</Label>
            <Input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className="text-xl font-mono h-12 bg-[#111C2D] border-[#2D3748] text-white text-center"
              disabled={loading}
            />
            {amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 && (
              <p className="text-xs text-center text-white/30 font-mono">
                New balance: <span className={cn("font-bold", direction === 'credit' ? 'text-emerald-400' : 'text-red-400')}>
                  {(direction === 'credit' ? currentBalance + parseFloat(amount) : currentBalance - parseFloat(amount)).toFixed(2)} AED
                </span>
              </p>
            )}
          </div>

          {/* Reason input (REQUIRED - per schema update) */}
          <div className="space-y-1.5">
            <Label className="text-xs text-white/50 font-semibold uppercase tracking-wider">
              Reason / Note <span className="text-red-400">*</span>
            </Label>
            <Input
              placeholder="e.g. Cash deposit, expense, bank transfer, correction..."
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="bg-[#111C2D] border-[#2D3748] text-white"
              disabled={loading}
              maxLength={500}
            />
            <p className="text-[10px] text-white/30">
              {reason.length}/500 • Required for audit trail
            </p>
          </div>

          {/* Info banner */}
          <div className="flex items-start gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] p-3">
            <History className="w-3.5 h-3.5 text-white/30 mt-0.5 shrink-0" />
            <p className="text-[10px] text-white/30 leading-relaxed">
              Saved to <span className="text-white/50 font-mono">BalanceAdjustment</span> table with full audit trail including timestamp, admin name & email. Applied on top of transaction-derived totals. Fully reversible.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="flex-1 border border-white/10 text-white/50"
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={loading || !amount || !reason.trim()}
              className={cn(
                "flex-1 font-semibold gap-2",
                direction === 'credit'
                  ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50'
                  : 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 disabled:opacity-50'
              )}
            >
              {loading
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : direction === 'credit' ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />
              }
              {loading ? 'Processing...' : `Confirm ${direction === 'credit' ? 'Credit' : 'Debit'}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
