import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/lib/AuthContext';
import { Pencil, Trash2, Send, AlertTriangle } from 'lucide-react';

export default function TransactionRequestDialog({ open, onClose, transaction, defaultType = 'edit' }) {
  const { user } = useAuth();
  const [type, setType] = useState(defaultType);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => {
    setDescription('');
    setBusy(false);
    setDone(false);
    setType(defaultType);
  };

  const handleClose = () => { reset(); onClose(); };

  const handleSubmit = async () => {
    if (!description.trim()) return;
    setBusy(true);
    try {
      await base44.entities.TransactionRequest.create({
        transaction_id: transaction.id,
        transaction_ref: `${transaction.customer_name} — ${transaction.service_display || transaction.service_type || ''}`,
        request_type: type,
        requested_by: user?.full_name || user?.email,
        requested_by_email: user?.email,
        description: description.trim(),
        status: 'Pending',
      });
      setDone(true);
    } catch (e) {
      console.error(e);
    }
    setBusy(false);
  };

  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Request Transaction Change
          </DialogTitle>
        </DialogHeader>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <Send className="w-5 h-5 text-emerald-400" />
            </div>
            <p className="text-white font-semibold">Request Sent!</p>
            <p className="text-sm text-white/50">Your request has been sent to the admin for review.</p>
            <Button onClick={handleClose} className="mt-2 bg-primary hover:bg-primary/90 text-white">Close</Button>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {/* Transaction Info */}
            <div className="rounded-lg bg-white/[0.04] border border-border/40 px-3 py-2.5">
              <p className="text-[10px] text-white/40 uppercase tracking-wide mb-0.5">Transaction</p>
              <p className="text-sm font-semibold text-white">{transaction.customer_name?.toUpperCase()}</p>
              <p className="text-xs text-white/50">{transaction.service_display || transaction.service_type} — AED {(transaction.received || 0).toFixed(2)}</p>
            </div>

            {/* Request Type */}
            <div className="space-y-1.5">
              <p className="text-xs text-white/50 font-medium uppercase tracking-wide">Request Type</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setType('edit')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                    type === 'edit'
                      ? 'bg-primary/20 border-primary/50 text-primary'
                      : 'bg-white/[0.04] border-border/40 text-white/40 hover:text-white/70'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit / Correction
                </button>
                <button
                  onClick={() => setType('delete')}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                    type === 'delete'
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                      : 'bg-white/[0.04] border-border/40 text-white/40 hover:text-white/70'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Request
                </button>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-xs text-white/50 font-medium uppercase tracking-wide">
                Description / Reason <span className="text-rose-400">*</span>
              </label>
              <Textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={type === 'edit'
                  ? 'Describe what needs to be corrected (e.g. wrong amount, wrong service, wrong customer name)...'
                  : 'Explain why this transaction should be deleted...'
                }
                rows={4}
                className="resize-none text-sm bg-white/[0.04] border-border/50 focus:border-primary/50 text-white placeholder:text-white/25"
              />
            </div>

            {type === 'delete' && (
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2.5 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                <p className="text-[11px] text-rose-300 leading-relaxed">
                  This will request admin to permanently delete this transaction. Balance will be reversed upon approval.
                </p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Button variant="outline" onClick={handleClose} className="flex-1 text-white/60">Cancel</Button>
              <Button
                onClick={handleSubmit}
                disabled={busy || !description.trim()}
                className={`flex-1 font-semibold ${type === 'delete' ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-primary hover:bg-primary/90 text-white'}`}
              >
                {busy ? (
                  <span className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Send className="w-3.5 h-3.5" /> Send Request
                  </span>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}