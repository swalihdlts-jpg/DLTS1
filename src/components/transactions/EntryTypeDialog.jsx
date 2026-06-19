import React, { useEffect } from 'react';

// EntryTypeDialog: now directly opens the transaction form (bank movement removed from here).
// Kept as a thin shim so callers don't need to change — just calls onSelect('transaction') immediately.
export default function EntryTypeDialog({ open, onOpenChange, onSelect }) {
  useEffect(() => {
    if (open) {
      onSelect('transaction');
      onOpenChange(false);
    }
  }, [open]);

  return null;
}