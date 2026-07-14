import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { UserCircle2, Trash2, CheckCircle2, Settings } from 'lucide-react';
import ThemeSelector from '@/components/settings/ThemeSelector';
import AppearanceControls from '@/components/settings/AppearanceControls';

export default function AccountSettings() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleDialogClose = () => {
    setDeleteDialog(false);
    setSubmitted(false);
    setReason('');
  };

  const handleRequestDeletion = async () => {
    if (!reason.trim() || reason.trim().length < 5) {
      toast({
        title: 'Invalid reason',
        description: 'Please provide a reason (at least 5 characters)',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      // Send deletion request email to admin
      await base44.integrations.Core.SendEmail({
        to: 'admin@dltsoffice.com',
        subject: `Account Deletion Request — ${user?.full_name || user?.email}`,
        body: `User: ${user?.full_name || 'Unknown'}\nEmail: ${user?.email}\nUser ID: ${user?.id || 'N/A'}\n\nDeletion Reason:\n${reason.trim()}\n\nPlease review and process this request.`,
      });

      setSubmitted(true);
      toast({
        title: 'Request submitted',
        description: 'An admin will review your deletion request shortly.',
        duration: 5000,
      });

      // Logout after 2 seconds
      setTimeout(() => {
        handleDialogClose();
        logout();
      }, 2000);

    } catch (error) {
      console.error('Deletion request error:', error);
      toast({
        title: 'Submission failed',
        description: error instanceof Error ? error.message : 'Failed to submit deletion request. Please try again.',
        variant: 'destructive',
      });
      setSubmitting(false);
    }
  };

  const canSubmit = reason.trim().length >= 5;

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="w-6 h-6 text-cyan-300" /> Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your profile, themes, and account preferences</p>
      </div>

      {/* Profile card */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white/70 uppercase tracking-widest">Profile</h2>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary/30 to-cyan-500/20 border border-primary/20 flex items-center justify-center shrink-0">
            <UserCircle2 className="w-8 h-8 text-primary" />
          </div>
          <div>
            <p className="font-semibold text-white">{user?.full_name || '—'}</p>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/20 mt-1 inline-block">
              {user?.role || 'user'}
            </span>
          </div>
        </div>
      </Card>

      <ThemeSelector />
      <AppearanceControls />

      {/* Danger zone */}
      <Card className="p-5 space-y-4 border-red-500/20 bg-red-500/[0.03]">
        <h2 className="text-sm font-semibold text-red-400 uppercase tracking-widest">Danger Zone</h2>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white/80">Request Account Deletion</p>
            <p className="text-xs text-muted-foreground mt-0.5">Submit a request to permanently delete your account and all associated data.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 text-red-400 border-red-500/30 hover:bg-red-500/15 hover:border-red-500/50 gap-1.5 select-none"
            onClick={() => setDeleteDialog(true)}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Request Deletion
          </Button>
        </div>
      </Card>

      {/* Deletion request dialog */}
      <Dialog open={deleteDialog} onOpenChange={handleDialogClose}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <Trash2 className="w-4 h-4" /> Request Account Deletion
            </DialogTitle>
          </DialogHeader>
          {submitted ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              <p className="font-semibold">Request Submitted</p>
              <p className="text-sm text-muted-foreground">An admin will review your request. Logging out…</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will notify an admin to permanently delete your account. This action cannot be undone.
              </p>
              <div className="space-y-1.5">
                <Label>Reason (required, min 5 characters)</Label>
                <Textarea
                  placeholder="Please tell us why you want to delete your account..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  maxLength={500}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">{reason.length}/500</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleDialogClose}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  onClick={handleRequestDeletion}
                  disabled={submitting || !canSubmit}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {submitting ? 'Sending…' : 'Submit Request'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
