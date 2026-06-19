import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Loader2 } from 'lucide-react';

/**
 * Renders two search fields (Emirates ID + Mobile) that look up
 * past transactions and autofill customer_name, emirates_id, mobile.
 *
 * Props:
 *   onAutofill({ customer_name, emirates_id, mobile }) — called when a match is found
 */
export default function CustomerSearchBar({ onAutofill }) {
  const [eid, setEid] = useState('');
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const search = async (field, value) => {
    if (!value.trim()) return;
    setLoading(true);
    setNotFound(false);
    const filter = field === 'eid' ? { emirates_id: value.trim() } : { mobile: value.trim() };
    const results = await base44.entities.Transaction.filter(filter, '-created_date', 1);
    setLoading(false);
    if (results && results.length > 0) {
      const tx = results[0];
      onAutofill({
        customer_name: tx.customer_name || '',
        emirates_id: tx.emirates_id || '',
        mobile: tx.mobile || '',
      });
      setEid(tx.emirates_id || '');
      setMobile(tx.mobile || '');
    } else {
      setNotFound(true);
    }
  };

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3 space-y-2">
      <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest">🔍 Search & Autofill Customer</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex gap-1.5">
          <Input
            placeholder="Search by Emirates ID…"
            value={eid}
            onChange={e => { setEid(e.target.value); setNotFound(false); }}
            onKeyDown={e => e.key === 'Enter' && search('eid', eid)}
            className="bg-white text-sm h-8"
          />
          <Button size="sm" variant="outline" className="h-8 px-2 shrink-0" onClick={() => search('eid', eid)} disabled={loading}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          </Button>
        </div>
        <div className="flex gap-1.5">
          <Input
            placeholder="Search by Mobile…"
            value={mobile}
            onChange={e => { setMobile(e.target.value); setNotFound(false); }}
            onKeyDown={e => e.key === 'Enter' && search('mobile', mobile)}
            className="bg-white text-sm h-8"
          />
          <Button size="sm" variant="outline" className="h-8 px-2 shrink-0" onClick={() => search('mobile', mobile)} disabled={loading}>
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>
      {notFound && <p className="text-[11px] text-amber-600 font-medium">No previous customer found — fill in manually below.</p>}
    </div>
  );
}