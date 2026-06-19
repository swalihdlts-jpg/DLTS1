import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, FolderOpen, Pencil, Trash2, Settings } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function UserServiceCatalog({ grouped: groupedProp, isAdmin, onEdit, onDelete, onEditMain, onDeleteMain, onEditSub, onDeleteSub }) {
  const { data: categories = [] } = useQuery({
    queryKey: ['service-categories'],
    queryFn: () => base44.entities.ServiceCategory.list(),
    enabled: !groupedProp,
  });

  const grouped = groupedProp ?? categories.reduce((acc, item) => {
    const main = item.main_category || 'Other';
    const sub = item.sub_category || 'General';
    if (!acc[main]) acc[main] = {};
    if (!acc[main][sub]) acc[main][sub] = [];
    acc[main][sub].push(item);
    return acc;
  }, {});

  const mainKeys = Object.keys(grouped);
  const [openMain, setOpenMain] = useState({});
  const [openSub, setOpenSub] = useState({});

  const toggleMain = (key) => setOpenMain((current) => ({ ...current, [key]: !current[key] }));
  const toggleSub = (key) => setOpenSub((current) => ({ ...current, [key]: !current[key] }));

  if (mainKeys.length === 0) {
    return (
      <div className="flex flex-col items-center py-20 text-slate-500">
        <Settings className="w-12 h-12 mb-3 opacity-30" />
        <p>No services configured yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {mainKeys.map((mainCat) => {
        const subs = grouped[mainCat];
        const allServices = Object.values(subs).flat();
        const servicesCount = allServices.length;
        const mainLogo = allServices.find((item) => item.main_category_logo_url)?.main_category_logo_url;
        const mainOpen = !!openMain[mainCat];

        return (
          <div key={mainCat} className="overflow-hidden rounded-[1.45rem] border border-white/10 bg-white/[0.055] shadow-[0_18px_45px_rgba(0,0,0,0.28)] backdrop-blur-xl">
            <div className="flex w-full items-center justify-between gap-3 border-b border-white/10 bg-white/[0.045] px-4 py-4 transition hover:bg-white/[0.075]">
              <button type="button" onClick={() => toggleMain(mainCat)} className="flex flex-1 items-center gap-3 text-left">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
                  {mainLogo ? <img src={mainLogo} alt="" className="h-full w-full object-cover" /> : <FolderOpen className="h-4 w-4" />}
                </div>
                <div>
                  <h3 className="font-black text-white">{mainCat}</h3>
                  <p className="text-xs text-white/40">Tap to view sub categories</p>
                </div>
              </button>
              <div className="flex items-center gap-2">
                <Badge className="border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">{servicesCount} services</Badge>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-300 hover:bg-blue-500/10 hover:text-blue-200" onClick={() => onEditMain?.(mainCat)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => onDeleteMain?.(mainCat)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                {mainOpen ? <ChevronDown className="h-5 w-5 text-white/55" /> : <ChevronRight className="h-5 w-5 text-white/55" />}
              </div>
            </div>

            {mainOpen && (
              <div className="space-y-3 p-4">
                {Object.entries(subs).map(([subCat, types]) => {
                  const subKey = `${mainCat}-${subCat}`;
                  const subLogo = types.find((item) => item.sub_category_logo_url)?.sub_category_logo_url;
                  const subOpen = !!openSub[subKey];

                  return (
                    <div key={subCat} className="overflow-hidden rounded-[1.15rem] border border-white/10 bg-black/20">
                      <div className="flex w-full items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/[0.055]">
                        <button type="button" onClick={() => toggleSub(subKey)} className="flex flex-1 items-center gap-3 text-left">
                          {subLogo && <img src={subLogo} alt="" className="h-9 w-9 rounded-xl border border-white/10 object-cover" />}
                          <div>
                            <p className="text-sm font-black uppercase tracking-wide text-white">{subCat || '—'}</p>
                            <p className="text-xs text-white/35">{types.length} service types</p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-300 hover:bg-blue-500/10 hover:text-blue-200" onClick={() => onEditSub?.(mainCat, subCat)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => onDeleteSub?.(mainCat, subCat)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          {subOpen ? <ChevronDown className="h-4 w-4 text-white/50" /> : <ChevronRight className="h-4 w-4 text-white/50" />}
                        </div>
                      </div>

                      {subOpen && (
                        <div className="grid gap-2 border-t border-white/10 p-3">
                          {types.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070b13]/75 p-3">
                              <div>
                                <span className="text-sm font-bold text-white">{item.service_type}</span>
                                {item.description && <p className="mt-1 text-xs text-white/40">{item.description}</p>}
                                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/45">
                                  <span>Received: <strong className="text-white">{item.received_price} AED</strong></span>
                                  <span>Govt Fee: <strong className="text-white">{item.deducted_price} AED</strong></span>
                                  <span>Profit: <strong className="text-emerald-300">{((item.received_price || 0) - (item.deducted_price || 0)).toFixed(2)} AED</strong></span>
                                </div>
                              </div>
                              {isAdmin && (
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-300 hover:bg-blue-500/10 hover:text-blue-200" onClick={() => onEdit(item)}>
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => onDelete(item.id)}>
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}