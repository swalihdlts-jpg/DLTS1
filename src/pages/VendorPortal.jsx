import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import PortalHero from '@/components/portal/PortalHero';
import PortalTransactionTable from '@/components/portal/PortalTransactionTable';

export default function VendorPortal() {
  const { data, isLoading } = useQuery({
    queryKey: ['vendor-portal-transactions'],
    queryFn: async () => (await base44.functions.invoke('getPortalTransactions', {})).data,
  });

  const transactions = data?.transactions || [];
  const pendingAmount = transactions.reduce((sum, tx) => {
    let rows = tx.vendors || [];
    if (typeof rows === 'string') {
      try { rows = JSON.parse(rows); } catch { rows = []; }
    }
    const rowTotal = Array.isArray(rows)
      ? rows.filter(row => row.status === 'Pending').reduce((s, row) => s + Number(row.cost || 0), 0)
      : 0;
    return sum + rowTotal + (tx.vendor_payment_status !== 'Paid' ? Number(tx.vendor_expense || 0) : 0);
  }, 0);
  const paid = transactions.filter(tx => tx.vendor_payment_status === 'Paid').length;

  return (
    <div className="min-h-full space-y-6 p-4 text-white lg:p-6">
      <PortalHero
        title="Vendor Portal"
        subtitle="View your assigned service transactions and pending vendor payment records securely."
        icon="🏪"
        cards={[
          { label: 'Transactions', value: transactions.length, sub: 'matched by vendor mobile', border: 'border-cyan-300/25', gradient: 'from-cyan-400/80 via-blue-500/45 to-indigo-400/20' },
          { label: 'Paid Records', value: paid, sub: 'completed payments', border: 'border-emerald-300/25', gradient: 'from-emerald-400/80 via-green-500/45 to-teal-300/20' },
          { label: 'Pending AED', value: pendingAmount.toFixed(0), sub: 'outstanding', border: 'border-amber-300/25', gradient: 'from-amber-400/80 via-orange-500/45 to-red-300/20' },
        ]}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-white/50"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading portal...</div>
      ) : (
        <PortalTransactionTable transactions={transactions} emptyText="No vendor transactions found for your mobile number." />
      )}
    </div>
  );
}