import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Banknote, Landmark, Save, X, AlertCircle, Loader2, Calendar } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import moment from 'moment';

/**
 * SetOpeningBalancesDialog - Configure opening balances for a specific date
 * =========================================================================
 * 
 * Purpose:
 * - Set or override opening cash/bank balances for daily reconciliation
 * - Creates special BalanceAdjustment records with __opening__ prefix
 * - Aligns calculated opening with actual counted/received balances
 * 
 * How it works:
 * 1. Admin enters desired opening cash and bank balances
 * 2. Component validates amounts are >= 0
 * 3. Creates/updates BalanceAdjustment records with special __opening__ marker
 * 4. computeBalancesFromTransactions() skips __opening__ records (line 314)
 * 5. computeDailyBalances() uses balance_after as override (line 479-480)
 * 
 * Special Features:
 * - Opening overrides are NOT applied to all-time balances (daily-only)
 * - Only affects opening balance calculation for that specific date
 * - Historical for audit: shows who set it and when
 * - Fully reversible by setting new override
 * 
 * Schema Compliance:
 * - All required fields populated (date, ref auto-generated, reason marked __opening__)
 * - adjusted_by and adjusted_by_email from auth context
 * - balance_before/balance_after set to provided override value
 * - direction always 'credit' for opening balance sets
 */
export default function SetOpeningBalancesDialog({
  open,
  onOpenChange,
  date,
  currentOpeningCash = 0,
  currentOpeningBank = 0,
  onSuccess,
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Form state
  const [cash, setCash] = useState(currentOpeningCash.toString());
  const [bank, setBank] = useState(currentOpeningBank.toString());
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Parse and validate inputs
  const cashValue = parseFloat(cash) || 0;
  const bankValue = parseFloat(bank) || 0;

  const isValid = !isNaN(cashValue) && !isNaN(bankValue) && cashValue >= 0 && bankValue >= 0;
  const hasChanges = cashValue !== currentOpeningCash || bankValue !== currentOpeningBank;

  /**
   * Generates opening balance marker for reason field
   * Format: __opening__YYYY-MM-DD__[cash|bank]
   * This special marker is detected by accounting engine to skip in calculations
   */
  const generateOpeningKey = (type) => {
    const dateStr = moment(date).format('YYYY-MM-DD');
    return `__opening__${dateStr}__${type}`;
  };

  /**
   * Saves opening balances as special BalanceAdjustment records
   * Uses __opening__ marker in reason to signal accounting engine
   */
  const handleSave = async () => {
    if (!isValid) {
      toast({
        title: 'Invalid amounts',
        description: 'Please enter valid amounts (0 or positive)',
        variant: 'destructive',
      });
      return;
    }

    if (!hasChanges) {
      toast({
        title: 'No changes',
        description: 'Opening balances are unchanged',
      });
      onOpenChange(false);
      return;
    }

    setLoading(true);

    try {
      const adminName = user?.full_name || 'Admin';
      const adminEmail = user?.email || '';
      const dateISO = new Date(date).toISOString();
      const dateStr = moment(date).format('YYYY-MM-DD');

      // Get existing opening overrides for this date
      const allAdjustments = queryClient.getQueryData(['balance-adjustments']) || [];
      const existingCashOverride = allAdjustments.find(a =>
        a.reason?.startsWith(`__opening__${dateStr}__cash`)
      );
      const existingBankOverride = allAdjustments.find(a =>
        a.reason?.startsWith(`__opening__${dateStr}__bank`)
      );

      // Generate refs for opening adjustments
      const generateOpeningRef = () => {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const dateStr = `${year}${month}${day}`;
        const randomPart = String(Math.floor(1000 + Math.random() * 9000));
        return `ADJ-${dateStr}-${randomPart}`;
      };

      // Prepare payloads for cash and bank overrides
      // These use special __opening__ marker in reason field
      const createPayload = (type, value) => ({
        date: dateISO,
        ref: generateOpeningRef(),
        balance_type: type,
        direction: 'credit', // Opening is set as credit (absolute value)
        amount: value,
        reason: generateOpeningKey(type), // Special __opening__ marker
        adjusted_by: adminName,
        adjusted_by_email: adminEmail,
        balance_before: 0,
        balance_after: value, // This is what computeDaily Balances uses as override
      });

      // Save cash opening if changed
      if (cashValue !== currentOpeningCash) {
        const cashPayload = createPayload('cash', cashValue);
        if (existingCashOverride) {
          // Update existing override
          await base44.entities.BalanceAdjustment.update(
            existingCashOverride.id,
            cashPayload
          );
        } else {
          // Create new override
          await base44.entities.BalanceAdjustment.create(cashPayload);
        }
      }

      // Save bank opening if changed
      if (bankValue !== currentOpeningBank) {
        const bankPayload = createPayload('bank', bankValue);
        if (existingBankOverride) {
          // Update existing override
          await base44.entities.BalanceAdjustment.update(
            existingBankOverride.id,
            bankPayload
          );
        } else {
          // Create new override
          await base44.entities.BalanceAdjustment.create(bankPayload);
        }
      }

      // Invalidate queries to refresh balances
      queryClient.invalidateQueries({ queryKey: ['balance-adjustments'] });

      setLoading(false);
      setShowConfirm(false);

      toast({
        title: 'Opening balances saved',
        description: `Cash: ${cashValue.toFixed(2)} AED | Bank: ${bankValue.toFixed(2)} AED`,
        duration: 4000,
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      setLoading(false);
      console.error('Error saving opening balances:', error);
      toast({
        title: 'Error saving opening balances',
        description: error?.message || 'Failed to save',
        variant: 'destructive',
      });
    }
  };

  const handleReset = () => {
    setCash(currentOpeningCash.toString());
    setBank(currentOpeningBank.toString());
    setShowConfirm(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-[#0A1628] border border-[#1E2D42]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-white">
            <Calendar className="w-5 h-5 text-blue-400" />
            Set Opening Balances
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Configure starting balances for {moment(date).format('MMMM DD, YYYY')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Info Banner */}
          <div className="flex items-start gap-2 rounded-lg bg-blue-500/10 border border-blue-400/30 p-3">
            <AlertCircle className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-200 leading-relaxed">
              Opening balances override calculated amounts for this date only. They're marked as 
              <span className="font-mono text-blue-300"> __opening__ </span>
              adjustments and won't affect historical or future calculations.
            </p>
          </div>

          {/* Current vs. Override Display */}
          <div className="grid grid-cols-2 gap-3">
            {/* Current Opening (Calculated) */}
            <div className="rounded-lg bg-white/5 border border-white/10 p-3">
              <p className="text-[10px] text-white/40 uppercase font-bold mb-1">Current Calculated Opening</p>
              <div className="space-y-1.5">
                <div>
                  <p className="text-xs text-white/60">Cash</p>
                  <p className="text-lg font-mono font-bold text-amber-400">
                    {currentOpeningCash.toFixed(2)} <span className="text-xs text-white/40">AED</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-white/60">Bank</p>
                  <p className="text-lg font-mono font-bold text-teal-400">
                    {currentOpeningBank.toFixed(2)} <span className="text-xs text-white/40">AED</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Arrow / Direction */}
            <div className="flex items-center justify-center">
              <div className="text-center">
                <div className="text-2xl text-white/20">→</div>
                <p className="text-[9px] text-white/30 mt-1 uppercase">OVERRIDE</p>
              </div>
            </div>
          </div>

          {/* Input Section */}
          <div className="space-y-4">
            {/* Opening Cash */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs text-white/70 font-semibold uppercase tracking-wider">
                <Banknote className="w-4 h-4 text-amber-400" />
                Opening Cash Balance
              </Label>
              <div className="relative">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={cash}
                  onChange={e => setCash(e.target.value)}
                  disabled={loading}
                  className="text-lg font-mono h-11 bg-[#111C2D] border-[#2D3748] text-white text-right pr-12"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-white/40 font-semibold">AED</span>
              </div>
              {cashValue !== currentOpeningCash && (
                <p className={cn(
                  "text-xs",
                  cashValue > currentOpeningCash ? "text-emerald-400" : "text-red-400"
                )}>
                  {cashValue > currentOpeningCash ? "+" : ""}{(cashValue - currentOpeningCash).toFixed(2)} change
                </p>
              )}
            </div>

            {/* Opening Bank */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs text-white/70 font-semibold uppercase tracking-wider">
                <Landmark className="w-4 h-4 text-teal-400" />
                Opening Bank Balance
              </Label>
              <div className="relative">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={bank}
                  onChange={e => setBank(e.target.value)}
                  disabled={loading}
                  className="text-lg font-mono h-11 bg-[#111C2D] border-[#2D3748] text-white text-right pr-12"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-white/40 font-semibold">AED</span>
              </div>
              {bankValue !== currentOpeningBank && (
                <p className={cn(
                  "text-xs",
                  bankValue > currentOpeningBank ? "text-emerald-400" : "text-red-400"
                )}>
                  {bankValue > currentOpeningBank ? "+" : ""}{(bankValue - currentOpeningBank).toFixed(2)} change
                </p>
              )}
            </div>
          </div>

          {/* Validation Messages */}
          {(!isValid || !hasChanges) && (
            <div className="rounded-lg bg-yellow-500/10 border border-yellow-400/30 p-3">
              <p className="text-xs text-yellow-200">
                {!hasChanges
                  ? "No changes from current opening balances"
                  : "Please enter valid amounts (0 or positive)"}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="flex-1 border border-white/10 text-white/50"
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button
              variant="ghost"
              onClick={handleReset}
              disabled={loading || !hasChanges}
              className="flex-1 border border-white/10 text-white/50"
            >
              Reset
            </Button>
            <Button
              onClick={() => setShowConfirm(true)}
              disabled={loading || !isValid || !hasChanges}
              className="flex-1 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 font-semibold gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {loading ? 'Saving...' : 'Save Opening Balances'}
            </Button>
          </div>

          {/* Confirmation Dialog */}
          {showConfirm && (
            <div className="rounded-lg bg-white/5 border border-white/10 p-4 space-y-3">
              <p className="text-sm text-white font-semibold">Confirm Opening Balances</p>
              <div className="text-xs text-white/60 space-y-1">
                <p>📅 <strong>Date:</strong> {moment(date).format('MMMM DD, YYYY')}</p>
                <p>💰 <strong>Opening Cash:</strong> {cashValue.toFixed(2)} AED</p>
                <p>🏦 <strong>Opening Bank:</strong> {bankValue.toFixed(2)} AED</p>
                <p>👤 <strong>Admin:</strong> {user?.full_name || 'Admin'}</p>
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  variant="ghost"
                  onClick={() => setShowConfirm(false)}
                  disabled={loading}
                  className="flex-1 text-xs border border-white/10"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-xs font-semibold"
                >
                  {loading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                  Confirm & Save
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
