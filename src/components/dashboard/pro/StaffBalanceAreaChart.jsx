import React, { useMemo, useState } from 'react';
import moment from 'moment';
import { X } from 'lucide-react';

const money = (value) => `${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`;

const getCollected = (tx) => {
  const splitTotal = ['cash_amount', 'bank_amount', 'card_amount', 'online_amount', 'cheque_amount', 'other_amount']
    .reduce((sum, key) => sum + Number(tx[key] || 0), 0);
  return splitTotal || Number(tx.partial_amount || tx.received || 0);
};

const getDeductions = (tx) => [
  'deducted', 'vendor_expense', 'medical_fee', 'courier_fee', 'external_expense', 'service_expense',
].reduce((sum, key) => sum + Number(tx[key] || 0), 0);

export default function StaffBalanceAreaChart({ transactions = [] }) {
  const [startDate, setStartDate] = useState(moment().format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState(moment().format('YYYY-MM-DD'));
  const [staffFilter, setStaffFilter] = useState('all');
  const [drillDown, setDrillDown] = useState(null); // { staff, date }

  // All rows grouped by date+staff within date range (no staff filter yet)
  const allRows = useMemo(() => {
    const grouped = new Map();
    transactions.forEach((tx) => {
      const txDate = moment(tx.date || tx.created_date);
      if (!txDate.isValid()) return;
      if (txDate.isBefore(moment(startDate), 'day') || txDate.isAfter(moment(endDate), 'day')) return;
      const dateKey = txDate.format('YYYY-MM-DD');
      const staff = tx.staff || 'Unassigned';
      const key = `${dateKey}-${staff}`;
      const collected = getCollected(tx);
      const deductions = getDeductions(tx);
      const pending = Number(tx.pending_amount || 0);
      const profit = Number(tx.profit ?? (collected - deductions));
      const current = grouped.get(key) || { date: dateKey, staff, collected: 0, deductions: 0, profit: 0, pending: 0, count: 0 };
      current.collected += collected;
      current.deductions += deductions;
      current.profit += profit;
      current.pending += pending;
      current.count += 1;
      grouped.set(key, current);
    });
    return Array.from(grouped.values()).sort((a, b) => `${b.date}${b.staff}`.localeCompare(`${a.date}${a.staff}`));
  }, [transactions, startDate, endDate]);

  // Unique staff names for dropdown
  const staffOptions = useMemo(() => {
    const names = [...new Set(allRows.map(r => r.staff))].sort();
    return names;
  }, [allRows]);

  // Filtered rows (by staff)
  const rows = useMemo(() => {
    if (staffFilter === 'all') return allRows;
    return allRows.filter(r => r.staff === staffFilter);
  }, [allRows, staffFilter]);

  // Totals from filtered rows (drive both summary cards and footer)
  const totals = useMemo(() => rows.reduce((sum, row) => ({
    collected: sum.collected + row.collected,
    deductions: sum.deductions + row.deductions,
    profit: sum.profit + row.profit,
    pending: sum.pending + row.pending,
    count: sum.count + row.count,
  }), { collected: 0, deductions: 0, profit: 0, pending: 0, count: 0 }), [rows]);

  const uniqueStaffCount = useMemo(() => new Set(rows.map(r => r.staff)).size, [rows]);

  // Drill-down transactions for selected staff+date
  const drillDownTxs = useMemo(() => {
    if (!drillDown) return [];
    return transactions.filter((tx) => {
      const txDate = moment(tx.date || tx.created_date);
      if (!txDate.isValid()) return false;
      return txDate.format('YYYY-MM-DD') === drillDown.date && (tx.staff || 'Unassigned') === drillDown.staff;
    });
  }, [drillDown, transactions]);

  const drillDownTotals = useMemo(() => drillDownTxs.reduce((sum, tx) => {
    const collected = getCollected(tx);
    const deductions = getDeductions(tx);
    return {
      collected: sum.collected + collected,
      deductions: sum.deductions + deductions,
      profit: sum.profit + Number(tx.profit ?? (collected - deductions)),
      pending: sum.pending + Number(tx.pending_amount || 0),
      count: sum.count + 1,
    };
  }, { collected: 0, deductions: 0, profit: 0, pending: 0, count: 0 }), [drillDownTxs]);

  return (
    <div className="rounded-[1.65rem] bg-[#111827]/70 border border-white/10 p-5 lg:p-6 shadow-[0_18px_45px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
      {/* Header + Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between mb-5">
        <div>
          <h2 className="text-lg font-bold text-[#F9FAFB]">Staff Payment Records</h2>
          <p className="text-sm text-[#9CA3AF]">Datewise collected payments, deductions, profit, pending amounts and transaction counts</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4]"
          />
          <button
            type="button"
            onClick={() => { const today = moment().format('YYYY-MM-DD'); setStartDate(today); setEndDate(today); }}
            className="h-9 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-[#F9FAFB] hover:bg-white/10 transition-colors"
          >
            Today
          </button>
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0B1120] px-3 text-xs text-[#F9FAFB] outline-none focus:border-[#06B6D4] cursor-pointer"
          >
            <option value="all">All Staff</option>
            {staffOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Summary Cards — driven by filtered rows */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <div className="rounded-xl bg-[#0B1120] border border-white/5 p-3"><p className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">Collected</p><p className="mt-1 font-bold text-[#10B981]">{money(totals.collected)}</p></div>
        <div className="rounded-xl bg-[#0B1120] border border-white/5 p-3"><p className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">Deductions</p><p className="mt-1 font-bold text-[#F59E0B]">{money(totals.deductions)}</p></div>
        <div className="rounded-xl bg-[#0B1120] border border-white/5 p-3"><p className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">Profit</p><p className="mt-1 font-bold text-[#06B6D4]">{money(totals.profit)}</p></div>
        <div className="rounded-xl bg-[#0B1120] border border-white/5 p-3"><p className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">Pending</p><p className="mt-1 font-bold text-[#EF4444]">{money(totals.pending)}</p></div>
        <div className="rounded-xl bg-[#0B1120] border border-white/5 p-3"><p className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">Transactions</p><p className="mt-1 font-bold text-[#F9FAFB]">{totals.count}</p></div>
      </div>

      {/* Table */}
      <div className="overflow-auto rounded-xl border border-white/5 bg-[#0B1120]/55 max-h-[320px]">
        <table className="w-full min-w-[780px] text-sm">
          <thead className="sticky top-0 bg-[#0B1120] text-[#9CA3AF] z-10">
            <tr>
              {['Date', 'Staff', 'Collected', 'Deductions', 'Profit', 'Pending', 'TX Count'].map((head) => (
                <th key={head} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.length === 0 ? (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-[#9CA3AF]">No staff payment records found for this date range.</td></tr>
            ) : rows.map((row) => (
              <tr key={`${row.date}-${row.staff}`} className="hover:bg-white/[0.03]">
                <td className="px-4 py-3 text-[#D1D5DB]">{moment(row.date).format('DD MMM YYYY')}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setDrillDown({ staff: row.staff, date: row.date })}
                    className="font-semibold text-[#F9FAFB] hover:text-[#06B6D4] hover:underline cursor-pointer transition-colors"
                  >
                    {row.staff}
                  </button>
                </td>
                <td className="px-4 py-3 text-[#10B981]">{money(row.collected)}</td>
                <td className="px-4 py-3 text-[#F59E0B]">{money(row.deductions)}</td>
                <td className="px-4 py-3 text-[#06B6D4]">{money(row.profit)}</td>
                <td className="px-4 py-3 text-[#EF4444]">{money(row.pending)}</td>
                <td className="px-4 py-3 text-[#F9FAFB]">{row.count}</td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-white/10 bg-white/[0.06]">
                <td className="px-4 py-3">
                  <p className="text-[11px] font-black text-[#F9FAFB] uppercase tracking-wider">TOTAL</p>
                  <p className="text-[9px] text-[#6B7280] mt-0.5">Filtered totals</p>
                </td>
                <td className="px-4 py-3 text-[11px] font-bold text-[#9CA3AF]">{uniqueStaffCount} staff</td>
                <td className="px-4 py-3 font-bold text-[#10B981]">{money(totals.collected)}</td>
                <td className="px-4 py-3 font-bold text-[#F59E0B]">{money(totals.deductions)}</td>
                <td className="px-4 py-3 font-bold text-[#06B6D4]">{money(totals.profit)}</td>
                <td className="px-4 py-3 font-bold text-[#EF4444]">{money(totals.pending)}</td>
                <td className="px-4 py-3 font-bold text-[#F9FAFB]">{totals.count}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Drill-down Modal */}
      {drillDown && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDrillDown(null)}>
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-[#0d1424] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
              <div>
                <h3 className="text-sm font-black text-white">{drillDown.staff}</h3>
                <p className="text-[10px] text-white/40 mt-0.5">{moment(drillDown.date).format('DD MMM YYYY')} · {drillDownTxs.length} transactions</p>
              </div>
              <button onClick={() => setDrillDown(null)} className="text-white/40 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Table */}
            <div className="overflow-auto flex-1">
              <table className="w-full text-sm border-collapse min-w-[680px]">
                <thead className="sticky top-0 bg-[#070b18] z-10">
                  <tr className="border-b border-white/10">
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase text-white/40 tracking-wider">TXN #</th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase text-white/40 tracking-wider">Time</th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase text-white/40 tracking-wider">Customer / Service</th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase text-white/40 tracking-wider">Mode</th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase text-white/40 tracking-wider">Status</th>
                    <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase text-[#10B981]/70 tracking-wider">Collected</th>
                    <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase text-[#F59E0B]/70 tracking-wider">Deductions</th>
                    <th className="px-3 py-2.5 text-right text-[10px] font-bold uppercase text-[#06B6D4]/70 tracking-wider">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {drillDownTxs.length === 0 ? (
                    <tr><td colSpan="8" className="px-4 py-8 text-center text-white/30 text-xs">No transactions found.</td></tr>
                  ) : drillDownTxs.map((tx, i) => {
                    const collected = getCollected(tx);
                    const deductions = getDeductions(tx);
                    const profit = Number(tx.profit ?? (collected - deductions));
                    return (
                      <tr key={tx.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 font-mono text-[10px] text-[#06B6D4] font-bold">{tx.auto_ref || '—'}</td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-white/40 whitespace-nowrap">{moment(tx.date || tx.created_date).format('HH:mm')}</td>
                        <td className="px-3 py-2.5 max-w-[200px]">
                          <div className="text-xs font-semibold text-white/90 truncate">{tx.customer_name || '—'}</div>
                          <div className="text-[9px] text-white/35 truncate">{tx.service_display || tx.service_type || ''}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-[10px] px-2 py-0.5 rounded border bg-white/5 text-white/50 border-white/10">{tx.payment_mode || '—'}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${
                            tx.status === 'Paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                            tx.status === 'Pending' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                            'bg-white/5 text-white/40 border-white/10'
                          }`}>{tx.status || '—'}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs text-[#10B981]">{collected.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs text-[#F59E0B]">{deductions > 0 ? deductions.toFixed(2) : '—'}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs text-[#06B6D4]">{profit.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-white/10 bg-white/[0.05]">
                    <td colSpan={5} className="px-3 py-2.5 text-[10px] font-black text-white/50 uppercase tracking-wider">Totals</td>
                    <td className="px-3 py-2.5 text-right font-bold font-mono text-[#10B981] text-xs">{drillDownTotals.collected.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-bold font-mono text-[#F59E0B] text-xs">{drillDownTotals.deductions.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-bold font-mono text-[#06B6D4] text-xs">{drillDownTotals.profit.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}