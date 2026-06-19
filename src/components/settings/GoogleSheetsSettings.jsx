import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, Table2, CheckCircle2, XCircle, Loader2, ExternalLink, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

const CONNECTOR_ID = '6a01f9040002e1bf141f821e';

// Persist sheet_id per user in localStorage
const SHEET_KEY = 'dlts_google_sheet_id';

export default function GoogleSheetsSettings() {
  const { toast } = useToast();
  const [connected, setConnected]     = useState(false);
  const [loading, setLoading]         = useState(true);
  const [connecting, setConnecting]   = useState(false);
  const [sheetId, setSheetId]         = useState(() => localStorage.getItem(SHEET_KEY) || '');
  const [sheetIdInput, setSheetIdInput] = useState(() => localStorage.getItem(SHEET_KEY) || '');
  const [testLoading, setTestLoading] = useState(false);

  // Check connection by trying a lightweight API call
  const checkConnection = async () => {
    setLoading(true);
    try {
      // Try to list spreadsheets — if it works, we're connected
      const res = await base44.functions.invoke('syncToGoogleSheets', {
        transaction: { customer_name: '__ping__', auto_ref: '__ping__', received: 0, date: new Date().toISOString() },
        sheet_id: sheetId || 'ping',
      });
      // A 400 "Missing sheet_id" or sheets error means we ARE connected (token works)
      // An auth error means not connected
      setConnected(true);
    } catch {
      setConnected(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    base44.auth.isAuthenticated().then(async (authed) => {
      if (!authed) { setLoading(false); return; }
      await checkConnection();
    });
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
    const popup = window.open(url, '_blank');
    const timer = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(timer);
        checkConnection();
        setConnecting(false);
      }
    }, 500);
  };

  const handleDisconnect = async () => {
    await base44.connectors.disconnectAppUser(CONNECTOR_ID);
    setConnected(false);
    toast({ title: 'Google Sheets disconnected', duration: 3000 });
  };

  const handleSaveSheetId = () => {
    const id = sheetIdInput.trim();
    localStorage.setItem(SHEET_KEY, id);
    setSheetId(id);
    toast({ title: 'Sheet ID saved', duration: 2000 });
  };

  const handleTestSync = async () => {
    if (!sheetId) { toast({ title: 'Enter Sheet ID first', variant: 'destructive', duration: 2000 }); return; }
    setTestLoading(true);
    try {
      await base44.functions.invoke('syncToGoogleSheets', {
        transaction: {
          customer_name: 'TEST CUSTOMER',
          auto_ref: 'TXN-TEST-0001',
          received: 100,
          deducted: 0,
          govt_fee_status: 'None',
          status: 'Paid',
          payment_mode: 'Cash',
          service_display: 'Test Service',
          staff: 'Test Staff',
          walk_in_type: 'walkin',
          notes: 'Sync test row — safe to delete',
          emirates_id: '784-0000-0000000-0',
          mobile: '0500000000',
          date: new Date().toISOString(),
        },
        sheet_id: sheetId,
      });
      toast({ title: '✅ Test row synced to Google Sheet!', duration: 3000 });
    } catch (e) {
      toast({ title: `Sync failed: ${e.message}`, variant: 'destructive', duration: 4000 });
    }
    setTestLoading(false);
  };

  // Extract sheet ID from a full Google Sheets URL if pasted
  const parseSheetUrl = (val) => {
    const match = val.match(/\/spreadsheets\/d\/([\w-]+)/);
    return match ? match[1] : val;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <Table2 className="w-4 h-4 text-emerald-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Google Sheets Sync</h3>
          <p className="text-[11px] text-slate-500">Auto-sync transactions to your Google Sheet</p>
        </div>
        {!loading && (
          <div className={cn(
            'ml-auto flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full border',
            connected
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : 'bg-red-500/10 text-red-400 border-red-500/30'
          )}>
            {connected ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            {connected ? 'Connected' : 'Not Connected'}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-3">
          <Loader2 className="w-4 h-4 animate-spin" /> Checking connection...
        </div>
      ) : !connected ? (
        <Button
          onClick={handleConnect}
          disabled={connecting}
          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
        >
          {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Table2 className="w-4 h-4" />}
          Connect Google Account
        </Button>
      ) : (
        <>
          {/* Sheet ID input */}
          <div className="space-y-2">
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Target Spreadsheet ID or URL
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="Paste Google Sheet ID or full URL..."
                value={sheetIdInput}
                onChange={e => setSheetIdInput(parseSheetUrl(e.target.value))}
                className="flex-1 bg-[#0A1628] border-[#2D3748] text-white text-sm font-mono"
              />
              <Button onClick={handleSaveSheetId} variant="outline" className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                Save
              </Button>
            </div>
            {sheetId && (
              <p className="text-[10px] text-slate-500 font-mono break-all">
                Active: {sheetId}
              </p>
            )}
            <p className="text-[10px] text-slate-600">
              Open your Google Sheet → copy from the URL: .../spreadsheets/d/<strong className="text-slate-400">SHEET_ID</strong>/edit
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleTestSync}
              disabled={testLoading || !sheetId}
              variant="outline"
              className="gap-2 border-blue-500/40 text-blue-400 hover:bg-blue-500/10 text-xs"
            >
              {testLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Test Sync
            </Button>
            <Button
              onClick={() => window.open(`https://docs.google.com/spreadsheets/d/${sheetId}`, '_blank')}
              disabled={!sheetId}
              variant="outline"
              className="gap-2 border-slate-500/40 text-slate-400 hover:bg-slate-500/10 text-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open Sheet
            </Button>
            <Button
              onClick={handleDisconnect}
              variant="outline"
              className="gap-2 border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs ml-auto"
            >
              <XCircle className="w-3.5 h-3.5" /> Disconnect
            </Button>
          </div>

          {/* Column legend */}
          <div className="rounded-lg border border-[#2D3748] bg-[#0A1628] p-3">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Synced Columns (A→O)</p>
            <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-[10px] text-slate-500">
              {['A: Date','B: Customer Name','C: Service','D: Staff','E: Source','F: Received','G: Govt Fees','H: Deposit/Transfer','I: Bank Balance','J: TXN Ref','K: Status','L: Payment Mode','M: Notes','N: Emirates ID','O: Mobile'].map(col => (
                <span key={col}>{col}</span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}