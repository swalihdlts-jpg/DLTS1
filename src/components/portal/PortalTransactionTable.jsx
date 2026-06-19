import React from 'react';
import { Badge } from '@/components/ui/badge';
import { FileText } from 'lucide-react';
import moment from 'moment';

const statusClass = {
  Paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  Partial: 'bg-blue-500/15 text-blue-300 border-blue-400/30',
  Advance: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
  Cancelled: 'bg-red-500/15 text-red-300 border-red-400/30',
  Refunded: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

export default function PortalTransactionTable({ transactions, emptyText = 'No transactions found.' }) {
  if (!transactions.length) {
    return (
      <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-10 text-center">
        <FileText className="mx-auto mb-3 h-10 w-10 text-white/20" />
        <p className="text-sm text-white/45">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#111827]/70 backdrop-blur-2xl shadow-[0_24px_70px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.10)]">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.035]">
              <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-white/35">Ref</th>
              <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-white/35">Date</th>
              <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-white/35">Customer</th>
              <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-white/35">Service</th>
              <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-widest text-white/35">Amount</th>
              <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-white/35">Status</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx.id} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.035]">
                <td className="px-5 py-3 font-mono text-xs font-bold text-cyan-300">{tx.auto_ref || tx.reference_number || '—'}</td>
                <td className="px-5 py-3 whitespace-nowrap text-xs text-white/45">{tx.date ? moment(tx.date).format('DD MMM YYYY') : '—'}</td>
                <td className="px-5 py-3 font-semibold text-white/80">{tx.customer_name || '—'}</td>
                <td className="px-5 py-3 max-w-[220px] truncate text-white/45">{tx.service_display || tx.service_type || '—'}</td>
                <td className="px-5 py-3 text-right font-mono font-bold text-emerald-300">{Number(tx.received || tx.service_amount || 0).toFixed(2)} AED</td>
                <td className="px-5 py-3"><Badge variant="outline" className={`text-[10px] ${statusClass[tx.status] || 'text-white/50 border-white/10'}`}>{tx.status || '—'}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}