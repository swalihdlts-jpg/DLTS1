import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';

export default function UserCustomQuickLinks({ userEmail }) {
  const storageKey = `dlts-quick-links-${userEmail || 'guest'}`;
  const [links, setLinks] = useState([]);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    setLinks(JSON.parse(localStorage.getItem(storageKey) || '[]'));
  }, [storageKey]);

  const saveLinks = (next) => {
    setLinks(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const addLink = () => {
    if (!name.trim() || !url.trim()) return;
    const cleanUrl = url.startsWith('http') ? url : `https://${url}`;
    saveLinks([...links, { id: Date.now(), name: name.trim(), url: cleanUrl }]);
    setName('');
    setUrl('');
  };

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#080b12]/82 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.10)] backdrop-blur-2xl">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(239,68,68,0.18),transparent_28%),radial-gradient(circle_at_82%_16%,rgba(34,211,238,0.14),transparent_30%)]" />
      <div className="relative z-10 space-y-4">
        <div>
          <h2 className="text-lg font-black text-white">My Quick Links</h2>
          <p className="text-xs text-white/40">Add your comfortable shortcuts here</p>
        </div>

        <div className="grid gap-2 md:grid-cols-[1fr_1.4fr_auto]">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Card name" className="rounded-2xl border-white/10 bg-black/25" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Website link" className="rounded-2xl border-white/10 bg-black/25" />
          <Button onClick={addLink} className="rounded-2xl bg-cyan-500 font-bold text-white hover:bg-cyan-400">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {links.map((link) => (
            <div key={link.id} className="group relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-gradient-to-br from-cyan-300/20 via-blue-500/10 to-slate-950/40 p-4 shadow-xl">
              <button onClick={() => saveLinks(links.filter((item) => item.id !== link.id))} className="absolute right-3 top-3 rounded-full bg-black/30 p-1.5 text-white/45 opacity-0 transition hover:text-red-300 group-hover:opacity-100">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <a href={link.url} target="_blank" rel="noreferrer" className="block min-h-[84px]">
                <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-cyan-200">
                  <ExternalLink className="h-4 w-4" />
                </div>
                <p className="truncate text-sm font-black text-white">{link.name}</p>
                <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-widest text-white/35">Open shortcut</p>
              </a>
            </div>
          ))}
          {links.length === 0 && <p className="col-span-full rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-white/35">No quick links yet.</p>}
        </div>
      </div>
    </section>
  );
}