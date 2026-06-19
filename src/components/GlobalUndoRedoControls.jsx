import React from 'react';
import { Undo2, Redo2 } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import useTransactionHistory from '@/hooks/useTransactionHistory';

export default function GlobalUndoRedoControls({ compact = false }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
    staleTime: 30000,
  });
  const { undoAction, redoAction, historyStack, futureStack } = useTransactionHistory({ transactions, queryClient, toast });

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size={compact ? 'icon' : 'sm'}
        onClick={undoAction}
        disabled={!historyStack.length}
        className="border-white/10 bg-[#111827] text-[#9CA3AF] hover:text-white hover:bg-white/5"
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="h-3.5 w-3.5" />
        {!compact && <span>Undo</span>}
      </Button>
      <Button
        type="button"
        variant="outline"
        size={compact ? 'icon' : 'sm'}
        onClick={redoAction}
        disabled={!futureStack.length}
        className="border-white/10 bg-[#111827] text-[#9CA3AF] hover:text-white hover:bg-white/5"
        title="Redo (Ctrl+Y)"
      >
        <Redo2 className="h-3.5 w-3.5" />
        {!compact && <span>Redo</span>}
      </Button>
    </div>
  );
}