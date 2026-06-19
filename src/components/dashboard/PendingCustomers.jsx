import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, MessageCircle } from 'lucide-react';
import moment from 'moment';

export default function PendingCustomers({ transactions, onEdit }) {
  const pendingTx = transactions.filter(t => t.tx_status === 'Pending' || t.status === 'Pending');

  if (pendingTx.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Clock className="w-8 h-8 mb-2 opacity-30" />
        <p className="text-sm">No pending transactions</p>
      </div>
    );
  }

  const handleWhatsApp = (tx) => {
    const msg = `Dear ${tx.customer_name}, Your service (${tx.service_display || tx.service_type}) payment of AED ${tx.received?.toFixed(2)} is still pending. Please contact us. Thank you!`;
    window.open(`https://wa.me/${tx.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="divide-y divide-border">
      {pendingTx.map(tx => (
        <div key={tx.id} className="flex items-center gap-3 py-3 px-1 hover:bg-muted/30 rounded-lg">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm">{tx.customer_name?.toUpperCase()}</span>
              <Badge variant="outline" className="text-[10px] bg-amber-100 text-amber-700 border-amber-200">
                {tx.tx_status === 'Pending' ? 'Tx Pending' : tx.status}
              </Badge>
              <Badge variant="outline" className="text-[10px]">{tx.payment_mode}</Badge>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {tx.service_display || tx.service_type || '—'} · {moment(tx.date).format('DD MMM YYYY')}
            </div>
            {tx.mobile && <div className="text-xs text-muted-foreground">{tx.mobile}</div>}
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono font-bold text-sm text-amber-600">{(tx.received || 0).toFixed(2)} AED</div>
            {tx.status === 'Partial' && tx.pending_amount > 0 && (
              <div className="text-[10px] font-mono text-amber-500 font-semibold">⚠ {tx.pending_amount.toFixed(2)} pending</div>
            )}
            <div className="flex gap-1 mt-1 justify-end">
              {tx.mobile && (
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-green-600" onClick={() => handleWhatsApp(tx)}>
                  <MessageCircle className="w-3.5 h-3.5" />
                </Button>
              )}
              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-primary" onClick={() => onEdit(tx)}>
                Edit
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}