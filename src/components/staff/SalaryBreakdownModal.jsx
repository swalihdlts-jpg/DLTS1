import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { X, Plus, Trash2, Save, Loader2, TrendingUp, Wallet, BadgeMinus, BadgeCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import moment from 'moment';

const DEFAULT_TIERS = [
  { threshold: 5000, commission: 300 },
  { threshold: 10000, commission: 600 },
  { threshold: 15000, commission: 900 },
];

function money(v) {
  return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function SalaryBreakdownModal({ open, onClose, staffEmail, staffName, transactions = [] }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState(moment().format('YYYY-MM'));

  // Derive date range from period (YYYY-MM)
  const periodStart = moment(period, 'YYYY-MM').startOf('month').format('YYYY-MM-DD');
  const periodEnd = moment(period, 'YYYY-MM').endOf('month').format('YYYY-MM-DD');

  const { data: salaryRecords = [] } = useQuery({
    queryKey: ['staff-salary', staffEmail],
    queryFn: () => base44.entities.StaffSalary.filter({ staff_email: staffEmail }),
    enabled: open && !!staffEmail,
  });

  const salaryRecord = salaryRecords[0] || null;

  // Local editable state (admin only)
  const [editBase, setEditBase] = useState('');
  const [editTiers, setEditTiers] = useState(null);
  const [editingBase, setEditingBase] = useState(false);
  const [editingTiers, setEditingTiers] = useState(false);
  const [newDeduction, setNewDeduction] = useState({ description: '', amount: '', date: moment().format('YYYY-MM-DD') });
  const [addingDeduction, setAddingDeduction] = useState(false);

  const baseSalary = Number(salaryRecord?.base_salary || 0);
  const tiers = salaryRecord?.commission_tiers?.length ? salaryRecord.commission_tiers : DEFAULT_TIERS;
  const allDeductions = salaryRecord?.deductions || [];

  // Filter deductions to selected period
  const deductions = useMemo(() => allDeductions.filter(d => {
    if (!d.date) return true;
    return d.date >= periodStart && d.date <= periodEnd;
  }), [allDeductions, periodStart, periodEnd]);

  // Calculate profit from transactions in this period
  const periodProfit = useMemo(() => {
    return transactions
      .filter(tx => {
        const d = (tx.date || tx.created_date || '').slice(0, 10);
        return d >= periodStart && d <= periodEnd && !tx.is_muted;
      })
      .reduce((sum, tx) => sum + Number(tx.profit || 0), 0);
  }, [transactions, periodStart, periodEnd]);

  // Commission calculation
  const { earnedCommission, reachedTiers, nextTier } = useMemo(() => {
    const sorted = [...tiers].sort((a, b) => a.threshold - b.threshold);
    const reached = sorted.filter(t => periodProfit >= t.threshold);
    const next = sorted.find(t => periodProfit < t.threshold) || null;
    const earned = reached.length > 0 ? reached[reached.length - 1].commission : 0;
    return { earnedCommission: earned, reachedTiers: reached, nextTier: next };
  }, [tiers, periodProfit]);

  const totalDeductions = deductions.reduce((s, d) => s + Number(d.amount || 0), 0);
  const netPayable = baseSalary + earnedCommission - totalDeductions;

  // Mutations
  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (salaryRecord) {
        return base44.entities.StaffSalary.update(salaryRecord.id, payload);
      } else {
        return base44.entities.StaffSalary.create({ staff_email: staffEmail, staff_name: staffName, ...payload });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-salary', staffEmail] }),
  });

  const handleSaveBase = async () => {
    await saveMutation.mutateAsync({ base_salary: Number(editBase || 0), commission_tiers: tiers, deductions: allDeductions });
    setEditingBase(false);
  };

  const handleSaveTiers = async () => {
    await saveMutation.mutateAsync({ base_salary: baseSalary, commission_tiers: editTiers, deductions: allDeductions });
    setEditingTiers(false);
  };

  const handleAddDeduction = async () => {
    if (!newDeduction.description || !newDeduction.amount) return;
    const updated = [...allDeductions, { id: Date.now().toString(), ...newDeduction, amount: Number(newDeduction.amount) }];
    await saveMutation.mutateAsync({ base_salary: baseSalary, commission_tiers: tiers, deductions: updated });
    setNewDeduction({ description: '', amount: '', date: moment().format('YYYY-MM-DD') });
    setAddingDeduction(false);
  };

  const handleRemoveDeduction = async (id) => {
    const updated = allDeductions.filter(d => d.id !== id);
    await saveMutation.mutateAsync({ base_salary: baseSalary, commission_tiers: tiers, deductions: updated });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
        style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 32px 80px rgba(0,0,0,0.7)' }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-sm font-black text-white">Salary & Commission</h2>
            <p className="text-[10px] text-white/40 mt-0.5">{staffName || staffEmail}</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={period}
              onChange={e => setPeriod(e.target.value)}
              className="h-8 rounded-xl border border-white/10 bg-white/5 px-2 text-xs text-white outline-none focus:border-cyan-500/50"
            />
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

          {/* Base Salary */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">Base Salary</span>
              </div>
              {isAdmin && !editingBase && (
                <button onClick={() => { setEditBase(baseSalary); setEditingBase(true); }}
                  className="text-[10px] text-white/30 hover:text-cyan-400 transition-colors">Edit</button>
              )}
            </div>
            {editingBase ? (
              <div className="flex gap-2">
                <Input type="number" value={editBase} onChange={e => setEditBase(e.target.value)}
                  className="h-8 text-sm bg-white/5 border-white/10 text-white font-mono" placeholder="0.00" />
                <button onClick={handleSaveBase} disabled={saveMutation.isPending}
                  className="flex items-center gap-1 px-3 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold hover:bg-cyan-500/30 transition-colors">
                  {saveMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                </button>
                <button onClick={() => setEditingBase(false)} className="px-2 h-8 text-white/30 hover:text-white text-xs">✕</button>
              </div>
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-white font-mono">{money(baseSalary)}</span>
                <span className="text-xs text-white/40">AED / month</span>
              </div>
            )}
          </section>

          <div className="h-px bg-white/[0.06]" />

          {/* Commission Tiers */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Commission Tiers</span>
              </div>
              {isAdmin && !editingTiers && (
                <button onClick={() => { setEditTiers(tiers.map(t => ({ ...t }))); setEditingTiers(true); }}
                  className="text-[10px] text-white/30 hover:text-emerald-400 transition-colors">Edit Tiers</button>
              )}
            </div>

            {/* Current profit progress */}
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-white/50">Period Profit</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">{money(periodProfit)} AED</span>
              </div>
              {nextTier ? (
                <>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, (periodProfit / nextTier.threshold) * 100)}%` }} />
                  </div>
                  <p className="text-[10px] text-white/30 mt-1.5">
                    {money(periodProfit)} / {money(nextTier.threshold)} AED to next commission (+{money(nextTier.commission)} AED)
                  </p>
                </>
              ) : (
                <p className="text-[10px] text-emerald-400 font-semibold">🎯 All tiers reached!</p>
              )}
            </div>

            {/* Tier list */}
            {editingTiers ? (
              <div className="space-y-2">
                {editTiers.map((tier, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-[10px] text-white/30 w-4">{i + 1}.</span>
                    <Input type="number" value={tier.threshold} placeholder="Threshold (AED)"
                      onChange={e => setEditTiers(prev => prev.map((t, j) => j === i ? { ...t, threshold: Number(e.target.value) } : t))}
                      className="h-7 text-xs bg-white/5 border-white/10 text-white font-mono" />
                    <Input type="number" value={tier.commission} placeholder="Commission (AED)"
                      onChange={e => setEditTiers(prev => prev.map((t, j) => j === i ? { ...t, commission: Number(e.target.value) } : t))}
                      className="h-7 text-xs bg-white/5 border-white/10 text-white font-mono" />
                    <button onClick={() => setEditTiers(prev => prev.filter((_, j) => j !== i))}
                      className="text-red-400/60 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button onClick={() => setEditTiers(prev => [...prev, { threshold: 0, commission: 0 }])}
                    className="flex items-center gap-1 text-[10px] text-white/40 hover:text-white transition-colors">
                    <Plus className="w-3 h-3" /> Add Tier
                  </button>
                  <button onClick={handleSaveTiers} disabled={saveMutation.isPending}
                    className="ml-auto flex items-center gap-1 px-3 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold hover:bg-emerald-500/30">
                    {saveMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                  </button>
                  <button onClick={() => setEditingTiers(false)} className="px-2 h-7 text-white/30 hover:text-white text-xs">✕</button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {tiers.map((tier, i) => {
                  const reached = periodProfit >= tier.threshold;
                  return (
                    <div key={i} className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${reached ? 'border-emerald-500/30 bg-emerald-500/[0.08]' : 'border-white/[0.05] bg-white/[0.02]'}`}>
                      <div className="flex items-center gap-2">
                        {reached ? <BadgeCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />}
                        <span className={`text-xs ${reached ? 'text-emerald-300 font-semibold' : 'text-white/40'}`}>
                          Profit ≥ {money(tier.threshold)} AED
                        </span>
                      </div>
                      <span className={`text-xs font-mono font-bold ${reached ? 'text-emerald-400' : 'text-white/30'}`}>
                        +{money(tier.commission)} AED
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="h-px bg-white/[0.06]" />

          {/* Deductions */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <BadgeMinus className="w-3.5 h-3.5 text-red-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-red-400">Deductions</span>
                {deductions.length > 0 && <span className="text-[10px] text-white/30">({deductions.length})</span>}
              </div>
              {isAdmin && (
                <button onClick={() => setAddingDeduction(v => !v)}
                  className="text-[10px] text-white/30 hover:text-red-400 transition-colors flex items-center gap-0.5">
                  <Plus className="w-3 h-3" /> Add
                </button>
              )}
            </div>

            {addingDeduction && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-3 mb-2 space-y-2">
                <Input value={newDeduction.description} onChange={e => setNewDeduction(p => ({ ...p, description: e.target.value }))}
                  placeholder="Description (e.g. Advance taken)" className="h-8 text-xs bg-white/5 border-white/10 text-white" />
                <div className="flex gap-2">
                  <Input type="number" value={newDeduction.amount} onChange={e => setNewDeduction(p => ({ ...p, amount: e.target.value }))}
                    placeholder="Amount (AED)" className="h-8 text-xs bg-white/5 border-white/10 text-white font-mono flex-1" />
                  <Input type="date" value={newDeduction.date} onChange={e => setNewDeduction(p => ({ ...p, date: e.target.value }))}
                    className="h-8 text-xs bg-white/5 border-white/10 text-white" />
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setAddingDeduction(false)} className="text-xs text-white/30 hover:text-white">Cancel</button>
                  <button onClick={handleAddDeduction} disabled={saveMutation.isPending}
                    className="flex items-center gap-1 px-3 h-7 rounded-lg bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-bold hover:bg-red-500/30">
                    {saveMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                  </button>
                </div>
              </div>
            )}

            {deductions.length === 0 ? (
              <p className="text-xs text-white/20 italic">No deductions for this period.</p>
            ) : (
              <div className="space-y-1.5">
                {deductions.map((d) => (
                  <div key={d.id} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-red-500/10 bg-red-500/[0.04]">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-red-300 font-semibold truncate">{d.description}</p>
                      {d.date && <p className="text-[10px] text-white/25">{moment(d.date).format('DD MMM YYYY')}</p>}
                    </div>
                    <span className="text-xs font-mono font-bold text-red-400 shrink-0">−{money(d.amount)} AED</span>
                    {isAdmin && (
                      <button onClick={() => handleRemoveDeduction(d.id)} className="text-red-500/40 hover:text-red-400 shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="h-px bg-white/[0.06]" />

          {/* Net Summary */}
          <section>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 space-y-2.5">
              <SummaryRow label="Base Salary" value={baseSalary} color="text-cyan-300" prefix="+" />
              <SummaryRow label="Commission" value={earnedCommission} color="text-emerald-400" prefix="+" />
              <SummaryRow label="Deductions" value={totalDeductions} color="text-red-400" prefix="−" />
              <div className="h-px bg-white/10 my-1" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-white">Net Payable</span>
                <span className={`text-2xl font-black font-mono ${netPayable >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {money(netPayable)} <span className="text-xs font-normal text-white/40">AED</span>
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value, color, prefix }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-white/50">{label}</span>
      <span className={`font-mono font-semibold ${color}`}>{prefix} {Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED</span>
    </div>
  );
}