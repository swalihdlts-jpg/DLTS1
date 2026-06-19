import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import PortalHero from '@/components/portal/PortalHero';
import PortalTransactionTable from '@/components/portal/PortalTransactionTable';

export default function CustomerPortal() {
  const { data, isLoading } = useQuery({
    queryKey: ['customer-portal-transactions'],
    queryFn: async () => (await base44.functions.invoke('getPortalTransactions', {})).data,
  });

  const transactions = data?.transactions || [];
  const inProcess = transactions.filter(tx => tx.tx_status === 'Pending' || tx.status === 'Pending').length;
  const paid = transactions.filter(tx => tx.status === 'Paid').length;
  const total = transactions.reduce((sum, tx) => sum + Number(tx.received || tx.service_amount || 0), 0);

  return (
    <div className="min-h-full space-y-6 p-4 text-white lg:p-6">
      <PortalHero
        title="Customer Portal"
        subtitle="Track your service process, payment status, and completed transactions in one secure view."
        icon="👤"
        cards={[
          { label: 'Total Services', value: transactions.length, sub: 'matched by mobile', border: 'border-blue-300/25', gradient: 'from-blue-500/80 via-blue-400/45 to-cyan-300/25' },
          { label: 'In Process', value: inProcess, sub: 'pending services', border: 'border-violet-300/25', gradient: 'from-violet-400/70 via-indigo-500/45 to-blue-300/20' },
          { label: 'Total Value', value: total.toFixed(0), sub: 'AED', border: 'border-emerald-300/25', gradient: 'from-emerald-400/80 via-teal-500/45 to-cyan-300/20' },
        ]}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-white/50"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading portal...</div>
      ) : (
        <PortalTransactionTable transactions={transactions} emptyText="No transactions found for your mobile number." />
      )}
    </div>
  );
}