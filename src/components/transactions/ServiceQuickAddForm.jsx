import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const F = "h-9 bg-[#07101F] border border-[#1E2A3D] text-white placeholder:text-slate-500 text-sm rounded-xl focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 transition-all duration-150";
const LB = "text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block";

function AutocompleteInput({ label, value, onChange, suggestions, required, placeholder }) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef(null);

  const filtered = suggestions.filter(s =>
    s.toLowerCase().includes((value || '').toLowerCase())
  );
  const showDropdown = focused && filtered.length > 0;

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={wrapRef}>
      <label className={LB}>
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      <Input
        value={value}
        onChange={e => { onChange(e.target.value.toUpperCase()); setFocused(true); }}
        onFocus={() => setFocused(true)}
        placeholder={placeholder || `Type ${label.toLowerCase()}...`}
        className={cn(F, "text-xs")}
        autoComplete="off"
      />
      {showDropdown && (
        <div className="absolute z-50 top-full mt-1 w-full rounded-xl border border-[#2D3A50] bg-[#0D1B2E] shadow-[0_8px_32px_rgba(0,0,0,0.55)] overflow-hidden">
          {filtered.slice(0, 8).map((s, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={e => { e.preventDefault(); onChange(s); setFocused(false); }}
              className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-violet-500/20 hover:text-white transition-colors font-medium"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ServiceQuickAddForm({ onClose, onSaved, initialCategory = '', initialSubCategory = '' }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    main_category: initialCategory,
    sub_category: initialSubCategory,
    service_type: '',
    received_price: 0,
    deducted_price: 0,
    service_link: '',
  });
  const [saving, setSaving] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['service-categories'],
    queryFn: () => base44.entities.ServiceCategory.list(),
  });

  // Build unique suggestion lists
  const mainCategorySuggestions = [...new Set(categories.map(c => c.main_category).filter(Boolean))];
  const subCategorySuggestions = [...new Set(
    categories
      .filter(c => !form.main_category || c.main_category === form.main_category)
      .map(c => c.sub_category)
      .filter(Boolean)
  )];
  const serviceTypeSuggestions = [...new Set(
    categories
      .filter(c =>
        (!form.main_category || c.main_category === form.main_category) &&
        (!form.sub_category || c.sub_category === form.sub_category)
      )
      .map(c => c.service_type)
      .filter(Boolean)
  )];

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const canSave = !!form.main_category && !!form.sub_category && !!form.service_type;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const res = await base44.functions.invoke('createServiceCategory', form);
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    if (onSaved) onSaved(res.data || form);
    setSaving(false);
  };

  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold text-violet-300 uppercase tracking-widest">Add New Service to Directory</p>
        <button type="button" onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <AutocompleteInput
          label="Category"
          required
          value={form.main_category}
          onChange={v => { set('main_category', v); set('sub_category', ''); set('service_type', ''); }}
          suggestions={mainCategorySuggestions}
          placeholder="e.g. TASHEEL"
        />
        <AutocompleteInput
          label="Sub Category"
          required
          value={form.sub_category}
          onChange={v => { set('sub_category', v); set('service_type', ''); }}
          suggestions={subCategorySuggestions}
          placeholder="e.g. NEW VISA"
        />
        <AutocompleteInput
          label="Service Type"
          required
          value={form.service_type}
          onChange={v => set('service_type', v)}
          suggestions={serviceTypeSuggestions}
          placeholder="e.g. URGENT"
        />

        <div>
          <label className={LB}>Customer Price (AED)</label>
          <Input
            type="number" min="0"
            value={form.received_price || ''}
            onChange={e => set('received_price', parseFloat(e.target.value) || 0)}
            placeholder="0.00"
            className={cn(F, "font-mono text-xs")}
          />
        </div>
        <div>
          <label className={LB}>Govt Fee (AED)</label>
          <Input
            type="number" min="0"
            value={form.deducted_price || ''}
            onChange={e => set('deducted_price', parseFloat(e.target.value) || 0)}
            placeholder="0.00"
            className={cn(F, "font-mono text-xs")}
          />
        </div>
        <div>
          <label className={LB}>Service Link (URL)</label>
          <Input
            value={form.service_link || ''}
            onChange={e => set('service_link', e.target.value)}
            placeholder="https://..."
            className={cn(F, "text-xs")}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose} className="h-8 px-3 text-xs text-slate-400 hover:text-white">
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSave}
          disabled={saving || !canSave}
          className="h-8 px-4 text-xs bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white border-0"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Sparkles className="w-3.5 h-3.5 mr-1" /> Save & Select</>}
        </Button>
      </div>
    </div>
  );
}