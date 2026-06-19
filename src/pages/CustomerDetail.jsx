import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, MessageCircle, Wallet, ShoppingBag, Receipt, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';

const statusStyles = {
  Paid: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-100 text-amber-700 border-amber-200',
  Partial: 'bg-blue-100 text-blue-700 border-blue-200',
  Advance: 'bg-orange-100 text-orange-700 border-orange-200',
  Cancelled: 'bg-red-100 text-red-700 border-red-200',
  Refunded: 'bg-purple-100 text-purple-700 border-purple-200',
};

export default function CustomerDetail() {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const emiratesId = urlParams.get('eid');
  const nameParam = urlParams.get('name');

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-date', 500),
  });

  // Filter to this customer's transactions
  const customerTxs = transactions.filter(tx =>
    emiratesId ? tx.emirates_id === emiratesId : tx.customer_name === nameParam
  ).sort((a, b) => new Date(b.date) - new Date(a.date));

  if (!isLoading && customerTxs.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center py-20 text-muted-foreground">
        <p className="text-lg font-semibold mb-2">No transactions found</p>
        <Button variant="outline" onClick={() => navigate(-1)}><ArrowLeft className="w-4 h-4 mr-2" /> Go Back</Button>
      </div>
    );
  }

  const sample = customerTxs[0] || {};
  const customerName = sample.customer_name || nameParam || '—';
  const mobile = sample.mobile;

  const totalSpent = customerTxs.filter(t => ['Paid', 'Partial'].includes(t.status)).reduce((s, t) => s + (t.received || 0), 0);
  const totalServices = customerTxs.length;
  const uniqueServices = [...new Set(customerTxs.map(t => t.service_display || t.service_type).filter(Boolean))];
  const pendingAmount = customerTxs.filter(t => t.status === 'Pending').reduce((s, t) => s + (t.received || 0), 0);
  const lastVisit = customerTxs[0]?.date;

  return (
    <div className="p-4 lg:p-6 space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{customerName?.toUpperCase()}</h1>
          <p className="text-sm text-muted-foreground font-mono">{emiratesId || '—'}</p>
        </div>
        {mobile && (
          <Button size="sm" variant="outline" className="gap-1.5 shrink-0" onClick={() => {
            const msg = `Dear ${customerName}, Thank you for using our services!`;
            window.open(`https://wa.me/${mobile}?text=${encodeURIComponent(msg)}`, '_blank');
          }}>
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
          </Button>
        )}
      </div>

      {/* Mobile number */}
      {mobile && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Phone className="w-4 h-4" /> {mobile}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border bg-card p-4 text-center">
          <div className="flex justify-center mb-1"><Wallet className="w-5 h-5 text-emerald-500" /></div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Total Spent</p>
          <p className="text-xl font-bold text-emerald-600 font-mono mt-0.5">{totalSpent.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
        <div className="rounded-xl border bg-card p-4 text-center">
          <div className="flex justify-center mb-1"><ShoppingBag className="w-5 h-5 text-primary" /></div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Services Availed</p>
          <p className="text-xl font-bold font-mono mt-0.5">{totalServices}</p>
          <p className="text-[10px] text-muted-foreground">transactions</p>
        </div>
        <div className="rounded-xl border bg-card p-4 text-center">
          <div className="flex justify-center mb-1"><Receipt className="w-5 h-5 text-amber-500" /></div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Pending</p>
          <p className="text-xl font-bold text-amber-600 font-mono mt-0.5">{pendingAmount.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">AED</p>
        </div>
        <div className="rounded-xl border bg-card p-4 text-center">
          <div className="flex justify-center mb-1"><ArrowLeft className="w-5 h-5 text-violet-500 rotate-[-135deg]" /></div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Last Visit</p>
          <p className="text-base font-bold mt-0.5">{lastVisit ? moment(lastVisit).format('DD MMM YY') : '—'}</p>
          <p className="text-[10px] text-muted-foreground">{lastVisit ? moment(lastVisit).fromNow() : ''}</p>
        </div>
      </div>

      {/* Unique services used */}
      {uniqueServices.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Services Used</p>
          <div className="flex flex-wrap gap-1.5">
            {uniqueServices.map(s => (
              <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Transaction History</p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="text-xs font-semibold">DATE</TableHead>
                <TableHead className="text-xs font-semibold">SERVICE</TableHead>
                <TableHead className="text-xs font-semibold hidden sm:table-cell">STAFF</TableHead>
                <TableHead className="text-xs font-semibold text-right">RECEIVED</TableHead>
                <TableHead className="text-xs font-semibold text-right hidden sm:table-cell">PROFIT</TableHead>
                <TableHead className="text-xs font-semibold">STATUS</TableHead>
                <TableHead className="text-xs font-semibold hidden md:table-cell">MODE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customerTxs.map(tx => (
                <TableRow key={tx.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                    {moment(tx.date).format('DD MMM YY')}
                    <span className="block text-[10px] opacity-60">{moment(tx.date).format('HH:mm')}</span>
                  </TableCell>
                  <TableCell className="text-xs max-w-[200px] truncate">{tx.service_display || tx.service_type || '—'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">{tx.staff || '—'}</TableCell>
                  <TableCell className="text-right text-sm font-semibold font-mono">{(tx.received || 0).toFixed(2)}</TableCell>
                  <TableCell className="text-right text-sm font-mono text-emerald-600 hidden sm:table-cell">{(tx.profit || 0).toFixed(2)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn('text-[10px] font-semibold', statusStyles[tx.status])}>
                      {tx.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge variant="secondary" className="text-[10px]">{tx.payment_mode}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}