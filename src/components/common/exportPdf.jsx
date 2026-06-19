import { jsPDF } from 'jspdf';
import moment from 'moment';

export function downloadTransactionsPdf(transactions, fileName = 'transactions.pdf') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.text('Transactions Report', 40, 36);
  doc.setFontSize(9);
  doc.text(`Generated: ${moment().format('DD MMM YYYY, h:mm A')}`, 40, 52);

  const headers = ['Date', 'TXN', 'Customer', 'Service', 'Staff', 'Status', 'Mode', 'Received', 'Fees', 'Profit'];
  let y = 78;
  doc.setFontSize(8);
  headers.forEach((header, index) => doc.text(header, 40 + index * 76, y));
  y += 12;
  doc.line(40, y, 800, y);
  y += 14;

  transactions.forEach((tx) => {
    if (y > 560) {
      doc.addPage('a4', 'landscape');
      y = 40;
    }
    const row = [
      moment(tx.date || tx.created_date).format('DD/MM/YY'),
      tx.auto_ref || '',
      tx.customer_name || '',
      tx.service_display || tx.service_type || '',
      tx.staff || '',
      tx.status || '',
      tx.payment_mode || '',
      Number(tx.received || 0).toFixed(2),
      Number(tx.deducted || 0).toFixed(2),
      Number(tx.profit || 0).toFixed(2),
    ];
    row.forEach((cell, index) => doc.text(String(cell).slice(0, 18), 40 + index * 76, y));
    y += 14;
  });

  doc.save(fileName);
}

export function downloadSalaryPdf(staff, payments = []) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.text('Staff Payment Record', 40, 40);
  doc.setFontSize(10);
  doc.text(`Staff: ${staff.display_name || staff.full_name || staff.email}`, 40, 62);
  doc.text(`Email: ${staff.email}`, 40, 78);
  doc.text(`Generated: ${moment().format('DD MMM YYYY, h:mm A')}`, 40, 94);

  let y = 126;
  doc.setFontSize(9);
  doc.text('Date', 40, y);
  doc.text('Period', 140, y);
  doc.text('Mode', 300, y);
  doc.text('Amount', 420, y);
  y += 12;
  doc.line(40, y, 545, y);
  y += 18;

  payments.forEach((payment) => {
    if (y > 760) {
      doc.addPage();
      y = 40;
    }
    doc.text(moment(payment.date).format('DD MMM YYYY'), 40, y);
    doc.text(payment.period_label || 'Salary Payment', 140, y);
    doc.text(payment.payment_mode || '', 300, y);
    doc.text(`AED ${Number(payment.amount || 0).toFixed(2)}`, 420, y);
    y += 18;
  });

  if (!payments.length) doc.text('No salary payment records yet.', 40, y);
  doc.save(`salary_${staff.email}_${moment().format('YYYYMMDD')}.pdf`);
}