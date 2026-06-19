import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { isAdminUser } from '@/lib/roles';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Users, Mail, LogIn, LogOut, Clock, UserPlus, Search,
  CalendarDays, Pencil, Check, KeyRound, Camera, User, MessageSquare,
  Wallet, Plane, Activity, Eye, Download
} from 'lucide-react';
import { downloadSalaryPdf } from '@/components/common/exportPdf';
import moment from 'moment';

// ─────────────────────────────────────────────────────────────────────────────
// InviteDialog — Admin fills Name + Email, sends invite link
// ─────────────────────────────────────────────────────────────────────────────
function InviteDialog({ open, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [portalMobile, setPortalMobile] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  // Reset form every time the dialog opens
  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setRole('user');
      setPortalMobile('');
      setAvatarUrl('');
      setMsg(null);
      setBusy(false);
    }
  }, [open]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setAvatarUrl(file_url);
    } catch {
      setMsg({ type: 'error', text: 'Failed to upload image.' });
    }
    setUploading(false);
  };

  const handleInvite = async () => {
    if (!email.trim()) { setMsg({ type: 'error', text: 'Email is required.' }); return; }
    setBusy(true);
    setMsg(null);
    try {
      await base44.users.inviteUser(email.trim(), role);
      // Wait briefly for user record to be created, then update profile/portal fields
      setTimeout(async () => {
        try {
          const users = await base44.entities.User.filter({ email: email.trim() });
          if (users.length > 0) {
            await base44.functions.invoke('adminUpdateStaff', {
              userId: users[0].id,
              full_name: name.trim(),
              avatar_url: avatarUrl || '',
              role,
              portal_mobile: portalMobile.trim(),
            });
            onSaved();
          }
        } catch {
          // Profile update failed silently, invite was still sent
        }
      }, 2000);
      setMsg({
        type: 'success',
        text: `Invite sent to ${email.trim()}! They'll receive an email with a verification link. After clicking it, they can log in with their email and set their password.`
      });
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Failed to send invitation.' });
    }
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <UserPlus className="w-4 h-4 text-primary" /> Add Staff / Portal User
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">

          {/* Avatar upload */}
          <div className="flex flex-col items-center gap-2">
            <label className="cursor-pointer group relative">
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-primary/30 group-hover:border-primary/60 bg-primary/5 flex items-center justify-center overflow-hidden transition-all">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                ) : uploading ? (
                  <div className="w-4 h-4 border-2 border-primary/40 border-t-primary rounded-full animate-spin" />
                ) : (
                  <Camera className="w-5 h-5 text-primary/40 group-hover:text-primary/70 transition-colors" />
                )}
              </div>
              {avatarUrl && (
                <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <Camera className="w-2.5 h-2.5 text-white" />
                </div>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploading} />
            </label>
            <p className="text-[10px] text-white/30">Profile picture (optional)</p>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label className="text-xs text-white/50 flex items-center gap-1">
              <User className="w-3 h-3" /> Full Name (optional)
            </label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Ahmed Al Mansouri"
              className="text-sm"
            />
          </div>

          {/* Email */}
          <div className="space-y-1">
            <label className="text-xs text-white/50 flex items-center gap-1">
              <Mail className="w-3 h-3" /> Email Address *
            </label>
            <Input
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="staff@example.com"
              type="email"
              onKeyDown={e => e.key === 'Enter' && !busy && handleInvite()}
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-white/50">User Type</label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="user">Staff User</SelectItem>
                  <SelectItem value="customer_portal">Customer Portal</SelectItem>
                  <SelectItem value="vendor_portal">Vendor Portal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(role === 'customer_portal' || role === 'vendor_portal') && (
              <div className="space-y-1">
                <label className="text-xs text-white/50">Portal Mobile *</label>
                <Input
                  value={portalMobile}
                  onChange={e => setPortalMobile(e.target.value)}
                  placeholder="e.g. 0501234567"
                  className="text-sm"
                />
              </div>
            )}
          </div>

          {/* Info box */}
          <div className="rounded-lg bg-primary/5 border border-primary/15 p-3">
            <p className="text-[11px] text-white/50 leading-relaxed">
              <span className="text-primary/80 font-medium">How it works:</span> Choose Staff, Customer Portal, or Vendor Portal. Portal users only see records matching their mobile number.
            </p>
          </div>

          {/* Message */}
          {msg && (
            <div className={`text-xs px-3 py-2.5 rounded-lg border leading-relaxed ${
              msg.type === 'success'
                ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                : 'text-rose-400 bg-rose-500/10 border-rose-500/20'
            }`}>
              {msg.text}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 text-white/60">
              {msg?.type === 'success' ? 'Close' : 'Cancel'}
            </Button>
            {!msg?.type && (
              <Button
                onClick={handleInvite}
                disabled={busy || !email.trim() || ((role === 'customer_portal' || role === 'vendor_portal') && !portalMobile.trim())}
                className="flex-1 bg-primary hover:bg-primary/90 text-white font-semibold btn-lightning"
              >
                {busy ? (
                 <span className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending Invite...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5" /> Send Invite
                  </span>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EditStaffDialog — Change name/photo + send password reset email
// ─────────────────────────────────────────────────────────────────────────────
function EditStaffDialog({ staff, open, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('user');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [salaryAmount, setSalaryAmount] = useState(0);
  const [annualLeaveDays, setAnnualLeaveDays] = useState(30);
  const [leaveUsedDays, setLeaveUsedDays] = useState(0);
  const [staffPosition, setStaffPosition] = useState('');
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (staff && open) {
      setName(staff.display_name || staff.full_name || '');
      setRole(staff.role || 'user');
      setAvatarUrl(staff.avatar_url || '');
      setSalaryAmount(staff.salary_amount || 0);
      setAnnualLeaveDays(staff.annual_leave_days ?? 30);
      setLeaveUsedDays(staff.leave_used_days || 0);
      setStaffPosition(staff.staff_position || '');
      setMsg(null);
      setBusy(false);
      setResetting(false);
    }
  }, [staff, open]);

  if (!staff) return null;

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setAvatarUrl(file_url);
    } catch {
      setMsg({ type: 'error', text: 'Image upload failed.' });
    }
    setUploading(false);
  };

  const handleSave = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await base44.functions.invoke('adminUpdateStaff', {
        userId: staff.id,
        full_name: name,
        avatar_url: avatarUrl || '',
        role,
        salary_amount: salaryAmount,
        annual_leave_days: annualLeaveDays,
        leave_used_days: leaveUsedDays,
        staff_position: staffPosition,
      });
      setMsg({ type: 'success', text: 'Account updated successfully.' });
      onSaved();
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Update failed.' });
    }
    setBusy(false);
  };

  const handlePasswordReset = async () => {
    setResetting(true);
    setMsg(null);
    try {
      await base44.functions.invoke('adminUpdateStaff', {
        action: 'resetPassword',
        targetEmail: staff.email,
      });
      setMsg({ type: 'success', text: `Password reset email sent to ${staff.email}. They'll receive a link to set a new password.` });
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Failed to send reset email.' });
    }
    setResetting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Pencil className="w-4 h-4 text-primary" /> Edit Staff Account
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">

          {/* Avatar */}
          <div className="flex flex-col items-center gap-2">
            <label className="cursor-pointer group relative">
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-primary/30 group-hover:border-primary/60 bg-primary/5 flex items-center justify-center overflow-hidden transition-all">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
                ) : uploading ? (
                  <div className="w-4 h-4 border-2 border-primary/40 border-t-primary rounded-full animate-spin" />
                ) : (
                  <span className="text-2xl font-bold text-primary/50">
                    {(staff.display_name || staff.full_name || staff.email)?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>
              <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                <Camera className="w-2.5 h-2.5 text-white" />
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploading} />
            </label>
            <p className="text-[10px] text-white/30">Click to change photo</p>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label className="text-xs text-white/50 flex items-center gap-1">
              <User className="w-3 h-3" /> Full Name
            </label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" className="text-sm" />
          </div>

          {/* Email (readonly) */}
          <div className="space-y-1">
            <label className="text-xs text-white/50 flex items-center gap-1">
              <Mail className="w-3 h-3" /> Email
            </label>
            <Input value={staff.email} disabled className="text-sm opacity-40 cursor-not-allowed" />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-white/50">Role</label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="user">Staff User</SelectItem>
                <SelectItem value="customer_portal">Customer Portal</SelectItem>
                <SelectItem value="vendor_portal">Vendor Portal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-white/50 flex items-center gap-1"><Wallet className="w-3 h-3" /> Salary</label>
              <Input type="number" value={salaryAmount} onChange={e => setSalaryAmount(e.target.value)} placeholder="Monthly salary" className="text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/50 flex items-center gap-1"><User className="w-3 h-3" /> Position</label>
              <Input value={staffPosition} onChange={e => setStaffPosition(e.target.value)} placeholder="Job title" className="text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/50 flex items-center gap-1"><Plane className="w-3 h-3" /> Annual Leave</label>
              <Input type="number" value={annualLeaveDays} onChange={e => setAnnualLeaveDays(e.target.value)} placeholder="Total days" className="text-sm" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/50 flex items-center gap-1"><Plane className="w-3 h-3" /> Used Leave</label>
              <Input type="number" value={leaveUsedDays} onChange={e => setLeaveUsedDays(e.target.value)} placeholder="Used days" className="text-sm" />
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border/40" />

          {/* Password reset */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <p className="text-xs font-semibold text-white/70">Password Reset</p>
            </div>
            <p className="text-[11px] text-white/35 leading-relaxed">
              Send a password reset link to this staff member's email. They'll click it to set a new password and log in.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePasswordReset}
              disabled={resetting}
              className="w-full text-amber-400 border-amber-500/20 hover:bg-amber-500/10 hover:text-amber-300 text-xs"
            >
              {resetting ? (
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                  Sending...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <KeyRound className="w-3 h-3" /> Send Password Reset Email
                </span>
              )}
            </Button>
          </div>

          {/* Message */}
          {msg && (
            <div className={`text-xs px-3 py-2.5 rounded-lg border leading-relaxed ${
              msg.type === 'success'
                ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                : 'text-rose-400 bg-rose-500/10 border-rose-500/20'
            }`}>
              {msg.text}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1 text-white/60">Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={busy}
              className="flex-1 bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              {busy ? (
                <span className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5" /> Save Changes
                </span>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// StaffCard
// ─────────────────────────────────────────────────────────────────────────────
function StaffCard({ staff, logs, salaryPayments = [], onEdit, onMessage }) {
  const [openPanel, setOpenPanel] = useState(null);
  const [logDate, setLogDate] = useState(moment().format('YYYY-MM-DD'));
  const [logType, setLogType] = useState('all');
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
  const monthKey = moment().format('YYYY-MM');
  const staffLogs = logs.filter(l => l.staff_email === staff.email);
  const todayLogs = staffLogs.filter(l => l.date === todayStr);
  const monthLogs = staffLogs.filter(l => l.date?.startsWith(monthKey));
  const firstLogin = [...todayLogs].filter(l => l.event === 'login').sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))[0];
  const latestLogin = [...todayLogs].filter(l => l.event === 'login').sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  const lastSignout = [...todayLogs].filter(l => l.event === 'logout' && l.logout_type === 'manual').sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  const lastLogout = [...todayLogs].filter(l => l.event === 'logout' && l.logout_type !== 'manual').sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  const latestEnd = [lastSignout, lastLogout].filter(Boolean).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  const isOnline = latestLogin && (!latestEnd || new Date(latestLogin.timestamp) > new Date(latestEnd.timestamp));
  const attendanceDays = new Set(monthLogs.filter(l => l.event === 'login').map(l => l.date)).size;
  const annualLeave = staff.annual_leave_days ?? 30;
  const usedLeave = staff.leave_used_days || 0;
  const remainingLeave = Math.max(annualLeave - usedLeave, 0);
  const recentLogs = [...staffLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 8);
  const filteredCardLogs = staffLogs.filter(log => {
    const matchesDate = !logDate || log.date === logDate;
    const matchesType = logType === 'all' || (logType === 'login' ? log.event === 'login' : logType === 'signout' ? log.event === 'logout' && log.logout_type === 'manual' : log.event === 'logout' && log.logout_type !== 'manual');
    return matchesDate && matchesType;
  }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const staffSalaryPayments = salaryPayments.filter(payment => payment.staff_email === staff.email).sort((a, b) => new Date(b.date) - new Date(a.date));
  const togglePanel = (panel) => setOpenPanel(current => current === panel ? null : panel);

  return (
    <div className="group overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/80 p-4 shadow-2xl transition-all hover:-translate-y-1 hover:border-cyan-300/30 hover:shadow-cyan-950/40">
      <div className="relative rounded-[1.6rem] bg-white/[0.04] p-4 ring-1 ring-white/10 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-16 w-16 rounded-2xl bg-cyan-400/15 border border-cyan-200/20 flex items-center justify-center overflow-hidden shrink-0 shadow-lg shadow-cyan-950/40">
              {staff.avatar_url ? (
                <img src={staff.avatar_url} alt={staff.display_name || staff.full_name || staff.email} className="w-full h-full object-cover" />
              ) : (
                <span className="text-cyan-200 font-extrabold text-xl">
                  {(staff.display_name || staff.full_name || staff.email)?.[0]?.toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold text-white truncate">{staff.display_name || staff.full_name || 'No Name Set'}</p>
              <p className="text-xs text-cyan-100/60 truncate">{staff.staff_position || staff.role || 'Staff Member'}</p>
              <p className="text-[11px] text-white/35 truncate">{staff.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Badge className={isOnline ? 'bg-emerald-400/15 text-emerald-200 border-emerald-300/25 text-[10px] shadow-[0_0_18px_rgba(52,211,153,0.25)]' : 'bg-slate-700/60 text-slate-300 border-slate-500/20 text-[10px]'}>
              {isOnline ? '● Active Now' : '○ Offline'}
            </Badge>
            <button onClick={() => onMessage(staff)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/45 hover:text-emerald-200 hover:bg-emerald-400/10 transition-all" title="Message staff">
              <MessageSquare className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onEdit(staff)} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/45 hover:text-cyan-200 hover:bg-cyan-400/10 transition-all" title="Edit staff">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => togglePanel('salary')} className="rounded-2xl bg-white/[0.05] p-3 text-left ring-1 ring-white/10 hover:bg-cyan-300/10 transition-colors">
            <Wallet className="w-4 h-4 text-cyan-200 mb-2" />
            <p className="text-[10px] uppercase tracking-wide text-white/35">Salary</p>
            <p className="text-sm font-bold text-white">AED {(staff.salary_amount || 0).toLocaleString()}</p>
          </button>
          <button onClick={() => togglePanel('leave')} className="rounded-2xl bg-white/[0.05] p-3 text-left ring-1 ring-white/10 hover:bg-amber-300/10 transition-colors">
            <Plane className="w-4 h-4 text-amber-200 mb-2" />
            <p className="text-[10px] uppercase tracking-wide text-white/35">Leave</p>
            <p className="text-sm font-bold text-white">{remainingLeave}/{annualLeave} days</p>
          </button>
          <button onClick={() => togglePanel('attendance')} className="rounded-2xl bg-white/[0.05] p-3 text-left ring-1 ring-white/10 hover:bg-emerald-300/10 transition-colors">
            <Activity className="w-4 h-4 text-emerald-200 mb-2" />
            <p className="text-[10px] uppercase tracking-wide text-white/35">Attendance</p>
            <p className="text-sm font-bold text-white">{attendanceDays} days</p>
          </button>
          <button onClick={() => togglePanel('logs')} className="rounded-2xl bg-white/[0.05] p-3 text-left ring-1 ring-white/10 hover:bg-violet-300/10 transition-colors">
            <Clock className="w-4 h-4 text-violet-200 mb-2" />
            <p className="text-[10px] uppercase tracking-wide text-white/35">Today</p>
            <p className="text-sm font-bold text-white">{firstLogin ? moment(firstLogin.timestamp).format('h:mm A') : 'No login'}</p>
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl bg-cyan-300/10 px-3 py-2 text-xs text-cyan-100/80">
          <span className="flex items-center gap-2"><Eye className="w-3.5 h-3.5" /> Click any summary card to view details</span>
          <span>{recentLogs.length} recent logs</span>
        </div>

        {openPanel && (
          <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
            {openPanel === 'salary' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-cyan-100">Previous salary payments</p>
                  <button type="button" onClick={() => downloadSalaryPdf(staff, staffSalaryPayments)} className="inline-flex items-center gap-1 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-bold text-cyan-100 hover:bg-cyan-300/15">
                    <Download className="w-3 h-3" /> PDF
                  </button>
                </div>
                {staffSalaryPayments.length === 0 ? <p className="text-xs text-white/35">No salary payment records yet.</p> : staffSalaryPayments.slice(0, 8).map(payment => (
                  <div key={payment.id} className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
                    <div><p className="text-xs font-semibold text-white">{payment.period_label || 'Salary Payment'}</p><p className="text-[10px] text-white/35">{moment(payment.date).format('DD MMM YYYY')} · {payment.payment_mode}</p></div>
                    <p className="text-xs font-bold text-emerald-200">AED {(payment.amount || 0).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
            {openPanel === 'leave' && <div className="rounded-xl bg-black/20 px-3 py-3 text-xs text-white/70">Annual leave: <b>{annualLeave}</b> days · Used: <b>{usedLeave}</b> days · Balance: <b>{remainingLeave}</b> days</div>}
            {openPanel === 'attendance' && <div className="rounded-xl bg-black/20 px-3 py-3 text-xs text-white/70">This month attendance: <b>{attendanceDays}</b> working days based on login records.</div>}
            {openPanel === 'logs' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={logDate} onChange={e => setLogDate(e.target.value)} className="text-xs" />
                  <Select value={logType} onValueChange={setLogType}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Logs</SelectItem>
                      <SelectItem value="login">Login</SelectItem>
                      <SelectItem value="signout">Signout</SelectItem>
                      <SelectItem value="autologout">Auto Logout</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {filteredCardLogs.length === 0 ? <p className="text-xs text-white/35 text-center py-3">No logs for selected filter.</p> : filteredCardLogs.map((log, index) => (
                  <div key={`${log.id || log.timestamp}-${index}`} className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center ${log.event === 'login' ? 'bg-emerald-400/15 text-emerald-200' : 'bg-rose-400/15 text-rose-200'}`}>{log.event === 'login' ? <LogIn className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}</div>
                      <div><p className="text-xs font-semibold text-white">{log.event === 'login' ? 'Login' : log.logout_type === 'manual' ? 'Signout' : 'Auto Logout'}</p><p className="text-[10px] text-white/35">{moment(log.timestamp).format('DD MMM YYYY')}</p></div>
                    </div>
                    <p className="text-xs text-white/50">{moment(log.timestamp).format('h:mm:ss A')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────
export default function StaffManagement() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editStaff, setEditStaff] = useState(null);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState(moment().format('YYYY-MM-DD'));
  const [toDate, setToDate] = useState(moment().format('YYYY-MM-DD'));
  const [staffFilter, setStaffFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['staff-logs'],
    queryFn: () => base44.entities.StaffLog.list('-timestamp', 500),
  });

  const { data: salaryPayments = [] } = useQuery({
    queryKey: ['salary-payments'],
    queryFn: () => base44.entities.SalaryPayment.list('-date', 300),
  });

  if (!isAdminUser(user)) return <Navigate to="/" replace />;

  const staffUsers = users;
  const filteredStaff = staffUsers.filter(u =>
    (u.display_name?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (u.full_name?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (u.email?.toLowerCase() || '').includes(search.toLowerCase())
  );
  const getStaffName = (email) => staffUsers.find(s => s.email === email)?.display_name || staffUsers.find(s => s.email === email)?.full_name;
  const getStaffAvatar = (email) => staffUsers.find(s => s.email === email)?.avatar_url;
  const matchesEventFilter = (log) => {
    if (eventFilter === 'all') return true;
    if (eventFilter === 'login') return log.event === 'login';
    if (eventFilter === 'signout') return log.event === 'logout' && log.logout_type === 'manual';
    if (eventFilter === 'autologout') return log.event === 'logout' && log.logout_type !== 'manual';
    return true;
  };
  const filteredLogs = logs.filter(l =>
    l.date >= fromDate &&
    l.date <= toDate &&
    (staffFilter === 'all' || l.staff_email === staffFilter) &&
    matchesEventFilter(l)
  );
  const invalidateUsers = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['staff-logs'] });
    queryClient.invalidateQueries({ queryKey: ['salary-payments'] });
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Staff Management</h1>
          <p className="text-sm text-white/40">{staffUsers.length} staff / portal {staffUsers.length === 1 ? 'account' : 'accounts'}</p>
        </div>
        <Button
          onClick={() => setInviteOpen(true)}
          className="gap-2 bg-primary hover:bg-primary/90 text-white font-semibold btn-lightning"
        >
          <UserPlus className="w-4 h-4" /> Add Staff
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30 pointer-events-none" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search staff..."
          className="pl-9 text-sm"
        />
      </div>

      {/* Staff Grid */}
      {filteredStaff.length === 0 ? (
        <div className="rounded-xl border border-border/50 bg-card p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-white/10 mx-auto" />
          <p className="text-white/30 text-sm">
            {search ? 'No staff match your search.' : 'No staff accounts yet. Click "Add Staff" to get started.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredStaff.map(s => (
            <StaffCard key={s.id} staff={s} logs={logs} salaryPayments={salaryPayments} onEdit={setEditStaff} onMessage={(staff) => navigate(`/messages?to=${encodeURIComponent(staff.email)}`)} />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <InviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSaved={invalidateUsers}
      />
      <EditStaffDialog
        staff={editStaff}
        open={!!editStaff}
        onClose={() => setEditStaff(null)}
        onSaved={invalidateUsers}
      />
    </div>
  );
}