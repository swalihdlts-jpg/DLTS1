import React, { useState } from 'react';
import moment from 'moment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';

const money = (value) => `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`;

function AdvanceUsageBreakdown({ advanceTxId, advanceTxRef, onClose }) {
  const { data: allTx = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    staleTime: 30000,
  });

  const usedTransactions = allTx.filter((tx) => tx.linked_txn_id === advanceTxId && Number(tx.advance_used_amount || 0) > 0);

  return (
    <div className="mt-2 rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/5 p-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#06B6D4]">
          Advance Used — {advanceTxRef}
        </p>
        <button onClick={onClose} className="text-[#9CA3AF] hover:text-white transition">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {isLoading ? (
        <p className="text-xs text-[#9CA3AF] py-2">Loading...</p>
      ) : usedTransactions.length === 0 ? (
        <p className="text-xs text-[#9CA3AF] py-2">No transactions have used this advance yet.</p>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[#9CA3AF] text-[10px] uppercase tracking-wider">
              <th className="text-left py-1 px-2">Date</th>
              <th className="text-left py-1 px-2">Reference</th>
              <th className="text-left py-1 px-2">Service</th>
              <th className="text-left py-1 px-2">Staff</th>
              <th className="text-right py-1 px-2">Used Amount</th>
              <th className="text-left py-1 px-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {usedTransactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-white/5">
                <td className="py-1.5 px-2 text-[#D1D5DB]">{moment(tx.date || tx.created_date).format('DD MMM YYYY')}</td>
                <td className="py-1.5 px-2 font-mono text-[#06B6D4]">{tx.auto_ref || '-'}</td>
                <td className="py-1.5 px-2 text-[#D1D5DB]">{tx.service_display || tx.service_type || '-'}</td>
                <td className="py-1.5 px-2 text-[#9CA3AF]">{tx.staff || '-'}</td>
                <td className="py-1.5 px-2 text-right font-bold text-amber-400">{money(tx.advance_used_amount)}</td>
                <td className="py-1.5 px-2">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#F9FAFB]">{tx.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="pt-2 px-2 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">Total Used</td>
              <td className="pt-2 px-2 text-right font-bold text-amber-400">
                {money(usedTransactions.reduce((s, tx) => s + Number(tx.advance_used_amount || 0), 0))}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}

export default function CustomerPaymentDetailsDialog({ open, onOpenChange, title, description, rows = [], type = 'advance', onMarkPaid }) {
  const [paymentModes, setPaymentModes] = useState({});
  const [expandedAdvance, setExpandedAdvance] = useState(null);

  const toggleAdvance = (rowId) => {
    setExpandedAdvance((prev) => (prev === rowId ? null : rowId));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl border-white/10 bg-[#0B1120] text-[#F9FAFB]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-[#9CA3AF]">{description}</DialogDescription>
        </DialogHeader>

        <div className="overflow-auto rounded-2xl border border-white/10 bg-[#111827] max-h-[70vh]">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="sticky top-0 bg-[#0B1120] text-[#9CA3AF]">
              <tr>
                {['Date', 'Reference', 'Customer', 'Mobile', 'Service', 'Staff', 'Paid',
                  type === 'pending' ? 'Pending Days' : 'Used Advance',
                  type === 'advance' ? 'Remaining' : 'Pending Amount',
                  'Received Mode', 'Status'].map((head) => (
                  <th key={head} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan="11" className="px-4 py-10 text-center text-[#9CA3AF]">No matching customer records found.</td>
                </tr>
              ) : rows.map((row) => (
                <React.Fragment key={row.id}>
                  <tr className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-[#D1D5DB]">{moment(row.date).format('DD MMM YYYY')}</td>
                    <td className="px-4 py-3">
                      {type === 'advance' ? (
                        <button
                          onClick={() => toggleAdvance(row.id)}
                          className="flex items-center gap-1 font-mono text-xs font-bold text-[#06B6D4] hover:text-cyan-300 underline underline-offset-2 transition">
                          {row.reference_number || row.auto_ref || '-'}
                          {expandedAdvance === row.id
                            ? <ChevronUp className="w-3 h-3" />
                            : <ChevronDown className="w-3 h-3" />}
                        </button>
                      ) : (
                        <span className="font-mono text-xs font-bold text-[#06B6D4]">{row.reference_number || row.auto_ref || '-'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#F9FAFB]">{row.customer_name}</td>
                    <td className="px-4 py-3 text-[#9CA3AF]">{row.mobile || '-'}</td>
                    <td className="px-4 py-3 text-[#D1D5DB]">{row.service_display || row.service_type || '-'}</td>
                    <td className="px-4 py-3 text-[#9CA3AF]">{row.staff || row.created_by || '-'}</td>
                    <td className="px-4 py-3 text-[#10B981]">{money(row.paid)}</td>
                    {/* Col 8: pending days OR used advance */}
                    <td className="px-4 py-3">
                      {type === 'pending'
                        ? <span className="text-[#9CA3AF]">{row.pendingDays} days</span>
                        : <span className="font-bold text-amber-400">{money(Number(row.advance_amount || 0) - Number(row.remainingAdvance || 0))}</span>
                      }
                    </td>
                    {/* Col 9: remaining OR pending amount */}
                    <td className="px-4 py-3">
                      {type === 'pending'
                        ? <span className="text-[#EF4444] font-bold">{money(row.balance)}</span>
                        : <span className="text-[#06B6D4]">{money(row.remainingAdvance)}</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      {type === 'pending' ? (
                        <Select value={paymentModes[row.id] || 'Cash'} onValueChange={(value) => setPaymentModes((prev) => ({ ...prev, [row.id]: value }))}>
                          <SelectTrigger className="h-8 w-24 border-white/10 bg-[#0B1120] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Cash">Cash</SelectItem>
                            <SelectItem value="Bank">Bank</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-[#9CA3AF]">{row.payment_mode || '-'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {type === 'pending' && onMarkPaid ? (
                        <Button size="sm" onClick={() => {
                          const paymentMode = paymentModes[row.id] || 'Cash';
                          if (window.confirm(`Mark ${row.customer_name} as paid by ${paymentMode}?`)) {
                            onMarkPaid?.(row, paymentMode);
                          }
                        }} className="h-8 rounded-full bg-[#10B981] px-3 text-xs font-bold text-white hover:bg-[#10B981]/90">
                          Mark Paid
                        </Button>
                      ) : (
                        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-[#F9FAFB]">{row.status}</span>
                      )}
                    </td>
                  </tr>
                  {/* Expanded advance usage row */}
                  {type === 'advance' && expandedAdvance === row.id && (
                    <tr>
                      <td colSpan="11" className="px-4 pb-3">
                        <AdvanceUsageBreakdown
                          advanceTxId={row.id}
                          advanceTxRef={row.reference_number || row.auto_ref || row.id}
                          onClose={() => setExpandedAdvance(null)} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}