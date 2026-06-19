import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import GoogleSheetsSettings from '@/components/settings/GoogleSheetsSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table2, RefreshCw, Loader2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';

const SHEET_KEY = 'dlts_google_sheet_id';

export default function GoogleSheets() {
  const { toast } = useToast();
  const [date, setDate] = useState(moment().format('YYYY-MM-DD'));
  const [syncing, setSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState({}); // txId -> 'ok' | 'error'

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  const sheetId = localStorage.getItem(SHEET_KEY) || '';

  const dayTx = useMemo(() =>
    transactions
      .filter(t => t.transaction_type !== 'GOVT_FEE_DEDUCTION')
      .filter(t => moment(t.date || t.created_date).format('YYYY-MM-DD') === date)
      .filter(t => !['Cancelled', 'Refunded'].includes(t.status))
      .sort((a, b) => moment(a.date || a.created_date).valueOf() - moment(b.date || b.created_date).valueOf()),
    [transactions, date]
  );

  const syncOne = async (tx) => {
    const res = await base44.functions.invoke('syncToGoogleSheets', {
      transaction: tx,
      sheet_id: sheetId,
    });
    return res.data;
  };

  const handleSyncAll = async () => {
    if (!sheetId) { toast({ title: 'Set your Sheet ID in settings first', variant: 'destructive', duration: 3000 }); return; }
    setSyncing(true);
    const results = {};
    for (const tx of dayTx) {
      try {
        await syncOne(tx);
        results[tx.id] = 'ok';
      } catch {
        results[tx.id] = 'error';
      }
    }
    setSyncResults(results);
    setSyncing(false);
    const ok = Object.values(results).filter(v => v === 'ok').length;
    toast({ title: `✅ Synced ${ok}/${dayTx.length} rows to Google Sheet`, duration: 3000 });
  };

  const handleSyncOne = async (tx) => {
    if (!sheetId) { toast({ title: 'Set your Sheet ID first', variant: 'destructive', duration: 2000 }); return; }
    setSyncResults(r => ({ ...r, [tx.id]: 'loading' }));
    try {
      await syncOne(tx);
      setSyncResults(r => ({ ...r, [tx.id]: 'ok' }));
      toast({ title: `Synced ${tx.customer_name}`, duration: 2000 });
    } catch (e) {
      setSyncResults(r => ({ ...r, [tx.id]: 'error' }));
      toast({ title: `Failed: ${e.message}`, variant: 'destructive', duration: 3000 });
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <Table2 className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Google Sheets Sync</h1>
          <p className="text-xs text-muted-foreground">Connect your account and sync transactions to a spreadsheet</p>
        </div>
      </div>

      {/* Settings card */}
      <div className="rounded-xl border border-border bg-card p-5">
        <GoogleSheetsSettings />
      </div>

      {/* Daily sync */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-white">Sync Daily Transactions</h2>
            <p className="text-xs text-muted-foreground">Select a date and push transactions to your sheet</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-40 bg-[#0A1628] border-[#2D3748] text-white"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDate(moment().format('YYYY-MM-DD'))}
            >Today</Button>
            <Button
              onClick={handleSyncAll}
              disabled={syncing || dayTx.length === 0 || !sheetId}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              {syncing
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Syncing...</>
                : <><RefreshCw className="w-4 h-4" /> Sync All ({dayTx.length})</>
              }
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading...
          </div>
        ) : dayTx.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
            <Table2 className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">No transactions on {moment(date).format('MMMM D, YYYY')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/30 border-b border-border text-xs text-muted-foreground">
                  <th className="px-3 py-2 text-left">TXN Ref</th>
                  <th className="px-3 py-2 text-left">Customer</th>
                  <th className="px-3 py-2 text-left">Service</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-center">Sync</th>
                </tr>
              </thead>
              <tbody>
                {dayTx.map(tx => {
                  const status = syncResults[tx.id];
                  return (
                    <tr key={tx.id} className="border-b border-border/50 hover:bg-muted/10">
                      <td className="px-3 py-2 font-mono text-xs text-primary">{tx.auto_ref || '—'}</td>
                      <td className="px-3 py-2 font-semibold text-sm">{tx.customer_name}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{tx.service_display || tx.service_type || '—'}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400">
                        {(tx.status === 'Partial' ? tx.partial_amount : tx.received || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2">
                        <span className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                          tx.status === 'Paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                          tx.status === 'Pending' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                          'bg-muted text-muted-foreground border-border'
                        )}>{tx.status}</span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        {status === 'loading' ? (
                          <Loader2 className="w-4 h-4 animate-spin mx-auto text-slate-400" />
                        ) : status === 'ok' ? (
                          <CheckCircle2 className="w-4 h-4 mx-auto text-emerald-400" />
                        ) : status === 'error' ? (
                          <XCircle className="w-4 h-4 mx-auto text-red-400" />
                        ) : (
                          <button
                            onClick={() => handleSyncOne(tx)}
                            disabled={!sheetId}
                            className="text-[10px] font-semibold px-2 py-1 rounded border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40 transition-all"
                          >
                            Sync
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Info */}
      {!sheetId && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3">
          <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-400">
            Connect your Google account and set your Sheet ID above before syncing.
          </p>
        </div>
      )}
    </div>
  );
}