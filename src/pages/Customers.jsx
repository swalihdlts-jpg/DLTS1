import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, Users, MessageCircle, Phone, CreditCard, TrendingUp, Calendar, Star, ChevronRight, X } from 'lucide-react';
import moment from 'moment';

const STATUS_COLORS = {
  Paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/20',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/20',
  Partial: 'bg-blue-500/15 text-blue-300 border-blue-500/20',
  Advance: 'bg-orange-500/15 text-orange-300 border-orange-500/20',
  Cancelled: 'bg-red-500/15 text-red-300 border-red-500/20',
  Refunded: 'bg-purple-500/15 text-purple-300 border-purple-500/20',
};

function maskMobile(mobile) {
  if (!mobile) return 'N/A';
  const str = String(mobile);
  if (str.length <= 4) return str;
  return str.slice(0, 2) + '*'.repeat(str.length - 4) + str.slice(-2);
}

export default function Customers() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selected, setSelected] = useState(null);

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  // Group by customer
  const customerMap = {};
  transactions
    .filter(tx => isAdmin || tx.staff === user?.full_name || tx.created_by === user?.email)
    .forEach(tx => {
    const key = tx.emirates_id || tx.customer_name;
    if (!customerMap[key]) {
      customerMap[key] = {
        name: tx.customer_name,
        eid: tx.emirates_id,
        mobile: tx.mobile,
        transactions: [],
        totalSpent: 0,
        lastDate: null,
        category: tx.service_display?.toLowerCase().includes('driving') ? 'Driving License' : tx.service_display?.toLowerCase().includes('visa') ? 'Visa' : tx.service_display?.toLowerCase().includes('trade') ? 'Trade License' : tx.service_display?.toLowerCase().includes('heavy') ? 'Heavy Machinery Training' : tx.walk_in_type === 'walkin' ? 'Walk-in' : 'Regular',
      };
    }
    customerMap[key].transactions.push(tx);
    customerMap[key].totalSpent += (tx.received || 0);
    if (tx.mobile) customerMap[key].mobile = tx.mobile;
    const txDate = tx.date ? new Date(tx.date) : null;
    if (txDate && (!customerMap[key].lastDate || txDate > customerMap[key].lastDate)) {
      customerMap[key].lastDate = txDate;
    }
  });

  const customers = Object.values(customerMap)
    .filter(c => categoryFilter === 'all' || c.category === categoryFilter)
    .filter(c => !search || [c.name, c.eid, c.mobile].some(f => f?.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => b.totalSpent - a.totalSpent);

  const selectedCustomer = selected ? customerMap[selected] : null;

  // Stats
  const totalCustomers = Object.keys(customerMap).length;
  const totalRevenue = Object.values(customerMap).reduce((s, c) => s + c.totalSpent, 0);
  const avgSpend = totalCustomers ? totalRevenue / totalCustomers : 0;
  const topCustomer = customers[0];

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Customers</h1>
          <p className="text-sm text-white/40">{customers.length} of {totalCustomers} customers shown</p>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border/50 bg-card p-3">
          <p className="text-[10px] text-white/40 uppercase tracking-wide">Total Customers</p>
          <p className="text-xl font-bold text-white mt-0.5">{totalCustomers}</p>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-3">
          <p className="text-[10px] text-white/40 uppercase tracking-wide">Total Revenue</p>
          <p className="text-xl font-bold text-emerald-400 mt-0.5 font-mono">{totalRevenue.toFixed(0)} AED</p>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-3">
          <p className="text-[10px] text-white/40 uppercase tracking-wide">Avg Spend</p>
          <p className="text-xl font-bold text-blue-400 mt-0.5 font-mono">{avgSpend.toFixed(0)} AED</p>
        </div>
        <div className="rounded-xl border border-border/50 bg-card p-3">
          <p className="text-[10px] text-white/40 uppercase tracking-wide">Top Customer</p>
          <p className="text-sm font-bold text-amber-300 mt-0.5 truncate">{topCustomer?.name || '—'}</p>
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
        <Input
          placeholder="Search by name, Emirates ID, or mobile..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9 max-w-md"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="sm:w-56"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            {['all', 'Regular', 'Walk-in', 'Driving License', 'Visa', 'Trade License', 'Heavy Machinery Training'].map(cat => <SelectItem key={cat} value={cat}>{cat === 'all' ? 'All Customers' : cat}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        {/* Customer List */}
        <div className="lg:col-span-2 space-y-1.5 max-h-[640px] overflow-y-auto pr-1">
          {customers.map((c, idx) => (
            <button
              key={c.eid || c.name}
              onClick={() => setSelected(c.eid || c.name)}
              className={`w-full text-left rounded-xl border transition-all px-3.5 py-3 flex items-center gap-3 group ${
                selected === (c.eid || c.name)
                  ? 'border-primary/50 bg-primary/10 ring-1 ring-primary/30'
                  : 'border-border/40 bg-card hover:border-border/70 hover:bg-card/80'
              }`}
            >
              {/* Rank badge */}
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                idx === 0 ? 'bg-amber-500/20 text-amber-300' :
                idx === 1 ? 'bg-slate-400/15 text-slate-300' :
                idx === 2 ? 'bg-orange-600/15 text-orange-400' :
                'bg-white/5 text-white/30'
              }`}>
                {idx < 3 ? <Star className="w-3.5 h-3.5" /> : idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{c.name?.toUpperCase()}</p>
                <p className="text-[10px] text-white/40 font-mono truncate">{c.eid || 'No EID'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-bold text-emerald-400 font-mono">{c.totalSpent.toFixed(0)}</p>
                <p className="text-[10px] text-white/30">{c.transactions.length} tx</p>
              </div>
              <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-white/50 transition-colors shrink-0" />
            </button>
          ))}
          {customers.length === 0 && (
            <div className="flex flex-col items-center py-16 text-white/30">
              <Users className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm">No customers found</p>
            </div>
          )}
        </div>

        {/* Customer Detail */}
        <div className="lg:col-span-3">
          {selectedCustomer ? (
            <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
              {/* Detail Header */}
              <div className="px-5 py-4 border-b border-border/50 bg-gradient-to-r from-primary/10 to-transparent">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-xl font-bold text-primary">
                      {selectedCustomer.name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white">{selectedCustomer.name?.toUpperCase()}</h2>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <CreditCard className="w-3 h-3 text-white/40" />
                        <span className="text-xs text-white/50 font-mono">{selectedCustomer.eid || 'No EID'}</span>
                        <Badge className="ml-2 bg-cyan-500/15 text-cyan-200 border-cyan-400/20 text-[10px]">{selectedCustomer.category}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {selectedCustomer.mobile && (
                      <Button size="sm" variant="outline" className="gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10" onClick={() => {
                        const msg = `Dear ${selectedCustomer.name}, thank you for choosing DLTS Office! How can we assist you today?`;
                        window.open(`https://wa.me/${selectedCustomer.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
                      }}>
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </Button>
                    )}
                  </div>
                </div>

                {/* Info row */}
                <div className="flex flex-wrap gap-3 mt-3">
                  <div className="flex items-center gap-1.5 text-xs text-white/50">
                    <Phone className="w-3 h-3" />
                    <span className="font-mono">{maskMobile(selectedCustomer.mobile)}</span>
                  </div>
                  {selectedCustomer.lastDate && (
                    <div className="flex items-center gap-1.5 text-xs text-white/50">
                      <Calendar className="w-3 h-3" />
                      <span>Last visit: {moment(selectedCustomer.lastDate).fromNow()}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-px bg-border/30">
                <div className="bg-card px-4 py-3 text-center">
                  <p className="text-[10px] text-white/40 uppercase tracking-wide">Total Spent</p>
                  <p className="text-xl font-bold text-emerald-400 font-mono">{selectedCustomer.totalSpent.toFixed(2)}</p>
                  <p className="text-[10px] text-white/30">AED</p>
                </div>
                <div className="bg-card px-4 py-3 text-center">
                  <p className="text-[10px] text-white/40 uppercase tracking-wide">Transactions</p>
                  <p className="text-xl font-bold text-white">{selectedCustomer.transactions.length}</p>
                  <p className="text-[10px] text-white/30">visits</p>
                </div>
                <div className="bg-card px-4 py-3 text-center">
                  <p className="text-[10px] text-white/40 uppercase tracking-wide">Avg/Visit</p>
                  <p className="text-xl font-bold text-blue-400 font-mono">
                    {selectedCustomer.transactions.length ? (selectedCustomer.totalSpent / selectedCustomer.transactions.length).toFixed(0) : '0'}
                  </p>
                  <p className="text-[10px] text-white/30">AED</p>
                </div>
              </div>

              {/* Transaction history */}
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-card/95 backdrop-blur z-10">
                    <TableRow className="border-border/30 hover:bg-transparent">
                      <TableHead className="text-[10px] text-white/40 uppercase tracking-wide">Date</TableHead>
                      <TableHead className="text-[10px] text-white/40 uppercase tracking-wide">Service</TableHead>
                      <TableHead className="text-[10px] text-white/40 uppercase tracking-wide">Staff</TableHead>
                      <TableHead className="text-[10px] text-white/40 uppercase tracking-wide text-right">Amount</TableHead>
                      <TableHead className="text-[10px] text-white/40 uppercase tracking-wide">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedCustomer.transactions
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map(tx => (
                        <TableRow key={tx.id} className="border-border/20 hover:bg-white/[0.02]">
                          <TableCell className="text-xs font-mono text-white/60">{moment(tx.date).format('DD MMM YY')}</TableCell>
                          <TableCell className="text-xs text-white/80 max-w-[120px] truncate">{tx.service_display || tx.service_type || '—'}</TableCell>
                          <TableCell className="text-xs text-white/50">{tx.staff || '—'}</TableCell>
                          <TableCell className="text-right font-mono text-sm font-semibold text-emerald-400">{(tx.received || 0).toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge className={`text-[10px] border ${STATUS_COLORS[tx.status] || 'bg-white/5 text-white/40'}`}>
                              {tx.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 rounded-xl border border-border/30 bg-card text-white/20">
              <Users className="w-12 h-12 mb-3 opacity-20" />
              <p className="text-sm">Select a customer to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}