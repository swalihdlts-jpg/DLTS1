import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Flag, CheckCircle2, ChevronDown, ChevronUp, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldClass = "h-9 bg-[#0A1628] border border-[#2D3748] text-white placeholder:text-slate-600 text-sm rounded-lg focus:border-purple-500 focus:ring-1 focus:ring-purple-500/30 transition-all";
const selectClass = "h-9 bg-[#0A1628] border border-[#2D3748] text-white text-sm rounded-lg focus:border-purple-500 transition-all";
const labelClass = "text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 block";

const emptyVendor = () => ({
  _id: Math.random().toString(36).slice(2),
  name: '',
  service: '',
  cost: 0,
  status: 'Pending',
  payment_mode: 'Cash',
  notes: '',
});

export default function VendorSection({ vendors, onChange }) {
  const [expanded, setExpanded] = React.useState(false);

  const { data: savedVendors = [] } = useQuery({
    queryKey: ['vendors'],
    queryFn: () => base44.entities.Vendor.list('-name', 100),
  });

  const hasPending = vendors.some(v => v.status === 'Pending');
  const totalCost = vendors.reduce((s, v) => s + (parseFloat(v.cost) || 0), 0);
  const pendingCost = vendors.filter(v => v.status === 'Pending').reduce((s, v) => s + (parseFloat(v.cost) || 0), 0);

  const add = () => {
    if (!expanded) setExpanded(true);
    onChange([...vendors, emptyVendor()]);
  };

  const remove = (id) => onChange(vendors.filter(v => v._id !== id));

  const update = (id, key, val) =>
    onChange(vendors.map(v => v._id === id ? { ...v, [key]: val } : v));

  // When a saved vendor is selected, auto-fill name, service, cost
  const selectSavedVendor = (id, savedVendorId) => {
    const sv = savedVendors.find(sv => sv.id === savedVendorId);
    if (!sv) return;
    onChange(vendors.map(v => v._id === id
      ? { ...v, vendor_id: sv.id, vendor_mobile: sv.mobile || '', name: sv.name, service: sv.service || '', cost: sv.default_cost || 0, status: 'Pending' }
      : v
    ));
  };

  const markAllPaid = () =>
    onChange(vendors.map(v => ({ ...v, status: 'Paid' })));

  if (vendors.length === 0) {
    return (
      <button
        type="button"
        onClick={add}
        className="flex items-center gap-2 w-full rounded-xl border border-dashed border-[#2D3748] hover:border-purple-500/40 bg-transparent hover:bg-purple-500/[0.03] px-4 py-3 text-sm text-slate-500 hover:text-purple-400 transition-all group"
      >
        <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
        Add Vendor / Sub-contractor
      </button>
    );
  }

  return (
    <div className={cn("rounded-xl border p-4 space-y-3 transition-all", hasPending ? "border-red-500/30 bg-red-500/[0.03]" : "border-purple-500/20 bg-purple-500/[0.03]")}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setExpanded(!expanded)} className="flex items-center gap-2 group">
          <Package className="w-4 h-4 text-purple-400" />
          <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest">Vendor Details</span>
          {hasPending && <span className="text-red-400 text-xs">🚩</span>}
          <span className="text-[10px] text-slate-500 ml-1">({vendors.length})</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
        </button>
        <div className="flex items-center gap-2">
          {hasPending && (
            <button type="button" onClick={markAllPaid}
              className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 hover:bg-emerald-500/10 px-2 py-1 rounded-md transition-all">
              Mark All Paid
            </button>
          )}
          <div className="text-xs font-mono font-semibold text-purple-300">
            Total: {totalCost.toFixed(2)} AED
          </div>
        </div>
      </div>

      {/* Pending warning */}
      {hasPending && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-xs text-red-400 font-semibold">
          <Flag className="w-3.5 h-3.5 shrink-0" />
          ⚠ Pending Vendor Payments — {pendingCost.toFixed(2)} AED outstanding 🚩
        </div>
      )}

      {/* Vendor rows */}
      {expanded && (
        <div className="space-y-3">
          {vendors.map((v, idx) => (
            <div key={v._id}
              className={cn("rounded-lg border p-3 space-y-2.5 transition-all",
                v.status === 'Pending' ? "border-red-500/20 bg-red-500/[0.04]" : "border-[#2D3748] bg-[#0A1628]"
              )}>
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] font-semibold text-slate-500">VENDOR #{idx + 1}</span>
                <div className="flex items-center gap-1.5">
                  {v.status === 'Pending' && (
                    <>
                      <span className="text-red-400 text-[10px] font-semibold">🚩 Pending Payment</span>
                      <button type="button" onClick={() => update(v._id, 'status', 'Paid')}
                        className="text-[10px] text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/10 px-1.5 py-0.5 rounded transition-all">
                        Mark Paid
                      </button>
                    </>
                  )}
                  {v.status === 'Paid' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                  <button type="button" onClick={() => remove(v._id)} className="text-slate-600 hover:text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Saved vendor dropdown */}
              {savedVendors.length > 0 && (
                <div>
                  <label className={labelClass}>Quick Select Vendor</label>
                  <Select onValueChange={val => selectSavedVendor(v._id, val)}>
                    <SelectTrigger className={cn(selectClass, "border-purple-500/30")}>
                      <SelectValue placeholder="— Select saved vendor (auto-fill) —" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                      {savedVendors.filter(sv => sv.is_active !== false).map(sv => (
                        <SelectItem key={sv.id} value={sv.id} className="text-white">
                          {sv.name} {sv.service ? `— ${sv.service}` : ''} {sv.default_cost ? `(${sv.default_cost} AED)` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>Vendor Name</label>
                  <Input value={v.name} onChange={e => update(v._id, 'name', e.target.value)}
                    placeholder="Vendor / company name" className={fieldClass} />
                </div>
                <div>
                  <label className={labelClass}>Service Provided</label>
                  <Input value={v.service} onChange={e => update(v._id, 'service', e.target.value)}
                    placeholder="What service?" className={fieldClass} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={labelClass}>Cost (AED)</label>
                  <Input type="number" min="0" value={v.cost} onChange={e => update(v._id, 'cost', parseFloat(e.target.value) || 0)}
                    placeholder="0.00" className={cn(fieldClass, "font-mono")} />
                </div>
                <div className="rounded-lg border border-[#2D3748] bg-[#111C2D] px-3 py-2 flex items-center justify-between">
                  <div>
                    <label className={labelClass}>Payment Status</label>
                    <p className="text-[10px] text-slate-500">Unchecked = Unpaid</p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                    <Checkbox
                      checked={v.status === 'Paid'}
                      onCheckedChange={checked => update(v._id, 'status', checked ? 'Paid' : 'Pending')}
                    />
                    Paid
                  </label>
                </div>
                <div>
                  <label className={labelClass}>Payment Mode</label>
                  <Select value={v.payment_mode} onValueChange={val => update(v._id, 'payment_mode', val)}>
                    <SelectTrigger className={selectClass}><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-[#1E293B] border-[#2D3748]">
                      <SelectItem value="Cash" className="text-white">💵 Cash</SelectItem>
                      <SelectItem value="Bank" className="text-white">🏦 Bank</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className={labelClass}>Notes</label>
                <Input value={v.notes} onChange={e => update(v._id, 'notes', e.target.value)}
                  placeholder="Optional note..." className={fieldClass} />
              </div>
            </div>
          ))}

          <button type="button" onClick={add}
            className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 border border-dashed border-purple-500/20 hover:border-purple-500/40 rounded-lg px-3 py-2 w-full justify-center transition-all hover:bg-purple-500/[0.03]">
            <Plus className="w-3.5 h-3.5" /> Add Another Vendor
          </button>
        </div>
      )}

      {!expanded && (
        <button type="button" onClick={() => setExpanded(true)} className="text-xs text-slate-500 hover:text-purple-400 transition-colors">
          Show vendor details ↓
        </button>
      )}
    </div>
  );
}