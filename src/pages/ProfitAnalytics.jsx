import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, DollarSign, Percent } from 'lucide-react';
import moment from 'moment';

export default function ProfitAnalytics() {
  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-date', 1000),
  });

  // Group by month
  const monthlyMap = {};
  transactions
    .filter(t => ['Paid', 'Partial'].includes(t.status))
    .forEach(t => {
      const month = moment(t.date).format('MMM YYYY');
      if (!monthlyMap[month]) {
        monthlyMap[month] = { month, received: 0, fees: 0, profit: 0, count: 0 };
      }
      monthlyMap[month].received += t.received || 0;
      monthlyMap[month].fees += t.deducted || 0;
      monthlyMap[month].profit += t.profit || 0;
      monthlyMap[month].count += 1;
    });

  const monthlyData = Object.values(monthlyMap)
    .sort((a, b) => moment(a.month, 'MMM YYYY') - moment(b.month, 'MMM YYYY'))
    .slice(-12)
    .map(m => ({
      ...m,
      received: parseFloat(m.received.toFixed(2)),
      fees: parseFloat(m.fees.toFixed(2)),
      profit: parseFloat(m.profit.toFixed(2)),
      margin: m.received > 0 ? parseFloat(((m.profit / m.received) * 100).toFixed(1)) : 0,
    }));

  // Group by service
  const serviceMap = {};
  transactions
    .filter(t => ['Paid', 'Partial'].includes(t.status) && t.service_display)
    .forEach(t => {
      const key = t.service_display;
      if (!serviceMap[key]) serviceMap[key] = { service: key, received: 0, fees: 0, profit: 0, count: 0 };
      serviceMap[key].received += t.received || 0;
      serviceMap[key].fees += t.deducted || 0;
      serviceMap[key].profit += t.profit || 0;
      serviceMap[key].count += 1;
    });

  const serviceData = Object.values(serviceMap)
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 10)
    .map(s => ({
      ...s,
      received: parseFloat(s.received.toFixed(2)),
      profit: parseFloat(s.profit.toFixed(2)),
      margin: s.received > 0 ? parseFloat(((s.profit / s.received) * 100).toFixed(1)) : 0,
    }));

  const totalReceived = monthlyData.reduce((s, m) => s + m.received, 0);
  const totalFees = monthlyData.reduce((s, m) => s + m.fees, 0);
  const totalProfit = monthlyData.reduce((s, m) => s + m.profit, 0);
  const avgMargin = totalReceived > 0 ? ((totalProfit / totalReceived) * 100).toFixed(1) : 0;

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading analytics...</div>;

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profit Analytics</h1>
        <p className="text-sm text-muted-foreground">Monthly profit margins and service performance</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Received', value: `${totalReceived.toFixed(2)} AED`, icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
          { label: 'Total Govt Fees', value: `${totalFees.toFixed(2)} AED`, icon: TrendingDown, color: 'text-red-500', bg: 'bg-red-50 border-red-200' },
          { label: 'Total Profit', value: `${totalProfit.toFixed(2)} AED`, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Avg Margin', value: `${avgMargin}%`, icon: Percent, color: 'text-violet-600', bg: 'bg-violet-50 border-violet-200' },
        ].map(card => (
          <div key={card.label} className={`rounded-xl border p-4 ${card.bg}`}>
            <div className="flex items-center gap-2 mb-1">
              <card.icon className={`w-4 h-4 ${card.color}`} />
              <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">{card.label}</p>
            </div>
            <p className={`text-xl font-bold font-mono ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Monthly Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Monthly: Received vs Fees vs Profit</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `${v.toFixed(2)} AED`} />
              <Legend />
              <Bar dataKey="received" name="Received" fill="hsl(var(--chart-2))" radius={[3, 3, 0, 0]} />
              <Bar dataKey="fees" name="Govt Fees" fill="hsl(var(--chart-5))" radius={[3, 3, 0, 0]} />
              <Bar dataKey="profit" name="Profit" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Margin Trend */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Profit Margin % Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit="%" />
              <Tooltip formatter={(v) => `${v}%`} />
              <Line type="monotone" dataKey="margin" name="Margin %" stroke="hsl(var(--chart-4))" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top Services */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top Services by Profit</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {serviceData.map((s, i) => (
              <div key={s.service} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">#{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.service}</p>
                    <p className="text-[11px] text-muted-foreground">{s.count} transactions · {s.received.toFixed(2)} AED received</p>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-bold text-emerald-600 font-mono">{s.profit.toFixed(2)} AED</p>
                  <Badge variant="secondary" className="text-[10px]">{s.margin}% margin</Badge>
                </div>
              </div>
            ))}
            {serviceData.length === 0 && <p className="text-center text-muted-foreground py-8">No data yet</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}