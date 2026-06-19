import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { MoreHorizontal, Pencil, Trash2, MessageCircle, FileText, User, Printer, Banknote, Copy, Check, VolumeX, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import useResizableColumns from '@/hooks/useResizableColumns';
import moment from 'moment';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';

const govtFeeStyles = {
  Pending: 'bg-red-500/15 text-red-400 border-red-500/30',
  Paid: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  None: ''
};

const statusStyles = {
  Paid: 'bg-emerald-500/10 text-emerald-600 border-emerald-400/30 shadow-[0_0_8px_rgba(16,185,129,0.25)]',
  Pending: 'bg-amber-500/10 text-amber-600 border-amber-400/30 shadow-[0_0_8px_rgba(245,158,11,0.25)]',
  Partial: 'bg-blue-500/10 text-blue-600 border-blue-400/30 shadow-[0_0_8px_rgba(59,130,246,0.2)]',
  Advance: 'bg-orange-500/10 text-orange-600 border-orange-400/30 shadow-[0_0_8px_rgba(249,115,22,0.2)]',
  Cancelled: 'bg-red-500/10 text-red-600 border-red-400/30 shadow-[0_0_8px_rgba(239,68,68,0.2)]',
  Refunded: 'bg-purple-500/10 text-purple-600 border-purple-400/30 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
};

export default function TransactionTable({ transactions, onEdit, onDelete, onWhatsApp, onReceipt, onRequest, onPayGovtFee, onCreateInvoice, onToggleMute, selectedIds, onSelectionChange }) {
  const [confirmTx, setConfirmTx] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const copyTxnRef = (tx) => {
    if (!tx.auto_ref) return;
    navigator.clipboard.writeText(tx.auto_ref);
    setCopiedId(tx.id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canManageTransaction = (tx) => isAdmin || tx.staff === user?.full_name || tx.created_by === user?.email;

  const viewCustomer = (tx) => {
    const params = new URLSearchParams();
    if (tx.emirates_id) params.set('eid', tx.emirates_id);
    else params.set('name', tx.customer_name);
    navigate(`/customer?${params.toString()}`);
  };

  const handleDeleteConfirm = () => {
    if (confirmTx) {
      onDelete(confirmTx);
      setConfirmTx(null);
    }
  };

  // Bulk selection helpers
  const allIds = (transactions || []).map((t) => t.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => (selectedIds || []).includes(id));
  const toggleAll = () => {
    if (!onSelectionChange) return;
    onSelectionChange(allSelected ? [] : allIds);
  };
  const toggleOne = (id) => {
    if (!onSelectionChange) return;
    const cur = selectedIds || [];
    onSelectionChange(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const showSelection = !!onSelectionChange;
  const tableWidths = showSelection ?
    [44, 140, 120, 210, 150, 230, 110, 110, 100, 100, 90, 72] :
    [140, 120, 210, 150, 230, 110, 110, 100, 100, 90, 72];
  const { widths, startResize, totalWidth } = useResizableColumns(
    showSelection ? 'dlts_transactions_table_widths_selectable' : 'dlts_transactions_table_widths',
    tableWidths
  );
  const thStyle = (index) => ({ width: widths[index], minWidth: widths[index] });
  const cellStyle = thStyle;
  const resizeHandle = (index) =>
    <span
      onMouseDown={(event) => startResize(index, event)}
      onTouchStart={(event) => startResize(index, event)}
      className="absolute right-0 top-0 h-full w-1 cursor-col-resize bg-transparent hover:bg-primary/80 transition-colors" />;

  if (!transactions || transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <FileText className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-sm">No transactions found</p>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto overflow-y-auto max-h-[70vh] rounded-xl border border-border shadow-sm">
        <Table className="table-fixed" style={{ minWidth: totalWidth }}>
          <TableHeader>
            <TableRow className="bg-muted/60 sticky top-0 z-10">
              {showSelection &&
                <TableHead className="relative pl-3" style={thStyle(0)}>
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} className="border-border/60" />
                  {resizeHandle(0)}
                </TableHead>
              }
              {[
                ['TXN #', 'text-left'],
                ['DATE', 'text-left'],
                ['CUSTOMER', 'text-left'],
                ['EID', 'text-left hidden md:table-cell'],
                ['SERVICE', 'text-left hidden lg:table-cell'],
                ['RECEIVED', 'text-right'],
                ['DEDUCTED', 'text-right hidden sm:table-cell'],
                ['PROFIT', 'text-right hidden sm:table-cell'],
                ['TX STATUS', 'text-left'],
                ['MODE', 'text-left hidden md:table-cell'],
                ['', 'text-center']
              ].map(([label, align], i) => {
                const index = showSelection ? i + 1 : i;
                return (
                  <TableHead key={label || 'actions'} className={cn('relative text-xs font-semibold', align)} style={thStyle(index)}>
                    {label}
                    {resizeHandle(index)}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => {
              const isDeduction = tx.transaction_type === 'GOVT_FEE_DEDUCTION';

              if (isDeduction) {
                return (
                  <TableRow key={tx.id} className="bg-slate-900/60 border-l-2 border-l-slate-600 hover:bg-slate-800/60 transition-all duration-150">
                    {showSelection &&
                      <TableCell className="pl-3">
                        <Checkbox checked={(selectedIds || []).includes(tx.id)} onCheckedChange={() => toggleOne(tx.id)} className="border-border/60" />
                      </TableCell>
                    }
                    <TableCell className="text-xs font-mono">
                      <span className="text-slate-500 font-bold tracking-tight text-[11px] italic">{tx.auto_ref}</span>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground/60">
                      {moment(tx.date).format('DD MMM YY')}
                      <span className="block text-[10px] opacity-50">{moment(tx.date).format('HH:mm')}</span>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium text-slate-500 italic">{tx.customer_name}</div>
                      <div className="text-xs text-slate-600 lg:hidden italic">{tx.service_display}</div>
                    </TableCell>
                    <TableCell className="text-xs font-mono hidden md:table-cell text-slate-600">—</TableCell>
                    <TableCell className="text-xs hidden lg:table-cell max-w-[180px] truncate text-slate-500 italic">{tx.service_display}</TableCell>
                    <TableCell className="text-right">
                      <div className="text-sm font-semibold font-mono text-red-500">−{(tx.bank_deduction_amount || 0).toFixed(2)}</div>
                      <div className="text-[10px] text-slate-600">Bank Dr</div>
                    </TableCell>
                    <TableCell className="text-right hidden sm:table-cell">
                      <span className="text-[10px] text-slate-600">—</span>
                    </TableCell>
                    <TableCell className="text-right hidden sm:table-cell">
                      <span className="text-[10px] text-slate-600">—</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px] font-semibold bg-slate-700/30 text-slate-400 border-slate-600/40">
                        ✓ Deducted
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="secondary" className="text-[10px] opacity-60">Bank</Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-50 hover:opacity-100">
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onEdit(tx)}>
                            <FileText className="w-3.5 h-3.5 mr-2" /> View Details
                          </DropdownMenuItem>
                          {isAdmin && canManageTransaction(tx) &&
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => setConfirmTx(tx)} className="text-destructive">
                                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                              </DropdownMenuItem>
                            </>
                          }
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              }

              return (
                <TableRow key={tx.id} className={cn("hover:bg-primary/5 transition-all duration-150 group", (selectedIds || []).includes(tx.id) && "bg-primary/[0.07]", tx.is_muted && "opacity-60 border-l-2 border-l-slate-500")}>
                  {showSelection &&
                    <TableCell className="pl-3">
                      <Checkbox checked={(selectedIds || []).includes(tx.id)} onCheckedChange={() => toggleOne(tx.id)} className="border-border/60" />
                    </TableCell>
                  }
                  <TableCell className="text-xs font-mono">
                    {tx.auto_ref ?
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => copyTxnRef(tx)}
                          className="text-primary hover:text-cyan-400 cursor-pointer font-bold tracking-tight text-[11px] transition-colors flex items-center gap-1 group"
                          title="Click to copy TXN number">
                          {tx.auto_ref}
                          {copiedId === tx.id ?
                            <Check className="w-3 h-3 text-emerald-400 shrink-0" /> :
                            <Copy className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
                          }
                        </button>
                        {isAdmin && onCreateInvoice &&
                          <button
                            onClick={() => onCreateInvoice(tx)}
                            className="text-muted-foreground/40 hover:text-primary transition-colors shrink-0"
                            title="Preview / Create Invoice">
                            <FileText className="w-3 h-3" />
                          </button>
                        }
                      </div> :
                      <span className="text-muted-foreground/40 text-[10px]">—</span>
                    }
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {moment(tx.date).format('DD MMM YY')}
                    <span className="block text-[10px] opacity-60">{moment(tx.date).format('HH:mm')}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-medium">{tx.customer_name?.toUpperCase()}</span>
                      {tx.is_muted &&
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-500/20 text-slate-400 border border-slate-500/30 shrink-0 flex items-center gap-0.5">
                          <VolumeX className="w-2.5 h-2.5" /> MUTED
                        </span>
                      }
                      {tx.is_edited &&
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">EDITED</span>
                      }
                      {tx.edit_approved && tx.edit_approved_for === user?.email &&
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">UNLOCKED</span>
                      }
                    </div>
                    <div className="text-xs text-muted-foreground lg:hidden">{tx.service_display}</div>
                    {tx.is_edited && tx.edited_note &&
                      <div className="text-[10px] text-amber-400/70 mt-0.5 max-w-[180px] truncate">{tx.edited_note}</div>
                    }
                  </TableCell>
                  <TableCell className="text-xs font-mono hidden md:table-cell">{tx.emirates_id}</TableCell>
                  <TableCell className="text-xs hidden lg:table-cell max-w-[180px] truncate">{tx.service_display}</TableCell>
                  <TableCell className="text-right">
                    <div className="text-sm font-semibold font-mono">{(tx.received || 0).toFixed(2)}</div>
                    {tx.status === 'Partial' && tx.pending_amount > 0 &&
                      <div className="text-[10px] font-mono text-amber-500 mt-0.5">⚠ {tx.pending_amount.toFixed(2)} pending</div>
                    }
                    {['Paid', 'Pending', 'Partial'].includes(tx.status) && (
                      <span className={cn(
                        'text-[9px] font-bold px-1.5 py-0.5 rounded-full border inline-block mt-0.5',
                        tx.status === 'Paid' && 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
                        tx.status === 'Pending' && 'text-amber-400 border-amber-500/30 bg-amber-500/10',
                        tx.status === 'Partial' && 'text-blue-400 border-blue-500/30 bg-blue-500/10',
                      )}>
                        {tx.status === 'Paid' ? '✓ Paid' : tx.status === 'Pending' ? '⚠ Pending' : 'Partial'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right hidden sm:table-cell">
                    <div className={cn("text-xs font-mono font-semibold", tx.deducted > 0 ? "text-red-500" : "text-amber-500")}>{(tx.deducted || 0).toFixed(2)}</div>
                    {tx.deducted > 0 && tx.govt_fee_status && tx.govt_fee_status !== 'None' &&
                      <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded-full border inline-block mt-0.5', govtFeeStyles[tx.govt_fee_status])}>
                        {tx.govt_fee_status === 'Pending' ? '⚠ Pending' : '✓ Paid'}
                      </span>
                    }
                  </TableCell>
                  <TableCell className="text-right text-sm font-semibold font-mono text-emerald-600 hidden sm:table-cell">{(tx.profit || 0).toFixed(2)}</TableCell>
                  <TableCell>
                    {tx.tx_status && (
                      <span className={cn(
                        'text-[9px] font-bold px-1.5 py-0.5 rounded-full border inline-block',
                        tx.tx_status === 'Done'
                          ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                          : 'text-amber-400 border-amber-500/30 bg-amber-500/10'
                      )}>
                        {tx.tx_status === 'Done' ? '✓ Done' : '⏳ Pending'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge variant="secondary" className="text-[10px]">{tx.payment_mode}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {/* WhatsApp */}
                      <button
                        onClick={() => onWhatsApp(tx)}
                        className="rounded-full bg-green-500/10 border border-green-500/30 text-green-400 hover:bg-green-500/20 p-1.5 transition-colors"
                        title="Send WhatsApp">
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      {/* Print Receipt */}
                      {onReceipt && (
                        <button
                          onClick={() => onReceipt(tx)}
                          className="rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 p-1.5 transition-colors"
                          title="Print Receipt">
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {/* View Customer */}
                      <button
                        onClick={() => viewCustomer(tx)}
                        className="rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 hover:bg-violet-500/20 p-1.5 transition-colors"
                        title="View Customer">
                        <User className="w-3.5 h-3.5" />
                      </button>
                      {/* 3-dot menu: admin gets edit/delete, staff gets request edit/delete */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {isAdmin ? (
                            <>
                              {(canManageTransaction(tx) || tx.edit_approved_for === user?.email) && onEdit && (
                                <DropdownMenuItem onClick={() => onEdit(tx)}>
                                  <Pencil className="w-3.5 h-3.5 mr-2" /> Edit
                                </DropdownMenuItem>
                              )}
                              {onToggleMute && (
                                <DropdownMenuItem onClick={() => onToggleMute(tx)}>
                                  {tx.is_muted ? <><Volume2 className="w-3.5 h-3.5 mr-2" /> Unmute</> : <><VolumeX className="w-3.5 h-3.5 mr-2" /> Mute Profit</>}
                                </DropdownMenuItem>
                              )}
                              {canManageTransaction(tx) && onDelete && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => setConfirmTx(tx)} className="text-destructive">
                                    <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                                  </DropdownMenuItem>
                                </>
                              )}
                            </>
                          ) : onRequest ? (
                            <>
                              <DropdownMenuItem onClick={() => onRequest(tx, 'edit')}>
                                <Pencil className="w-3.5 h-3.5 mr-2" /> Request Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onRequest(tx, 'delete')} className="text-destructive">
                                <Trash2 className="w-3.5 h-3.5 mr-2" /> Request Delete
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!confirmTx} onOpenChange={(open) => { if (!open) setConfirmTx(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete transaction for <strong>{confirmTx?.customer_name}</strong> — AED {(confirmTx?.received || 0).toFixed(2)}? This will also reverse the balance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}