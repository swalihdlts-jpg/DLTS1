import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FileText, ClipboardList, Search, Trash2, Eye } from 'lucide-react';
import moment from 'moment';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export default function InvoiceHistory({ filterType }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [previewRecord, setPreviewRecord] = useState(null);

  const { data: records = [], refetch } = useQuery({
    queryKey: ['invoiceRecords', filterType],
    queryFn: () => base44.entities.InvoiceRecord.list('-created_date', 200),
  });

  const filtered = records.filter(r => {
    const matchType = !filterType || r.type === filterType;
    const matchSearch = !search ||
      r.number?.toLowerCase().includes(search.toLowerCase()) ||
      r.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.prepared_by?.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const handleDelete = async (id) => {
    await base44.entities.InvoiceRecord.delete(id);
    refetch();
  };

  if (records.length === 0) {
    return (
      <div className="text-center py-12 text-white/30 text-sm">
        No saved documents yet. Print an invoice or quotation to save it.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
        <Input
          placeholder="Search by number, customer or staff…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-8 text-xs h-8"
        />
      </div>

      <div className="rounded-xl border border-border/50 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-secondary/60 text-white/40 uppercase tracking-wider">
              <th className="px-3 py-2 text-left">Number</th>
              <th className="px-3 py-2 text-left">Type</th>
              <th className="px-3 py-2 text-left">Customer</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2 text-left">Date</th>
              {isAdmin && <th className="px-3 py-2 text-left">By</th>}
              <th className="px-3 py-2 text-center">View</th>
              {isAdmin && <th className="px-3 py-2 text-center">Del</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, i) => (
              <tr key={r.id} className={`border-t border-border/30 hover:bg-white/5 transition-colors ${i % 2 === 0 ? '' : 'bg-white/[0.02]'}`}>
                <td className="px-3 py-2 font-mono text-primary/80 font-semibold">{r.number}</td>
                <td className="px-3 py-2">
                  {r.type === 'invoice'
                    ? <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30 text-[10px]"><FileText className="w-2.5 h-2.5 mr-1" />Invoice</Badge>
                    : <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-[10px]"><ClipboardList className="w-2.5 h-2.5 mr-1" />Quotation</Badge>
                  }
                </td>
                <td className="px-3 py-2 text-white/70">{r.customer_name}</td>
                <td className="px-3 py-2 text-right text-emerald-400 font-semibold">AED {(r.total || 0).toFixed(2)}</td>
                <td className="px-3 py-2 text-white/40">{moment(r.created_date).format('DD MMM YYYY')}</td>
                {isAdmin && <td className="px-3 py-2 text-white/50">{r.prepared_by || '—'}</td>}
                <td className="px-3 py-2 text-center">
                  <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => setPreviewRecord(r)}>
                    <Eye className="w-3 h-3" /> Quick View
                  </Button>
                </td>
                {isAdmin && (
                  <td className="px-3 py-2 text-center">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/50 hover:text-destructive">
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete {r.number}?</AlertDialogTitle>
                          <AlertDialogDescription>This will permanently remove this record.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDelete(r.id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center py-8 text-white/30 text-xs">No matching records found.</div>
        )}
      </div>

      {previewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreviewRecord(null)}>
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111827] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">{previewRecord.number}</h3>
                <p className="text-sm text-white/50">{previewRecord.type === 'invoice' ? 'Invoice' : 'Quotation'} · {moment(previewRecord.date || previewRecord.created_date).format('DD MMM YYYY')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setPreviewRecord(null)}>Close</Button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-white/[0.03] p-3">
                <p className="text-white/40 text-xs uppercase">Customer</p>
                <p className="font-semibold text-white">{previewRecord.customer_name}</p>
                {previewRecord.customer_mobile && <p className="text-white/50">{previewRecord.customer_mobile}</p>}
              </div>
              <div className="rounded-xl bg-white/[0.03] p-3">
                <p className="text-white/40 text-xs uppercase mb-2">Items</p>
                <div className="space-y-1 text-white/70">
                  {(previewRecord.items || []).map((item, index) => <p key={index}>{item}</p>)}
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3">
                <span className="font-semibold text-emerald-300">Total</span>
                <span className="font-mono font-bold text-emerald-300">AED {(previewRecord.total || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}