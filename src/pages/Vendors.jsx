import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Plus, Pencil, Trash2, Store, Phone, Banknote, CheckCircle2, AlertTriangle, CreditCard, ChevronDown, Download, Camera, MessageCircle, Video, Star, Clock, User } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import moment from 'moment';

const emptyVendor = { name: '', contact_person: '', mobile: '', avatar_url: '', service: '', default_cost: 0, payment_cycle: 'Monthly', notes: '', is_active: true };

function VendorForm({ open, onOpenChange, editData, onSave }) {
  const [form, setForm] = useState(emptyVendor);
  const [uploading, setUploading] = useState(false);
  React.useEffect(() => {
    if (open) setForm(editData ? { ...emptyVendor, ...editData } : emptyVendor);
  }, [open, editData]);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const uploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set('avatar_url', file_url);
    setUploading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editData ? 'Edit Vendor' : 'New Vendor'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex justify-center">
            <label className="relative cursor-pointer">
              <div className="w-20 h-20 rounded-[1.5rem] bg-teal-500/15 border border-teal-300/20 flex items-center justify-center overflow-hidden">
                {form.avatar_url ? <img src={form.avatar_url} alt={form.name || 'Vendor'} className="w-full h-full object-cover" /> : uploading ? <div className="w-5 h-5 border-2 border-teal-200/30 border-t-teal-200 rounded-full animate-spin" /> : <Camera className="w-6 h-6 text-teal-200/60" />}
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={uploadAvatar} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Vendor / Company Name *</Label>
              <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Name" className="mt-1" />
            </div>
            <div>
              <Label>Contact Person</Label>
              <Input value={form.contact_person} onChange={e => set('contact_person', e.target.value)} placeholder="Contact" className="mt-1" />
            </div>
            <div>
              <Label>Mobile</Label>
              <Input value={form.mobile} onChange={e => set('mobile', e.target.value)} placeholder="+971..." className="mt-1" />
            </div>
            <div className="col-span-2">
              <Label>Service Provided</Label>
              <Input value={form.service} onChange={e => set('service', e.target.value)} placeholder="e.g. Typing, Translation..." className="mt-1" />
            </div>
            <div>
              <Label>Default Cost (AED)</Label>
              <Input type="number" min="0" value={form.default_cost} onChange={e => set('default_cost', parseFloat(e.target.value) || 0)} className="mt-1 font-mono" />
            </div>
            <div>
              <Label>Payment Cycle</Label>
              <Select value={form.payment_cycle} onValueChange={v => set('payment_cycle', v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Per Transaction', 'Weekly', 'Monthly', 'Quarterly'].map(p => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional notes..." className="mt-1" />
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={() => onSave(form)} disabled={!form.name.trim()}>Save Vendor</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PayVendorDialog({ open, onOpenChange, vendor, onPay }) {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('Bank');
  const [period, setPeriod] = useState(moment().format('MMMM YYYY'));
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (open && vendor) {
      setAmount(vendor.default_cost || '');
      setPeriod(moment().format('MMMM YYYY'));
      setNotes('');
    }
  }, [open, vendor]);

  const handle = () => {
    const val = parseFloat(amount);
    if (!val || val <= 0) return;
    onPay({ vendor_id: vendor.id, vendor_name: vendor.name, amount: val, payment_mode: mode, period_label: period, date: new Date().toISOString(), notes, clears_flags_before: new Date().toISOString() });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Pay Vendor — {vendor?.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-1">
          <div>
            <Label>Period / Label</Label>
            <Input value={period} onChange={e => setPeriod(e.target.value)} className="mt-1" placeholder="e.g. May 2026" />
          </div>
          <div>
            <Label>Amount (AED)</Label>
            <Input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 font-mono text-lg" />
          </div>
          <div>
            <Label>Payment Mode</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Cash">💵 Cash</SelectItem>
                <SelectItem value="Bank">🏦 Bank</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Notes</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Reference / notes..." className="mt-1" />
          </div>
          <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            ⚠ This will clear all pending vendor flags for <strong>{vendor?.name}</strong> on past transactions up to today.
          </p>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={handle} className="bg-emerald-600 hover:bg-emerald-700 text-white">Confirm Payment</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Vendors() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [payDialog, setPayDialog] = useState(null); // vendor being paid
  const [expandedPending, setExpandedPending] = useState({});

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => base44.entities.Vendor.list('-created_date', 100),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['vendorPayments'],
    queryFn: () => base44.entities.VendorPayment.list('-date', 200),
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  // Count pending vendor amounts automatically from saved transactions
  const vendorPendingMap = {};
  transactions.forEach(tx => {
    let matchedRows = [];
    if (tx.vendors) {
      let vList = tx.vendors;
      if (typeof vList === 'string') { try { vList = JSON.parse(vList); } catch { vList = []; } }
      if (!Array.isArray(vList)) vList = [];
      matchedRows = vList.filter(v => v.status === 'Pending' && v.name).map(v => ({
        name: v.name,
        amount: parseFloat(v.cost) || 0,
        txRef: tx.auto_ref || tx.reference_number || '—',
        customer: tx.customer_name || '—',
        service: tx.service_display || tx.service_type || '—',
        date: tx.date
      }));
    }
    if (matchedRows.length === 0 && tx.vendor_name && tx.vendor_payment_status !== 'Paid' && (parseFloat(tx.vendor_expense) || 0) > 0) {
      matchedRows = [{
        name: tx.vendor_name,
        amount: parseFloat(tx.vendor_expense) || 0,
        txRef: tx.auto_ref || tx.reference_number || '—',
        customer: tx.customer_name || '—',
        service: tx.service_display || tx.service_type || '—',
        date: tx.date
      }];
    }
    matchedRows.forEach(v => {
      if (!vendorPendingMap[v.name]) vendorPendingMap[v.name] = { count: 0, amount: 0, details: [] };
      vendorPendingMap[v.name].count++;
      vendorPendingMap[v.name].amount += v.amount;
      vendorPendingMap[v.name].details.push(v);
    });
  });

  const createVendor = useMutation({
    mutationFn: data => base44.entities.Vendor.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); toast({ title: 'Vendor created' }); setFormOpen(false); },
  });

  const updateVendor = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Vendor.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); toast({ title: 'Vendor updated' }); setFormOpen(false); },
  });

  const deleteVendor = useMutation({
    mutationFn: id => base44.entities.Vendor.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['vendors'] }); toast({ title: 'Vendor deleted' }); },
  });

  const payVendor = useMutation({
    mutationFn: async (data) => {
      await base44.functions.invoke('payVendorPayment', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorPayments'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['bankMovements'] });
      toast({ title: 'Vendor payment recorded', description: 'Payment transaction and balance deduction created.' });
      setPayDialog(null);
    },
  });

  const handleSave = (form) => {
    if (editData) updateVendor.mutate({ id: editData.id, data: form });
    else createVendor.mutate(form);
  };

  const lastPayment = (vendorId) => payments.filter(p => p.vendor_id === vendorId).sort((a, b) => new Date(b.date) - new Date(a.date))[0];

  const openVendorMessage = (vendor) => {
    const digits = String(vendor.mobile || '').replace(/\D/g, '');
    if (!digits) {
      toast({ title: 'No mobile number', description: 'Please add a mobile number for this vendor first.' });
      return;
    }
    const phone = digits.startsWith('971') ? digits : digits.startsWith('0') ? `971${digits.slice(1)}` : digits;
    window.open(`https://wa.me/${phone}`, '_blank');
  };

  const downloadPendingPdf = (vendor, pending) => {
    if (!pending?.details?.length) return;
    const rows = pending.details.map(item => `
      <tr>
        <td>${item.txRef}</td>
        <td>${moment(item.date).format('DD MMM YYYY')}</td>
        <td>${item.customer}</td>
        <td>${item.service}</td>
        <td style="text-align:right">${item.amount.toFixed(2)} AED</td>
      </tr>
    `).join('');
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>${vendor.name} Pending Payments</title>
      <style>
        body{font-family:Arial,sans-serif;padding:28px;color:#111827} h1{margin:0 0 6px} p{color:#6b7280;margin:0 0 18px} table{width:100%;border-collapse:collapse} th,td{border-bottom:1px solid #e5e7eb;padding:9px;font-size:12px;text-align:left} th{background:#f3f4f6;color:#374151} .total{margin-top:18px;text-align:right;font-weight:700;font-size:16px}
      </style></head><body>
        <h1>Pending Vendor Payments</h1><p>${vendor.name} · Generated ${moment().format('DD MMM YYYY')}</p>
        <table><thead><tr><th>TXN Ref</th><th>Date</th><th>Customer</th><th>Service</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="total">Total Pending: ${pending.amount.toFixed(2)} AED</div>
      </body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Vendors</h1>
          <p className="text-sm text-muted-foreground">Manage vendors and track payment cycles</p>
        </div>
        {isAdmin && <Button onClick={() => { setEditData(null); setFormOpen(true); }} className="gap-1.5">
          <Plus className="w-4 h-4" /> Add Vendor
        </Button>}
      </div>

      {/* Vendor Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {vendors.filter(v => v.is_active !== false).map(vendor => {
          const pending = vendorPendingMap[vendor.name];
          const last = lastPayment(vendor.id);
          return (
            <Card key={vendor.id} className={cn('overflow-hidden p-0 relative border-white/10 bg-gradient-to-b from-teal-950/90 via-slate-950 to-slate-950 shadow-2xl', pending ? 'border-red-400/30' : '')}>
              {pending && (
                <div className="absolute top-3 right-3">
                  <span className="text-red-400 text-lg animate-pulse">🚩</span>
                </div>
              )}
              <div className="relative min-h-[230px] rounded-b-[2rem] bg-gradient-to-br from-teal-700 via-teal-900 to-slate-950 p-5">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(45,212,191,0.35),transparent_45%)]" />
                <div className="relative flex justify-end gap-2">
                  <button type="button" onClick={() => openVendorMessage(vendor)} className="w-9 h-9 rounded-full bg-white/15 text-white/80 flex items-center justify-center hover:bg-emerald-500/30 hover:text-white transition" title="Message vendor">
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  {isAdmin && <button type="button" onClick={() => { setEditData(vendor); setFormOpen(true); }} className="w-9 h-9 rounded-full bg-white/15 text-white/80 flex items-center justify-center hover:bg-cyan-500/30 hover:text-white transition" title="Edit vendor">
                    <Pencil className="w-4 h-4" />
                  </button>}
                  {isAdmin && <button type="button" onClick={() => deleteVendor.mutate(vendor.id)} className="w-9 h-9 rounded-full bg-white/15 text-red-200 flex items-center justify-center hover:bg-red-500/30 hover:text-white transition" title="Delete vendor">
                    <Trash2 className="w-4 h-4" />
                  </button>}
                </div>
                <div className="relative mt-4 flex justify-center">
                  <div className="h-24 w-24 rounded-full overflow-hidden border-4 border-white/20 shadow-2xl bg-teal-100/10 flex items-center justify-center">
                    {vendor.avatar_url ? <img src={vendor.avatar_url} alt={vendor.name} className="h-full w-full object-cover" /> : <Store className="w-10 h-10 text-teal-100" />}
                  </div>
                </div>
                <div className="relative mt-4 text-center">
                  <p className="text-xl font-bold text-white truncate">{vendor.name}</p>
                  <p className="text-sm text-teal-100/75 truncate">{vendor.service || 'General Vendor'} {vendor.contact_person ? `· ${vendor.contact_person}` : ''}</p>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 text-xs text-white"><Star className="w-3 h-3 text-amber-300 fill-amber-300" /> Active Vendor</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 p-4 text-center text-xs">
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <Banknote className="w-4 h-4 mx-auto text-teal-200 mb-1" />
                  <p className="font-bold text-white">{(vendor.default_cost || 0).toFixed(0)}</p>
                  <p className="text-white/40">AED</p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <Clock className="w-4 h-4 mx-auto text-cyan-200 mb-1" />
                  <p className="font-bold text-white truncate">{vendor.payment_cycle}</p>
                  <p className="text-white/40">Cycle</p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <User className="w-4 h-4 mx-auto text-violet-200 mb-1" />
                  <p className="font-bold text-white">{pending?.count || 0}</p>
                  <p className="text-white/40">Pending</p>
                </div>
                {vendor.mobile && <div className="col-span-3 flex items-center justify-center gap-1.5 text-white/50"><Phone className="w-3.5 h-3.5" /> {vendor.mobile}</div>}
              </div>

              <div className="px-4 pb-4 space-y-3">

              {pending && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-xs text-red-400 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {pending.count} pending tx — {pending.amount.toFixed(0)} AED outstanding
                </div>
              )}

              {pending?.details?.length > 0 && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => setExpandedPending(prev => ({ ...prev, [vendor.id]: !prev[vendor.id] }))}>
                      <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', expandedPending[vendor.id] && 'rotate-180')} />
                      View Transactions
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1 border-cyan-400/20 text-cyan-300 hover:bg-cyan-500/10" onClick={() => downloadPendingPdf(vendor, pending)}>
                      <Download className="w-3.5 h-3.5" /> PDF List
                    </Button>
                  </div>
                  {expandedPending[vendor.id] && (
                    <div className="rounded-[1.25rem] border border-red-500/15 bg-[#0A1628]/80 divide-y divide-red-500/10 overflow-hidden">
                      {pending.details.slice(0, 6).map((item, index) => (
                        <div key={`${item.txRef}-${index}`} className="px-3 py-2 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-white truncate">{item.txRef}</span>
                            <span className="font-mono font-bold text-red-400 shrink-0">{item.amount.toFixed(0)} AED</span>
                          </div>
                          <div className="text-muted-foreground truncate">{item.customer} — {item.service}</div>
                          {item.date && <div className="text-[10px] text-muted-foreground">{moment(item.date).format('DD MMM YYYY')}</div>}
                        </div>
                      ))}
                      {pending.details.length > 6 && (
                        <div className="px-3 py-2 text-[11px] text-muted-foreground">+{pending.details.length - 6} more pending transactions</div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {last && (
                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  Last paid: {last.period_label} — {last.amount.toFixed(0)} AED ({moment(last.date).format('DD MMM')})
                </div>
              )}

              {isAdmin && <div className="flex gap-2 pt-1">
                <Button size="sm" className="w-full bg-emerald-600/80 hover:bg-emerald-600 text-white border-0 text-xs gap-1" onClick={() => setPayDialog(vendor)}>
                  <Banknote className="w-3.5 h-3.5" /> Pay Vendor
                </Button>
              </div>}
              </div>
            </Card>
          );
        })}

        {vendors.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Store className="w-12 h-12 mb-3 opacity-30" />
            <p>No vendors yet — add your first vendor</p>
          </div>
        )}
      </div>

      {/* Recent Payments */}
      {payments.length > 0 && (
        <div>
          <h2 className="text-base font-semibold mb-3">Recent Vendor Payments</h2>
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="divide-y divide-border">
              {payments.slice(0, 20).map(p => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/30">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="flex-1">
                    <span className="text-sm font-semibold">{p.vendor_name}</span>
                    <span className="text-xs text-muted-foreground ml-2">{p.period_label}</span>
                    {p.notes && <span className="text-xs text-muted-foreground ml-2">— {p.notes}</span>}
                  </div>
                  <Badge variant="secondary" className="text-xs">{p.payment_mode}</Badge>
                  <span className="font-mono text-sm font-bold text-emerald-400">{p.amount.toFixed(0)} AED</span>
                  <span className="text-xs text-muted-foreground">{moment(p.date).format('DD MMM YYYY')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isAdmin && <VendorForm open={formOpen} onOpenChange={setFormOpen} editData={editData} onSave={handleSave} />}
      {isAdmin && payDialog && (
        <PayVendorDialog open={!!payDialog} onOpenChange={v => { if (!v) setPayDialog(null); }} vendor={payDialog} onPay={data => payVendor.mutate(data)} />
      )}
    </div>
  );
}