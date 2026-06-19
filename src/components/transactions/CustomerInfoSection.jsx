import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CreditCard, User, UserCheck, Hash, Loader2, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';

const F = "h-9 bg-[#07101F] border border-[#1E2A3D] text-white placeholder:text-slate-500 text-sm rounded-xl focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 transition-all duration-150";
const ST = "h-9 bg-[#07101F] border border-[#1E2A3D] text-white text-sm rounded-xl focus:border-cyan-500 transition-all data-[placeholder]:text-slate-500";
const LB = "text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block";

const CUSTOMER_TYPE_OPTS = [
  { value: 'walkin', label: 'Walk-in' },
  { value: 'returning', label: 'Returning' },
  { value: 'referral', label: 'Referral' },
  { value: 'corporate', label: 'Corporate' },
];

function formatEID(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 15);
  const parts = [digits.slice(0, 3), digits.slice(3, 7), digits.slice(7, 14), digits.slice(14, 15)].filter(Boolean);
  return parts.join('-');
}

function formatMobile(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (digits.startsWith('05')) return digits;
  if (digits.startsWith('5')) return `0${digits}`.slice(0, 10);
  return digits;
}

// Dropdown for autocomplete suggestions
function SuggestionDropdown({ suggestions, onSelect, onClose, renderItem }) {
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  if (!suggestions.length) return null;

  return (
    <div
      ref={ref}
      className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border border-[#2D3748] bg-[#0A1628] shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden"
    >
      {suggestions.map((s, i) => (
        <button
          key={i}
          type="button"
          onMouseDown={e => { e.preventDefault(); onSelect(s); }}
          className="w-full px-3 py-2.5 text-left hover:bg-cyan-500/[0.08] border-b border-white/[0.04] last:border-0 transition-colors"
        >
          {renderItem(s)}
        </button>
      ))}
    </div>
  );
}

export default function CustomerInfoSection({ form, setForm, allTransactions, editData, categoryRef }) {
  const [loadingSeq, setLoadingSeq] = useState(false);
  const [useSeqMode, setUseSeqMode] = useState(false); // true = seq# mode, false = EID mode
  const [autofillFlash, setAutofillFlash] = useState(false);

  // Autocomplete state
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [mobileSuggestions, setMobileSuggestions] = useState([]);
  const [eidSuggestions, setEidSuggestions] = useState([]);
  const [showNameDrop, setShowNameDrop] = useState(false);
  const [showMobileDrop, setShowMobileDrop] = useState(false);
  const [showEidDrop, setShowEidDrop] = useState(false);

  const eidRef = useRef(null);
  const nameRef = useRef(null);
  const mobileRef = useRef(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Detect if existing record uses SEQ mode
  useEffect(() => {
    if (editData?.emirates_id?.startsWith('SEQ-')) {
      setUseSeqMode(true);
    }
  }, [editData]);

  // Build a unique customer list from allTransactions for autocomplete
  const uniqueCustomers = React.useMemo(() => {
    const seen = new Set();
    const result = [];
    for (const tx of allTransactions) {
      const key = `${tx.customer_name}|${tx.mobile}`;
      if (!seen.has(key) && tx.customer_name) {
        seen.add(key);
        result.push({
          customer_name: tx.customer_name,
          mobile: tx.mobile || '',
          emirates_id: tx.emirates_id || '',
          walk_in_type: tx.walk_in_type || 'walkin',
        });
      }
    }
    return result;
  }, [allTransactions]);

  const triggerFlash = () => {
    setAutofillFlash(true);
    setTimeout(() => setAutofillFlash(false), 900);
  };

  const autofillFromCustomer = (customer) => {
    setForm(f => ({
      ...f,
      customer_name: customer.customer_name,
      mobile: customer.mobile || f.mobile,
      emirates_id: customer.emirates_id || f.emirates_id,
      walk_in_type: customer.walk_in_type || f.walk_in_type,
    }));
    triggerFlash();
    setShowNameDrop(false);
    setShowMobileDrop(false);
    setShowEidDrop(false);
    // If the filled EID starts with SEQ-, switch mode
    if (customer.emirates_id?.startsWith('SEQ-')) setUseSeqMode(true);
    else if (customer.emirates_id) setUseSeqMode(false);
  };

  // Name autocomplete
  const handleNameChange = (value) => {
    const upper = value.toUpperCase();
    set('customer_name', upper);
    if (upper.length >= 1) {
      const matches = uniqueCustomers
        .filter(c => c.customer_name.includes(upper))
        .slice(0, 6);
      setNameSuggestions(matches);
      setShowNameDrop(matches.length > 0);
    } else {
      setShowNameDrop(false);
    }
  };

  // Mobile autocomplete
  const handleMobileChange = (value) => {
    const formatted = formatMobile(value);
    set('mobile', formatted);
    if (formatted.length >= 1) {
      const matches = uniqueCustomers
        .filter(c => c.mobile.startsWith(formatted))
        .slice(0, 6);
      setMobileSuggestions(matches);
      setShowMobileDrop(matches.length > 0);
    } else {
      setShowMobileDrop(false);
    }
    if (formatted.length === 10) {
      setShowMobileDrop(false);
      requestAnimationFrame(() => categoryRef?.current?.focus?.());
    }
  };

  // EID autocomplete
  const handleEidChange = (value) => {
    const formatted = formatEID(value);
    set('emirates_id', formatted);
    const clean = formatted.replace(/-/g, '');
    if (clean.length >= 1) {
      const matches = uniqueCustomers
        .filter(c => {
          const cleanC = c.emirates_id.replace(/-/g, '');
          return cleanC.startsWith(clean) && !c.emirates_id.startsWith('SEQ-');
        })
        .slice(0, 6);
      setEidSuggestions(matches);
      setShowEidDrop(matches.length > 0);
    } else {
      setShowEidDrop(false);
    }
    if (formatted.replace(/\D/g, '').length === 15) {
      setShowEidDrop(false);
      requestAnimationFrame(() => nameRef?.current?.focus?.());
    }
  };

  const handleGenerateSeq = async () => {
    setLoadingSeq(true);
    try {
      const res = await base44.functions.invoke('getNextSeqNumber', {});
      const seqEid = res.data?.emirates_id_equivalent;
      if (seqEid) {
        setForm(f => ({ ...f, emirates_id: seqEid }));
        setUseSeqMode(true);
      }
    } catch (e) {
      console.error('Failed to get seq number', e);
    }
    setLoadingSeq(false);
  };

  const switchToEid = () => {
    setUseSeqMode(false);
    setForm(f => ({ ...f, emirates_id: '' }));
  };

  const switchToSeq = () => {
    setUseSeqMode(true);
    setForm(f => ({ ...f, emirates_id: '' }));
  };

  const isSeqAssigned = useSeqMode && form.emirates_id?.startsWith('SEQ-');
  const flashCls = autofillFlash ? 'ring-2 ring-emerald-400/60 bg-emerald-500/[0.06]' : '';

  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3 transition-all duration-300 rounded-xl p-0.5", flashCls)}>

      {/* ── Emirates ID / Seq toggle row ── */}
      <div className="sm:col-span-2">
        <div className="flex items-center gap-2 mb-2">
          <span className={cn("text-[10px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer transition-all", !useSeqMode ? "bg-blue-500/20 border-blue-500/40 text-blue-300" : "bg-white/5 border-white/10 text-slate-500 hover:text-slate-300")}
            onClick={switchToEid}>
            Emirates ID
          </span>
          <span className="text-[10px] text-slate-600">or</span>
          <span className={cn("text-[10px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer transition-all", useSeqMode ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "bg-white/5 border-white/10 text-slate-500 hover:text-slate-300")}
            onClick={switchToSeq}>
            Seq # (No EID)
          </span>
          {useSeqMode && (
            <span className="ml-auto text-[10px] text-amber-400/70">Only one ID type per transaction</span>
          )}
        </div>

        {/* EID field */}
        {!useSeqMode && (
          <div className="relative">
            <label className={cn(LB, "text-blue-300")}>Emirates ID</label>
            <div className="relative">
              <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
              <Input
                ref={eidRef}
                placeholder="784-XXXX-XXXXXXX-X"
                value={form.emirates_id}
                inputMode="numeric"
                maxLength={18}
                onChange={e => handleEidChange(e.target.value)}
                onFocus={() => form.emirates_id && setShowEidDrop(eidSuggestions.length > 0)}
                onKeyDown={e => e.key === 'Escape' && setShowEidDrop(false)}
                className={cn(F, "pl-9 font-mono", form.emirates_id && "border-blue-500/40")}
              />
              {showEidDrop && (
                <SuggestionDropdown
                  suggestions={eidSuggestions}
                  onSelect={autofillFromCustomer}
                  onClose={() => setShowEidDrop(false)}
                  renderItem={c => (
                    <div>
                      <div className="text-xs font-semibold text-white">{c.customer_name}</div>
                      <div className="flex gap-3 mt-0.5">
                        <span className="text-[10px] font-mono text-blue-400">{c.emirates_id}</span>
                        {c.mobile && <span className="text-[10px] text-slate-500">{c.mobile}</span>}
                      </div>
                    </div>
                  )}
                />
              )}
            </div>
          </div>
        )}

        {/* SEQ# field */}
        {useSeqMode && (
          <div>
            <label className={cn(LB, "text-amber-300")}>Sequence Number</label>
            <div className="flex gap-2">
              <div className={cn(F, "flex-1 flex items-center px-3 gap-2 font-mono", isSeqAssigned ? "border-amber-500/40 text-amber-300" : "text-slate-500")}>
                <Hash className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {isSeqAssigned ? form.emirates_id : <span className="text-slate-600">Not assigned yet</span>}
              </div>
              {!isSeqAssigned && !editData && (
                <button
                  type="button"
                  onClick={handleGenerateSeq}
                  disabled={loadingSeq}
                  className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-0 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-all whitespace-nowrap disabled:opacity-50"
                >
                  {loadingSeq ? <Loader2 className="w-3 h-3 animate-spin" /> : <Hash className="w-3 h-3" />}
                  {loadingSeq ? 'Assigning...' : 'Assign Seq #'}
                </button>
              )}
            </div>
            <p className="text-[10px] text-amber-400/60 mt-1">Permanent — never recycled even if transaction is deleted</p>
          </div>
        )}
      </div>

      {/* Customer Name */}
      <div className="relative">
        <label className={cn(LB, "text-blue-300")}>Customer Name <span className="text-red-400">*</span></label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
          <Input
            ref={nameRef}
            placeholder="Full name"
            value={form.customer_name}
            onChange={e => handleNameChange(e.target.value)}
            onFocus={() => form.customer_name?.length >= 1 && setShowNameDrop(nameSuggestions.length > 0)}
            onKeyDown={e => e.key === 'Escape' && setShowNameDrop(false)}
            className={cn(F, "pl-9", form.customer_name && "border-blue-500/40")}
          />
          {showNameDrop && (
            <SuggestionDropdown
              suggestions={nameSuggestions.length ? nameSuggestions : [{ _empty: true }]}
              onSelect={s => s._empty ? null : autofillFromCustomer(s)}
              onClose={() => setShowNameDrop(false)}
              renderItem={c => c._empty ? (
                <span className="text-[11px] text-slate-500 italic">No existing customer found — continue as new</span>
              ) : (
                <div>
                  <div className="text-xs font-semibold text-white">{c.customer_name}</div>
                  <div className="flex gap-3 mt-0.5">
                    {c.mobile && <span className="text-[10px] text-slate-400 flex items-center gap-1"><Phone className="w-2.5 h-2.5" />{c.mobile}</span>}
                    {c.emirates_id && !c.emirates_id.startsWith('SEQ-') && <span className="text-[10px] font-mono text-blue-400">{c.emirates_id}</span>}
                    {c.emirates_id?.startsWith('SEQ-') && <span className="text-[10px] font-mono text-amber-400">{c.emirates_id}</span>}
                  </div>
                </div>
              )}
            />
          )}
        </div>
        {autofillFlash && (
          <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-400 font-semibold animate-pulse">
            <UserCheck className="w-3 h-3" /> Customer details auto-filled
          </div>
        )}
      </div>

      {/* Mobile */}
      <div className="relative">
        <label className={cn(LB, "text-blue-300")}>Mobile <span className="text-red-400">*</span></label>
        <div className="relative">
          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
          <Input
            ref={mobileRef}
            placeholder="05XXXXXXXX"
            value={form.mobile}
            inputMode="numeric"
            maxLength={10}
            onChange={e => handleMobileChange(e.target.value)}
            onFocus={() => form.mobile?.length >= 1 && setShowMobileDrop(mobileSuggestions.length > 0)}
            onKeyDown={e => e.key === 'Escape' && setShowMobileDrop(false)}
            className={cn(F, "pl-9 font-mono", form.mobile && "border-blue-500/40")}
          />
          {showMobileDrop && (
            <SuggestionDropdown
              suggestions={mobileSuggestions.length ? mobileSuggestions : [{ _empty: true }]}
              onSelect={s => s._empty ? null : autofillFromCustomer(s)}
              onClose={() => setShowMobileDrop(false)}
              renderItem={c => c._empty ? (
                <span className="text-[11px] text-slate-500 italic">No existing customer found</span>
              ) : (
                <div>
                  <div className="text-xs font-semibold text-white font-mono">{c.mobile}</div>
                  <div className="flex gap-3 mt-0.5">
                    <span className="text-[10px] text-white/70">{c.customer_name}</span>
                    {c.emirates_id && !c.emirates_id.startsWith('SEQ-') && <span className="text-[10px] font-mono text-blue-400">{c.emirates_id}</span>}
                  </div>
                </div>
              )}
            />
          )}
        </div>
      </div>

      {/* Customer Type */}
      <div>
        <label className={cn(LB, "text-blue-300")}>Customer Type</label>
        <Select value={form.walk_in_type} onValueChange={v => set('walk_in_type', v)}>
          <SelectTrigger className={cn(ST, "border-blue-500/20")}><SelectValue /></SelectTrigger>
          <SelectContent className="bg-[#1E293B] border-[#2D3748]">
            {CUSTOMER_TYPE_OPTS.map(o => <SelectItem key={o.value} value={o.value} className="text-white">{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}