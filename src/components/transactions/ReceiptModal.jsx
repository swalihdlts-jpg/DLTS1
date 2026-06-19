import React, { useRef } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, X, Download } from 'lucide-react';
import moment from 'moment';

function generateReceiptNo(id) {
  const year = new Date().getFullYear();
  const seq = id ? id.slice(-4).toUpperCase() : String(Math.floor(Math.random() * 9999)).padStart(4, '0');
  return `REC-${year}-${seq}`;
}

export default function ReceiptModal({ open, onOpenChange, transaction }) {
  const printRef = useRef(null);

  if (!transaction) return null;

  const receiptNo = generateReceiptNo(transaction.id);

  const handlePrint = () => {
    const content = printRef.current?.innerHTML;
    const win = window.open('', '_blank', 'width=420,height=700');
    win.document.write(`
      <html><head><title>Receipt</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Courier New', monospace; font-size: 11px; color: #000; background: #fff; padding: 16px; max-width: 300px; margin: 0 auto; }
        .company { text-align: center; font-weight: bold; font-size: 13px; line-height: 1.4; }
        .title { text-align: center; font-size: 16px; font-weight: bold; letter-spacing: 4px; margin: 10px 0; border-top: 1px dashed #ccc; border-bottom: 1px dashed #ccc; padding: 6px 0; }
        .row { display: flex; justify-content: space-between; margin: 3px 0; }
        .label { color: #555; }
        .section { margin: 8px 0; }
        .divider { border: none; border-top: 1px dashed #ccc; margin: 8px 0; }
        .amount-box { text-align: center; margin: 12px 0; }
        .amount-label { font-size: 11px; color: #555; margin-bottom: 2px; }
        .amount-value { font-size: 22px; font-weight: bold; }
        .footer { text-align: center; font-size: 10px; color: #777; margin-top: 12px; }
      </style></head>
      <body>${content}</body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-[#0F172A] border border-[#2D3748] p-0">
        {/* App header (hidden on print) */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2D3748]">
          <h2 className="text-sm font-bold text-white">Receipt Preview</h2>
          <button onClick={() => onOpenChange(false)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Receipt content */}
        <div className="p-4">
          <div ref={printRef} className="bg-white rounded-xl p-5 text-black font-mono text-xs space-y-2" style={{ maxWidth: 300, margin: '0 auto' }}>
            <div className="company text-center font-bold text-sm leading-tight">
              Driving License Typing<br />Services L L C
            </div>
            <div className="text-center text-[10px] text-gray-500 mt-1">
              Typing Center — UAE
            </div>
            <div className="title text-center text-base font-bold tracking-widest border-y border-dashed border-gray-300 py-2 my-2">
              RECEIPT
            </div>

            <div className="flex justify-between text-[10px]">
              <span className="text-gray-500">Receipt No:</span>
              <span className="font-bold">{receiptNo}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-gray-500">Date:</span>
              <span>{moment(transaction.date).format('DD/MM/YYYY HH:mm')}</span>
            </div>

            <hr className="border-dashed border-gray-300 my-2" />

            <div className="text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500">Customer:</span>
                <span className="font-semibold text-right ml-2">{transaction.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Mobile:</span>
                <span>{transaction.mobile}</span>
              </div>
              {transaction.emirates_id && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Emirates ID:</span>
                  <span>{transaction.emirates_id}</span>
                </div>
              )}
            </div>

            <hr className="border-dashed border-gray-300 my-2" />

            <div className="text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500">Service:</span>
                <span className="font-semibold text-right ml-2 max-w-[140px] truncate">{transaction.service_type}</span>
              </div>
              {transaction.sub_category && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Category:</span>
                  <span>{transaction.sub_category}</span>
                </div>
              )}
            </div>

            <hr className="border-dashed border-gray-300 my-2" />

            {/* Main amount */}
            <div className="text-center py-2">
              <div className="text-[10px] text-gray-500 mb-1">Amount Received</div>
              <div className="text-2xl font-bold">AED {(transaction.received || 0).toFixed(2)}</div>
            </div>

            <hr className="border-dashed border-gray-300 my-2" />

            <div className="text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500">Payment Mode:</span>
                <span className="font-semibold">{transaction.payment_mode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status:</span>
                <span className="font-bold">PAID</span>
              </div>
            </div>

            <hr className="border-dashed border-gray-300 my-2" />

            <div className="text-center text-[10px] text-gray-500 leading-relaxed">
              Thank you for your business<br />
              <span className="text-[9px]">No refund after processing</span>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 px-4 pb-4">
          <Button onClick={handlePrint} className="flex-1 gap-2 bg-blue-600 hover:bg-blue-500 text-white border-0 btn-lightning">
            <Printer className="w-4 h-4" /> Print Receipt
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}