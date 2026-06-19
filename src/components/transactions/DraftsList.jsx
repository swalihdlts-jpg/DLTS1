import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PenLine, Trash2, FileEdit, Clock } from 'lucide-react';
import moment from 'moment';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export default function DraftsList({ onContinue }) {
  const queryClient = useQueryClient();

  const { data: drafts = [], isLoading } = useQuery({
    queryKey: ['transaction-drafts'],
    queryFn: () => base44.entities.TransactionDraft.list('-created_date', 100),
  });

  const handleDelete = async (id) => {
    await base44.entities.TransactionDraft.delete(id);
    queryClient.invalidateQueries({ queryKey: ['transaction-drafts'] });
  };

  if (isLoading) {
    return <div className="text-center py-6 text-white/30 text-xs animate-pulse">Loading drafts…</div>;
  }

  if (drafts.length === 0) {
    return (
      <div className="text-center py-8 text-white/30 text-sm flex flex-col items-center gap-2">
        <FileEdit className="w-8 h-8 opacity-20" />
        <p>No saved drafts.</p>
        <p className="text-xs text-white/20">Click "Save as Draft" in the form to save your progress.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {drafts.map(draft => (
        <div key={draft.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-3 hover:bg-amber-500/[0.08] transition-all">

          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="mt-0.5 w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
              <PenLine className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-white truncate">
                  {draft.customer_name || '—'}
                </span>
                {draft.auto_ref && (
                  <span className="text-[10px] font-mono text-amber-400/70 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                    {draft.auto_ref}
                  </span>
                )}
                <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30 text-[10px]">Draft</Badge>
              </div>
              <div className="flex items-center gap-3 mt-0.5 text-[11px] text-white/40 flex-wrap">
                {draft.emirates_id && <span>EID: {draft.emirates_id}</span>}
                {draft.mobile && <span>📱 {draft.mobile}</span>}
                {draft.service_display && <span>🔧 {draft.service_display}</span>}
                {!draft.service_display && draft.service_type && <span>🔧 {draft.service_type}</span>}
                {draft.received > 0 && <span className="text-emerald-400">AED {draft.received}</span>}
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {moment(draft.created_date).fromNow()}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Button
              size="sm"
              onClick={() => onContinue(draft)}
              className="h-8 px-3 text-xs bg-amber-500 hover:bg-amber-400 text-black font-semibold gap-1.5">
              <PenLine className="w-3 h-3" /> Continue
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-white/30 hover:text-destructive hover:bg-destructive/10">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Draft?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently remove the draft for <strong>{draft.customer_name}</strong>. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleDelete(draft.id)} className="bg-destructive hover:bg-destructive/90">
                    Delete Draft
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      ))}
    </div>
  );
}