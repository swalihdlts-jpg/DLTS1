import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const DEFAULT_PHONE = '0000000000';

function formatDatePart(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const body = await req.json();
    const amount = Number(body.amount || 0);
    const vendorName = body.vendor_name;
    const paymentMode = body.payment_mode || 'Bank';
    const payDate = new Date(body.date || new Date()).toISOString();
    const payDateObj = new Date(payDate);

    if (!vendorName || amount <= 0) return Response.json({ error: 'Vendor and amount are required' }, { status: 400 });

    const payment = await base44.asServiceRole.entities.VendorPayment.create({
      vendor_id: body.vendor_id || '',
      vendor_name: vendorName,
      amount,
      payment_mode: paymentMode,
      period_label: body.period_label || '',
      date: payDate,
      notes: body.notes || '',
      clears_flags_before: body.clears_flags_before || payDate,
    });

    let movement = null;
    if (paymentMode === 'Bank') {
      movement = await base44.asServiceRole.entities.BankMovement.create({
        date: payDate,
        type: 'transfer',
        amount,
        description: `Vendor payment for ${vendorName}${body.period_label ? ` — ${body.period_label}` : ''}`,
      });
    }

    const sameDateTxns = await base44.asServiceRole.entities.Transaction.filter({ transaction_type: 'GOVT_FEE_DEDUCTION' }, '-date', 500);
    const datePart = formatDatePart(payDateObj);
    const sameDateCount = sameDateTxns.filter((tx) => (tx.date || '').startsWith(payDate.split('T')[0])).length;
    const deductRef = `TXN-${datePart}-${String(sameDateCount + 1).padStart(4, '0')}`;

    const deductionTx = await base44.asServiceRole.entities.Transaction.create({
      date: payDate,
      auto_ref: deductRef,
      transaction_type: 'GOVT_FEE_DEDUCTION',
      linked_txn_id: payment.id,
      linked_txn_ref: vendorName,
      bank_deduction_amount: paymentMode === 'Bank' ? amount : 0,
      customer_name: 'Vendor Payment',
      mobile: DEFAULT_PHONE,
      main_category: 'Bank Movement',
      sub_category: 'Vendor Payment',
      service_type: 'Vendor Payment',
      service_display: `Vendor payment for ${vendorName}`,
      reference_number: payment.id,
      staff: user.full_name || user.email || 'Admin',
      service_amount: 0,
      received: 0,
      bank_amount: 0,
      cash_amount: 0,
      payment_mode: paymentMode,
      status: 'Paid',
      tx_status: 'Done',
      profit: 0,
      is_muted: true,
      notes: `Muted vendor payment row${movement ? ` — bank movement ${movement.id}` : ''}`,
    });

    const allTx = await base44.asServiceRole.entities.Transaction.list('-date', 1000);
    const clearBefore = new Date(body.clears_flags_before || payDate).getTime();
    for (const tx of allTx) {
      let changed = false;
      let updates = {};
      let vendorList = tx.vendors;
      if (typeof vendorList === 'string') {
        try { vendorList = JSON.parse(vendorList); } catch { vendorList = []; }
      }
      if (Array.isArray(vendorList)) {
        const updated = vendorList.map((vendor) => {
          if (vendor.name === vendorName && vendor.status === 'Pending' && new Date(tx.date).getTime() <= clearBefore) {
            changed = true;
            return { ...vendor, status: 'Paid' };
          }
          return vendor;
        });
        if (changed) {
          const remainingPending = updated.filter((vendor) => vendor.status === 'Pending').reduce((sum, vendor) => sum + Number(vendor.cost || 0), 0);
          updates = { ...updates, vendors: updated, vendor_payment_status: remainingPending > 0 ? 'Unpaid' : 'Paid' };
        }
      }
      if (tx.vendor_name === vendorName && tx.vendor_payment_status !== 'Paid' && new Date(tx.date).getTime() <= clearBefore) {
        changed = true;
        updates.vendor_payment_status = 'Paid';
      }
      if (changed) await base44.asServiceRole.entities.Transaction.update(tx.id, updates);
    }

    return Response.json({ success: true, payment_id: payment.id, deduction_txn_id: deductionTx.id, movement_id: movement?.id || '', amount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});