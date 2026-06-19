import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Plus, Trash2, Settings, FolderOpen, Pencil, Upload, Download, Link,
  MessageSquare, Calendar, RefreshCw, Users, FileText, WalletCards, Store
} from 'lucide-react';
import UserHubCards from '@/components/dashboard/UserHubCards';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import CsvImportModal from '@/components/services/CsvImportModal';
import UserServiceCatalog from '@/components/services/UserServiceCatalog';

const emptyForm = { main_category: '', sub_category: '', service_type: '', description: '', service_link: '', received_price: 0, deducted_price: 0 };

const hubItems = [
  { path: '/messages', label: 'Messages', icon: MessageSquare, color: 'from-cyan-300/28 via-blue-500/14 to-slate-950/30', glow: 'hover:shadow-cyan-400/30' },
  { path: '/calendar', label: 'Calender', icon: Calendar, color: 'from-violet-300/28 via-indigo-500/14 to-slate-950/30', glow: 'hover:shadow-violet-400/30' },
  { path: '/recurring', label: 'Recurring', icon: RefreshCw, color: 'from-emerald-300/28 via-teal-500/14 to-slate-950/30', glow: 'hover:shadow-emerald-400/30' },
  { path: '/services-manager', label: 'Services List', icon: Settings, color: 'from-amber-300/30 via-orange-500/14 to-slate-950/30', glow: 'hover:shadow-amber-400/30' },
  { path: '/customers', label: 'Customers', icon: Users, color: 'from-sky-300/28 via-cyan-500/14 to-slate-950/30', glow: 'hover:shadow-sky-400/30' },
  { path: '/invoices', label: 'Invoices', icon: FileText, color: 'from-rose-300/26 via-pink-500/14 to-slate-950/30', glow: 'hover:shadow-rose-400/30' },
  { path: '/expenses', label: 'Expenses', icon: WalletCards, color: 'from-red-300/26 via-orange-500/14 to-slate-950/30', glow: 'hover:shadow-red-400/30' },
  { path: '/vendors', label: 'Vendors', icon: Store, color: 'from-orange-300/28 via-amber-500/14 to-slate-950/30', glow: 'hover:shadow-orange-400/30' },
];

export default function ServicesManager() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [csvModalOpen, setCsvModalOpen] = useState(false);


  const { data: categories = [] } = useQuery({
    queryKey: ['service-categories'],
    queryFn: () => base44.entities.ServiceCategory.list('-created_date', 500),
  });

  const saveCat = useMutation({
    mutationFn: (data) => editItem ? base44.entities.ServiceCategory.update(editItem.id, data) : base44.entities.ServiceCategory.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-categories'] });
      setDialogOpen(false);
      setEditItem(null);
      toast({ title: editItem ? 'Service updated' : 'Service added' });
    },
  });

  const deleteCat = useMutation({
    mutationFn: (id) => base44.entities.ServiceCategory.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-categories'] });
      toast({ title: 'Removed' });
    },
  });

  const grouped = {};
  categories.forEach((item) => {
    if (!grouped[item.main_category]) grouped[item.main_category] = {};
    if (!grouped[item.main_category][item.sub_category]) grouped[item.main_category][item.sub_category] = [];
    grouped[item.main_category][item.sub_category].push(item);
  });

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const openAdd = () => { setEditItem(null); setForm(emptyForm); setDialogOpen(true); };
  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      main_category: item.main_category || '',
      sub_category: item.sub_category || '',
      service_type: item.service_type || '',
      description: item.description || '',
      service_link: item.service_link || '',
      received_price: item.received_price || 0,
      deducted_price: item.deducted_price || 0,
    });
    setDialogOpen(true);
  };

  const handleExport = () => {
    const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = 'category,sub_category,service_type,description,service_link,default_price,default_deduction';
    const rows = categories.map((item) => [
      item.main_category,
      item.sub_category,
      item.service_type,
      item.description || '',
      item.service_link || '',
      item.received_price,
      item.deducted_price,
    ].map(csvCell).join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'service_catalog_export.csv';
    link.click();
  };

  const handleImportRow = async (data, existing, overwrite) => {
    if (existing && overwrite) await base44.entities.ServiceCategory.update(existing.id, data);
    else if (!existing) await base44.entities.ServiceCategory.create(data);
  };

  const editMainCategory = async (mainCat) => {
    const nextName = window.prompt('Edit main category name', mainCat);
    if (!nextName || nextName === mainCat) return;
    const affected = categories.filter((item) => item.main_category === mainCat);
    await Promise.all(affected.map((item) => base44.entities.ServiceCategory.update(item.id, { main_category: nextName.toUpperCase() })));
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
  };

  const deleteMainCategory = async (mainCat) => {
    if (!window.confirm(`Delete all services under ${mainCat}?`)) return;
    const affected = categories.filter((item) => item.main_category === mainCat);
    await Promise.all(affected.map((item) => base44.entities.ServiceCategory.delete(item.id)));
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
  };

  const editSubCategory = async (mainCat, subCat) => {
    const nextName = window.prompt('Edit sub category name', subCat);
    if (!nextName || nextName === subCat) return;
    const affected = categories.filter((item) => item.main_category === mainCat && item.sub_category === subCat);
    await Promise.all(affected.map((item) => base44.entities.ServiceCategory.update(item.id, { sub_category: nextName.toUpperCase() })));
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
  };

  const deleteSubCategory = async (mainCat, subCat) => {
    if (!window.confirm(`Delete all services under ${subCat}?`)) return;
    const affected = categories.filter((item) => item.main_category === mainCat && item.sub_category === subCat);
    await Promise.all(affected.map((item) => base44.entities.ServiceCategory.delete(item.id)));
    queryClient.invalidateQueries({ queryKey: ['service-categories'] });
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {!isAdmin && <UserHubCards items={hubItems} />}

      <>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-white">Service Categories</h1>
              <p className="text-sm text-slate-400">{categories.length} services configured</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5 border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white">
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCsvModalOpen(true)} className="gap-1.5 border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white">
                <Upload className="w-3.5 h-3.5" /> Import CSV
              </Button>
              <Button size="sm" onClick={openAdd} className="gap-1.5 btn-lightning bg-gradient-to-r from-blue-600 to-blue-500 text-white border-0 shadow-[0_0_16px_rgba(59,130,246,0.25)]">
                <Plus className="w-3.5 h-3.5" /> Add Service
              </Button>
            </div>
          </div>

          <UserServiceCatalog
            grouped={grouped}
            isAdmin={true}
            onEdit={openEdit}
            onDelete={(id) => deleteCat.mutate(id)}
            onEditMain={editMainCategory}
            onDeleteMain={deleteMainCategory}
            onEditSub={editSubCategory}
            onDeleteSub={deleteSubCategory}
          />
      </>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl bg-[#0F172A] border border-[#2D3748]">
          <DialogHeader><DialogTitle className="text-white">{editItem ? 'Edit Service' : 'Add Service'}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            {[{ key: 'main_category', label: 'Main Category (e.g. TASHEEL)', ph: 'TASHEEL' }, { key: 'sub_category', label: 'Sub Category (e.g. VISA)', ph: 'VISA' }, { key: 'service_type', label: 'Service Type (e.g. URGENT)', ph: 'URGENT' }].map((field) => (
              <div key={field.key} className="space-y-1">
                <Label className="text-xs text-slate-400">{field.label}</Label>
                <Input value={form[field.key]} onChange={(e) => set(field.key, e.target.value.toUpperCase())} placeholder={field.ph} className="bg-[#1E293B] border-[#2D3748] text-white placeholder:text-slate-600 focus:border-blue-500" />
              </div>
            ))}
            <div className="space-y-1">
              <Label className="text-xs text-slate-400">Description (optional)</Label>
              <Textarea value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Short description of this service..." className="min-h-16 bg-[#1E293B] border-[#2D3748] text-white placeholder:text-slate-600 focus:border-blue-500" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-400 flex items-center gap-1.5"><Link className="w-3 h-3" /> Service Link (URL)</Label>
              <Input value={form.service_link || ''} onChange={(e) => set('service_link', e.target.value)} placeholder="https://..." className="bg-[#1E293B] border-[#2D3748] text-white placeholder:text-slate-600 focus:border-blue-500 font-mono text-xs" />
              <p className="text-[10px] text-slate-500">This link will appear as a button when this service is selected in a new transaction.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs text-slate-400">Customer Price (AED)</Label><Input type="number" value={form.received_price} onChange={(e) => set('received_price', parseFloat(e.target.value) || 0)} className="bg-[#1E293B] border-[#2D3748] text-white focus:border-blue-500" /></div>
              <div className="space-y-1"><Label className="text-xs text-slate-400">Govt Fees (AED)</Label><Input type="number" value={form.deducted_price} onChange={(e) => set('deducted_price', parseFloat(e.target.value) || 0)} className="bg-[#1E293B] border-[#2D3748] text-white focus:border-blue-500" /></div>
            </div>

            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-2 text-center text-sm text-emerald-400 font-semibold">Profit: {(form.received_price - form.deducted_price).toFixed(2)} AED</div>
            <Button onClick={() => {
              if (!form.main_category || !form.sub_category || !form.service_type) { toast({ title: 'Fill all fields', variant: 'destructive' }); return; }
              saveCat.mutate(form);
            }} disabled={saveCat.isPending} className="bg-blue-600 hover:bg-blue-500 text-white border-0 btn-lightning">
              {editItem ? 'Update Service' : 'Save Service'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CsvImportModal open={csvModalOpen} onOpenChange={setCsvModalOpen} existingServices={categories} onImport={handleImportRow} />
    </div>
  );
}