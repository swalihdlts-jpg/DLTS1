import React, { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import moment from 'moment';

const COMPANY = {
  name: 'DrivingLicense Typing Services LLC',
  address: 'Abu Dhabi, United Arab Emirates',
  phone: '+971 XX XXX XXXX',
  email: 'info@dlts.ae',
  trn: 'TRN: 100XXXXXXXX',
};

export default function InvoicePreviewModal({ open, onOpenChange, transaction }) {
  const invoiceRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  if (!transaction) return null;

  const handleDownload = async () => {
    setDownloading(true);
    const content = invoiceRef.current?.innerHTML;
    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Arial', 'Helvetica', sans-serif; color: #000; background: #fff; padding: 40px; }
          .container { max-width: 800px; margin: 0 auto; }
          .header { text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #000; }
          .company-name { font-size: 20px; font-weight: bold; margin-bottom: 8px; letter-spacing: 1px; }
          .company-info { font-size: 11px; color: #333; margin: 2px 0; }
          .invoice-title { font-size: 28px; font-weight: bold; margin-top: 20px; margin-bottom: 20px; letter-spacing: 2px; }
          .meta { display: flex; justify-content: space-between; margin-bottom: 30px; font-size: 12px; }
          .meta-col { }
          .meta-label { color: #666; font-size: 10px; text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.5px; }
          .meta-value { font-weight: bold; }
          .section { margin-bottom: 24px; }
          .section-label { font-size: 10px; text-transform: uppercase; color: #666; margin-bottom: 4px; letter-spacing: 0.5px; }
          .section-value { font-weight: bold; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          thead tr { border-top: 2px solid #000; border-bottom: 2px solid #000; }
          th { padding: 10px 8px; text-align: left; font-size: 11px; text-transform: uppercase; font-weight: bold; }
          td { padding: 10px 8px; font-size: 12px; border-bottom: 1px solid #ddd; }
          tr:last-child td { border-bottom: 2px solid #000; }
          .amount { text-align: right; }
          .totals { float: right; width: 280px; margin-top: 20px; }
          .total-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 12px; }
          .total-label { }
          .total-value { font-family: monospace; }
          .total-row.final { font-weight: bold; font-size: 14px; border-top: 2px solid #000; padding-top: 8px; margin-top: 8px; }
          .notes { clear: both; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 11px; }
          .footer { margin-top: 40px; text-align: center; font-size: 10px; color: #666; border-top: 1px solid #ddd; padding-top: 12px; }
          @media print { body { margin: 0; padding: 0; } }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="company-name">${COMPANY.name}</div>
            <div class="company-info">${COMPANY.address}</div>
            <div class="company-info">${COMPANY.phone} · ${COMPANY.email}</div>
            <div class="company-info">${COMPANY.trn}</div>
            <div class="invoice-title">INVOICE</div>
          </div>

          <div class="meta">
            <div class="meta-col">
              <div class="meta-label">Invoice Date</div>
              <div class="meta-value">${moment(transaction.date).format('DD MMM YYYY')}</div>
            </div>
            <div class="meta-col">
              <div class="meta-label">Due Date</div>
              <div class="meta-value">${moment(transaction.date).add(30, 'days').format('DD MMM YYYY')}</div>
            </div>
          </div>

          <div class="section">
            <div class="section-label">Bill To</div>
            <div class="section-value">${transaction.customer_name}</div>
            ${transaction.mobile ? `<div style="font-size: 12px; margin-top: 4px;">${transaction.mobile}</div>` : ''}
          </div>

          <div class="section">
            <div class="section-label">Service</div>
            <div class="section-value">${transaction.service_display}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th class="amount">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${transaction.service_display}</td>
                <td class="amount">${transaction.received.toFixed(2)} AED</td>
              </tr>
            </tbody>
          </table>

          <div class="totals">
            <div class="total-row">
              <span class="total-label">Subtotal</span>
              <span class="total-value">${transaction.received.toFixed(2)} AED</span>
            </div>
            <div class="total-row">
              <span class="total-label">VAT (0%)</span>
              <span class="total-value">0.00 AED</span>
            </div>
            <div class="total-row final">
              <span class="total-label">TOTAL</span>
              <span class="total-value">${transaction.received.toFixed(2)} AED</span>
            </div>
          </div>

          ${transaction.notes ? `
            <div class="notes">
              <strong>Notes:</strong> ${transaction.notes}
            </div>
          ` : ''}

          <div class="footer">
            ${COMPANY.name} · ${COMPANY.address} · ${COMPANY.email}
          </div>
        </div>
        <script>window.print(); window.close();</script>
      </body>
      </html>
    `);
    w.document.close();
    setDownloading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white">Invoice Preview</DialogTitle>
        </DialogHeader>

        {/* Black & White Invoice Preview */}
        <div ref={invoiceRef} className="bg-white text-black p-10 space-y-6" style={{ fontFamily: "'Arial', 'Helvetica', sans-serif", fontSize: '13px' }}>
          {/* Header */}
          <div className="text-center border-b-2 border-black pb-6">
            <div className="text-sm font-bold" style={{ letterSpacing: '1px' }}>{COMPANY.name}</div>
            <div className="text-xs text-gray-700 mt-1">{COMPANY.address}</div>
            <div className="text-xs text-gray-700">{COMPANY.phone} · {COMPANY.email}</div>
            <div className="text-xs text-gray-700">{COMPANY.trn}</div>
            <div className="text-2xl font-black mt-6" style={{ letterSpacing: '2px' }}>INVOICE</div>
          </div>

          {/* Meta Info */}
          <div className="flex justify-between text-xs">
            <div>
              <div className="text-gray-600 uppercase" style={{ fontSize: '10px', letterSpacing: '0.5px', marginBottom: '4px' }}>Invoice Date</div>
              <div className="font-bold">{moment(transaction.date).format('DD MMM YYYY')}</div>
            </div>
            <div>
              <div className="text-gray-600 uppercase" style={{ fontSize: '10px', letterSpacing: '0.5px', marginBottom: '4px' }}>Due Date</div>
              <div className="font-bold">{moment(transaction.date).add(30, 'days').format('DD MMM YYYY')}</div>
            </div>
          </div>

          {/* Bill To */}
          <div className="border-t border-black pt-4">
            <div className="text-gray-600 uppercase text-xs" style={{ fontSize: '10px', letterSpacing: '0.5px', marginBottom: '4px' }}>Bill To</div>
            <div className="font-bold text-sm">{transaction.customer_name}</div>
            {transaction.mobile && <div className="text-xs mt-1">{transaction.mobile}</div>}
          </div>

          {/* Service */}
          <div className="border-t border-black pt-4">
            <div className="text-gray-600 uppercase text-xs" style={{ fontSize: '10px', letterSpacing: '0.5px', marginBottom: '4px' }}>Service</div>
            <div className="font-bold text-sm">{transaction.service_display}</div>
          </div>

          {/* Items Table */}
          <table className="w-full border-collapse">
            <thead>
              <tr style={{ borderTop: '2px solid #000', borderBottom: '2px solid #000' }}>
                <th className="text-left py-2 font-bold text-xs">Description</th>
                <th className="text-right py-2 font-bold text-xs">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #ddd' }}>
                <td className="py-2 text-xs">{transaction.service_display}</td>
                <td className="text-right font-mono text-xs">{transaction.received.toFixed(2)} AED</td>
              </tr>
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-56">
              <div className="flex justify-between text-xs mb-1">
                <span>Subtotal</span>
                <span className="font-mono">{transaction.received.toFixed(2)} AED</span>
              </div>
              <div className="flex justify-between text-xs mb-2">
                <span>VAT (0%)</span>
                <span className="font-mono">0.00 AED</span>
              </div>
              <div className="flex justify-between font-bold text-sm border-t-2 border-black pt-2" style={{ borderTop: '2px solid #000' }}>
                <span>TOTAL</span>
                <span className="font-mono">{transaction.received.toFixed(2)} AED</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {transaction.notes && (
            <div className="border-t border-gray-300 pt-4 text-xs">
              <strong className="text-gray-600">Notes:</strong>
              <p>{transaction.notes}</p>
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-gray-300 pt-4 text-center text-xs text-gray-600">
            {COMPANY.name} · {COMPANY.address} · {COMPANY.email}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-700">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={handleDownload} disabled={downloading} className="gap-2 bg-primary hover:bg-primary/90">
            {downloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Downloading...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" /> Download PDF
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}