import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Users, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const money = (value) => `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`;

export default function PendingGovernmentFeesTable() {
  const navigate = useNavigate();

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 1000),
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => base44.entities.Vendor.list('name', 500),
  });

  const topCustomers = useMemo(() => {
    const grouped = new Map();

    transactions.forEach((tx) => {
      if (!tx.customer_name || tx.is_muted || tx.transaction_type === 'GOVT_FEE_DEDUCTION') return;
      const current = grouped.get(tx.customer_name) || { name: tx.customer_name, mobile: tx.mobile || '', emirates_id: tx.emirates_id || '', total: 0, count: 0 };
      current.total += Number(tx.received || tx.service_amount || 0);
      current.count += 1;
      if (!current.emirates_id && tx.emirates_id) current.emirates_id = tx.emirates_id;
      if (!current.mobile && tx.mobile) current.mobile = tx.mobile;
      grouped.set(tx.customer_name, current);
    });

    return Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [transactions]);

  const vendorRows = useMemo(() => {
    const pendingByVendor = new Map();

    transactions.forEach((tx) => {
      let vendorList = Array.isArray(tx.vendors) ? tx.vendors : [];
      if (typeof tx.vendors === 'string') {
        try { vendorList = JSON.parse(tx.vendors); } catch { vendorList = []; }
      }

      vendorList
        .filter((vendor) => vendor?.name && vendor.status === 'Pending')
        .forEach((vendor) => {
          pendingByVendor.set(vendor.name, (pendingByVendor.get(vendor.name) || 0) + Number(vendor.cost || 0));
        });

      if (tx.vendor_name && tx.vendor_payment_status !== 'Paid' && Number(tx.vendor_expense || 0) > 0) {
        pendingByVendor.set(tx.vendor_name, (pendingByVendor.get(tx.vendor_name) || 0) + Number(tx.vendor_expense || 0));
      }
    });

    return vendors
      .map((vendor) => ({
        id: vendor.id,
        name: vendor.name,
        balance: pendingByVendor.get(vendor.name) || 0,
        paid: Number(vendor.total_paid_amount || 0),
      }))
      .filter((vendor) => vendor.balance > 0)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 6);
  }, [vendors, transactions]);

  const vendorTotalBalance = vendorRows.reduce((sum, vendor) => sum + vendor.balance, 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <div className="rounded-[1.65rem] bg-[#111827]/70 border border-white/10 p-5 lg:p-6 shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#F9FAFB]">Top Customers List</h2>
            <p className="text-sm text-[#9CA3AF]">Highest value customers by total transactions</p>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-[#06B6D4]/10 flex items-center justify-center text-[#06B6D4]">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="space-y-3">
          {topCustomers.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#9CA3AF]">No customer records found.</p>
          ) : topCustomers.map((customer, index) => (
            <button
              key={customer.name}
              onClick={() => navigate(`/customer?${customer.emirates_id ? `eid=${encodeURIComponent(customer.emirates_id)}` : `name=${encodeURIComponent(customer.name)}`}`)}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#0B1120]/65 px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-[#06B6D4]/40 hover:bg-[#0B1120] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#06B6D4]/10 text-xs font-bold text-[#06B6D4]">#{index + 1}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#F9FAFB]">{customer.name}</p>
                  <p className="text-xs text-[#9CA3AF]">{customer.count} transactions{customer.mobile ? ` · ${customer.mobile}` : ''}</p>
                </div>
              </div>
              <p className="shrink-0 text-sm font-bold font-mono text-[#10B981]">{money(customer.total)}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[1.65rem] bg-[#111827]/70 border border-white/10 p-5 lg:p-6 shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#F9FAFB]">Vendors Total Balance</h2>
            <p className="text-sm text-[#9CA3AF]">Outstanding vendor balances</p>
          </div>
          <div className="rounded-full bg-[#EF4444]/10 border border-[#EF4444]/20 px-4 py-2 text-sm font-bold text-[#EF4444]">
            {money(vendorTotalBalance)}
          </div>
        </div>

        <div className="space-y-3">
          {vendorRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#9CA3AF]">No vendor balances found.</p>
          ) : vendorRows.map((vendor) => (
            <div key={vendor.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#0B1120]/65 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-8 w-8 rounded-full bg-[#F59E0B]/10 flex items-center justify-center text-[#F59E0B]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#F9FAFB]">{vendor.name}</p>
                  <p className="text-xs text-[#9CA3AF]">Paid: {money(vendor.paid)}</p>
                </div>
              </div>
              <p className="shrink-0 text-sm font-bold font-mono text-[#EF4444]">{money(vendor.balance)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}