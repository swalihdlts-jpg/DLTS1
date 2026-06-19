import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { MessageCircle, CheckCircle2, Trash2, AlertCircle, DollarSign } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';
import { useToast } from '@/components/ui/use-toast';

export default function PendingModal({ open, onOpenChange, transactions, onMarkPaid, onDelete }) {
  const { toast } = useToast();
  const [selected, setSelected] = useState([]);
  const [payMode, setPayMode] = useState('Cash');
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const pending = transactions.filter(t => t.status === 'Pending');
  const totalAmount = pending.reduce((s, t) => s + (t.received || 0), 0);

  const allSelected = pending.length > 0 && selected.length === pending.length;
  const toggleAll = () => setSelected(allSelected ? [] : pending.map(t => t.id));
  const toggleOne = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const paged = pending.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.ceil(pending.length / PAGE_SIZE);

  const handleMarkPaid = async (ids) => {
    await onMarkPaid(ids, payMode);
    setSelected([]);
    setConfirmBulk(false);
    toast({ title: `${ids.length} transaction${ids.length > 1 ? 's' : ''} marked as paid` });
  };

  const handleDelete = async (ids) => {
    await onDelete(ids);
    setSelected([]);
    setConfirmDelete(false);
    toast({ title: `${ids.length} transaction${ids.length > 1 ? 's' : ''} deleted` });
  };

  const sendWhatsApp = (tx) => {
    const msg = `Dear ${tx.customer_name}, this is a reminder for your pending payment of AED ${(tx.received || 0).toFixed(2)} for ${tx.service_display || 'our service'}. Please clear your dues. Thank you.`;
    window.open(`https://wa.me/${tx.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col bg-[#0F172A] border border-[#2D3748] p-0">
          <DialogHeader className="px-5 py-4 border-b border-[#2D3748] shrink-0">
            <DialogTitle className="text-white font-bold">Pending Transactions</DialogTitle>
          </DialogHeader>

          {/* Summary */}
          <div className="px-5 py-3 border-b border-[#2D3748] grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-[10px] text-amber-400 font-bold uppercase tracking-widest">Pending Count</p>
                <p className="text-2xl font-bold text-white">{pending.length}</p>
              </div>
            </div>
            <div className="rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3 flex items-center gap-3">
              <DollarSign className="w-5 h-5 text-red-400 shrink-0" />
              <div>
                <p className="text-[10px] text-red-400 font-bold uppercase tracking-widest">Total Pending (AED)</p>
                <p className="text-2xl font-bold text-white">{totalAmount.toFixed(2)}</p>
              </div>
            </div>
          </div>

          {/* Bulk Actions */}
          <div className="px-5 py-2.5 border-b border-[#2D3748] flex items-center gap-2 flex-wrap shrink-0">
            <span className="text-xs text-slate-400">{selected.length} selected</span>
            <Select value={payMode} onValueChange={setPayMode}>
              <SelectTrigger className="h-7 w-28 text-xs bg-[#1E293B] border-[#2D3748] text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                <SelectItem value="Cash" className="text-white text-xs">💵 Cash</SelectItem>
                <SelectItem value="Bank" className="text-white text-xs">🏦 Bank</SelectItem>
                <SelectItem value="Split" className="text-white text-xs">⚡ Split</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-500 text-white border-0"
              disabled={selected.length === 0}
              onClick={() => selected.length > 0 ? setConfirmBulk(true) : toast({ title: 'No transactions selected', variant: 'destructive' })}>
              <CheckCircle2 className="w-3 h-3 mr-1" /> Mark as Paid
            </Button>
            <Button size="sm" variant="ghost"
              className="h-7 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/20"
              disabled={selected.length === 0}
              onClick={() => selected.length > 0 ? setConfirmDelete(true) : null}>
              <Trash2 className="w-3 h-3 mr-1" /> Delete
            </Button>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto px-5 py-3">
            {pending.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-slate-500">
                <CheckCircle2 className="w-10 h-10 mb-3 opacity-30" />
                <p>No pending transactions</p>
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#2D3748]">
                    <th className="pb-2 text-left w-8">
                      <Checkbox checked={allSelected} onCheckedChange={toggleAll} className="border-slate-600" />
                    </th>
                    <th className="pb-2 text-left text-slate-400 font-semibold uppercase tracking-wider">Date</th>
                    <th className="pb-2 text-left text-slate-400 font-semibold uppercase tracking-wider">Customer</th>
                    <th className="pb-2 text-left text-slate-400 font-semibold uppercase tracking-wider hidden sm:table-cell">Mobile</th>
                    <th className="pb-2 text-left text-slate-400 font-semibold uppercase tracking-wider hidden md:table-cell">Service</th>
                    <th className="pb-2 text-right text-slate-400 font-semibold uppercase tracking-wider">Amount</th>
                    <th className="pb-2 text-right text-slate-400 font-semibold uppercase tracking-wider w-28">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map(tx => (
                    <tr key={tx.id} className="border-b border-[#2D3748]/60 hover:bg-amber-500/[0.04] transition-colors group">
                      <td className="py-2.5">
                        <Checkbox checked={selected.includes(tx.id)} onCheckedChange={() => toggleOne(tx.id)} className="border-slate-600" />
                      </td>
                      <td className="py-2.5 text-slate-400 font-mono">{moment(tx.date).format('DD MMM')}</td>
                      <td className="py-2.5 text-white font-medium">{tx.customer_name}</td>
                      <td className="py-2.5 text-slate-400 hidden sm:table-cell">{tx.mobile}</td>
                      <td className="py-2.5 text-slate-400 hidden md:table-cell max-w-[140px] truncate">{tx.service_display}</td>
                      <td className="py-2.5 text-right font-mono font-semibold text-amber-400">{(tx.received || 0).toFixed(2)}</td>
                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => handleMarkPaid([tx.id])}
                            className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[10px] font-semibold border border-emerald-500/20 transition-all">
                            Paid
                          </button>
                          <button onClick={() => sendWhatsApp(tx)}
                            className="p-1 rounded-md bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20 transition-all">
                            <MessageCircle className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-5 py-2.5 border-t border-[#2D3748] flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-400" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-400" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk confirm */}
      <AlertDialog open={confirmBulk} onOpenChange={setConfirmBulk}>
        <AlertDialogContent className="bg-[#1E293B] border-[#2D3748]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Mark {selected.length} as Paid?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Payment mode: <strong className="text-white">{payMode}</strong>. This will update all selected transactions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-[#2D3748] text-slate-400 hover:text-white">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleMarkPaid(selected)} className="bg-emerald-600 hover:bg-emerald-500 text-white border-0">Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirm */}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="bg-[#1E293B] border-[#2D3748]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete {selected.length} transaction{selected.length > 1 ? 's' : ''}?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-[#2D3748] text-slate-400 hover:text-white">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(selected)} className="bg-red-600 hover:bg-red-500 text-white border-0">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}