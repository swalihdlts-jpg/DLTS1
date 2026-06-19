import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { ClipboardList, Check, X, AlertTriangle, Pencil, Trash2, Clock } from 'lucide-react';
import moment from 'moment';

export default function TransactionRequests() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [reviewDialog, setReviewDialog] = useState(null); // { req, action }
  const [adminNote, setAdminNote] = useState('');

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['tx-requests-all'],
    queryFn: () => base44.entities.TransactionRequest.list('-created_date', 200),
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ req, action, note }) => {
      const now = new Date().toISOString();
      if (action === 'approve') {
        if (req.request_type === 'delete') {
          // Grant delete permission — staff will see unlock button
          await base44.entities.Transaction.update(req.transaction_id, {
            edit_approved: true,
            edit_approved_for: req.requested_by_email,
            edit_approved_note: note || '',
          });
        } else {
          // Grant edit permission — staff will see unlock button
          await base44.entities.Transaction.update(req.transaction_id, {
            edit_approved: true,
            edit_approved_for: req.requested_by_email,
            edit_approved_note: note || '',
          });
        }
        await base44.entities.TransactionRequest.update(req.id, {
          status: 'Approved',
          admin_note: note || '',
          reviewed_at: now,
        });
      } else {
        await base44.entities.TransactionRequest.update(req.id, {
          status: 'Rejected',
          admin_note: note || '',
          reviewed_at: now,
        });
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['tx-requests-all'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast({ title: vars.action === 'approve' ? 'Request approved' : 'Request rejected', duration: 3000 });
      setReviewDialog(null);
      setAdminNote('');
    },
  });

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const pending = requests.filter(r => r.status === 'Pending');
  const reviewed = requests.filter(r => r.status !== 'Pending');

  const getTransaction = (id) => transactions.find(t => t.id === id);

  return (
    <div className="p-4 lg:p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" /> Transaction Requests
          </h1>
          <p className="text-sm text-white/40 mt-0.5">Staff requests for transaction edits or deletions</p>
        </div>
        {pending.length > 0 && (
          <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-semibold text-amber-300">{pending.length} pending</span>
          </div>
        )}
      </div>

      {/* Pending Requests */}
      {pending.length === 0 ? (
        <div className="rounded-xl border border-border/50 bg-card p-10 text-center space-y-2">
          <Check className="w-8 h-8 text-emerald-400/30 mx-auto" />
          <p className="text-white/30 text-sm">No pending requests. All caught up!</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-amber-400 uppercase tracking-wide flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Pending Review
          </h2>
          {pending.map(req => {
            const tx = getTransaction(req.transaction_id);
            return (
              <div key={req.id} className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${req.request_type === 'delete' ? 'bg-rose-500/20 border border-rose-500/30' : 'bg-primary/20 border border-primary/30'}`}>
                      {req.request_type === 'delete'
                        ? <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                        : <Pencil className="w-3.5 h-3.5 text-primary" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className={`text-[10px] shrink-0 ${req.request_type === 'delete' ? 'text-rose-400 border-rose-500/30 bg-rose-500/10' : 'text-primary border-primary/30 bg-primary/10'}`}>
                          {req.request_type === 'delete' ? 'Delete Request' : 'Edit Request'}
                        </Badge>
                        <span className="text-sm font-semibold text-white">{req.transaction_ref}</span>
                      </div>
                      <p className="text-xs text-white/50 mt-0.5">By <span className="text-white/70 font-medium">{req.requested_by}</span> · {moment(req.created_date).fromNow()}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] text-amber-400 border-amber-500/30 bg-amber-500/10 shrink-0">Pending</Badge>
                </div>

                <div className="rounded-lg bg-white/[0.04] border border-border/30 px-3 py-2.5">
                  <p className="text-[10px] text-white/30 uppercase tracking-wide mb-1">Reason / Description</p>
                  <p className="text-sm text-white/80 leading-relaxed">{req.description}</p>
                </div>

                {tx && (
                  <div className="rounded-lg bg-white/[0.03] border border-border/20 px-3 py-2.5">
                    <p className="text-[10px] text-white/25 uppercase tracking-wide mb-1">Transaction Details</p>
                    <div className="flex items-center gap-4 text-xs text-white/60 flex-wrap">
                      <span>Customer: <span className="text-white/80 font-medium">{tx.customer_name?.toUpperCase()}</span></span>
                      <span>Amount: <span className="text-emerald-400 font-mono font-semibold">{(tx.received || 0).toFixed(2)} AED</span></span>
                      <span>Date: <span className="text-white/80">{moment(tx.date).format('DD MMM YYYY')}</span></span>
                      <span>Staff: <span className="text-white/80">{tx.staff}</span></span>
                    </div>
                  </div>
                )}

                {!tx && req.request_type !== 'delete' && (
                  <p className="text-xs text-rose-400/70">⚠ Transaction not found — may already be deleted.</p>
                )}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => { setReviewDialog({ req, action: 'approve' }); setAdminNote(''); }}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setReviewDialog({ req, action: 'reject' }); setAdminNote(''); }}
                    className="flex-1 border-rose-500/30 text-rose-400 hover:bg-rose-500/10 font-semibold gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reviewed Requests */}
      {reviewed.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-white/30 uppercase tracking-wide">Previously Reviewed</h2>
          <div className="rounded-xl border border-border/50 bg-card divide-y divide-border/30 overflow-hidden">
            {reviewed.map(req => (
              <div key={req.id} className="px-4 py-3 hover:bg-white/[0.02]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${req.request_type === 'delete' ? 'bg-rose-500/15' : 'bg-primary/15'}`}>
                      {req.request_type === 'delete' ? <Trash2 className="w-3 h-3 text-rose-400" /> : <Pencil className="w-3 h-3 text-primary" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white/80 truncate">{req.transaction_ref}</p>
                      <p className="text-xs text-white/35">{req.requested_by} · {moment(req.created_date).format('DD MMM YYYY')}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className={`shrink-0 text-[10px] ${
                    req.status === 'Approved' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-rose-400 border-rose-500/30 bg-rose-500/10'
                  }`}>
                    {req.status}
                  </Badge>
                </div>
                {req.admin_note && (
                  <div className={`mt-2 ml-9 text-xs px-2.5 py-1.5 rounded-md ${
                    req.status === 'Approved' 
                      ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' 
                      : 'bg-rose-500/10 border border-rose-500/20 text-rose-300'
                  }`}>
                    <span className="font-semibold opacity-70">Admin note: </span>{req.admin_note}
                    {req.status === 'Approved' && <span className="ml-2 font-semibold">· Staff unlock granted ✓</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review Confirmation Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => { setReviewDialog(null); setAdminNote(''); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              {reviewDialog?.action === 'approve'
                ? <><Check className="w-4 h-4 text-emerald-400" /> Approve Request</>
                : <><X className="w-4 h-4 text-rose-400" /> Reject Request</>
              }
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            {reviewDialog?.action === 'approve' && reviewDialog?.req?.request_type === 'delete' && (
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2.5">
                <p className="text-xs text-rose-300 leading-relaxed">
                  ✓ Staff will be <strong>granted one-time permission</strong> to delete this transaction. They will see an unlock button on the transaction.
                </p>
              </div>
            )}
            {reviewDialog?.action === 'approve' && reviewDialog?.req?.request_type === 'edit' && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2.5">
                <p className="text-xs text-emerald-300 leading-relaxed">
                  ✓ Staff will be <strong>granted one-time permission</strong> to edit this transaction. They will see an unlock button on the transaction.
                </p>
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs text-white/50">Admin note (optional)</label>
              <Textarea
                value={adminNote}
                onChange={e => setAdminNote(e.target.value)}
                placeholder="Add a note for the staff member..."
                rows={3}
                className="text-sm resize-none"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setReviewDialog(null); setAdminNote(''); }} className="flex-1 text-white/60">Cancel</Button>
              <Button
                onClick={() => reviewMutation.mutate({ req: reviewDialog.req, action: reviewDialog.action, note: adminNote })}
                disabled={reviewMutation.isPending}
                className={`flex-1 font-semibold ${reviewDialog?.action === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-rose-600 hover:bg-rose-700 text-white'}`}
              >
                {reviewMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Processing...
                  </span>
                ) : reviewDialog?.action === 'approve' ? 'Confirm Approve' : 'Confirm Reject'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}