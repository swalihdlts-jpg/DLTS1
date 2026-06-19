import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Constants
const BATCH_SIZE = 500;
const DEFAULT_PHONE = '0000000000';
const TXN_REF_PATTERN = /^TXN-(\d{8})-/;
const REQUIRED_PERMISSIONS = ['payGovtFees', 'admin'];

interface PayGovtFeeRequest {
  transaction_id: string;
  payment_date?: string;
}

interface PayGovtFeeResponse {
  success: boolean;
  deduction_txn_id: string;
  deduction_ref: string;
  movement_id: string;
  amount: number;
  txn_ref: string;
}

/**
 * Validates ISO date string format
 */
function isValidISODate(dateString: string): boolean {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Formats date to YYYYMMDD string
 */
function formatDatePart(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

/**
 * Builds transaction description
 */
function buildDescription(
  txnRef: string,
  customerName: string,
  serviceDisplay?: string,
  serviceType?: string
): string {
  const serviceName = serviceDisplay ?? serviceType ?? 'Unknown Service';
  return `Govt fee payment for ${txnRef} — ${customerName} (${serviceName})`;
}

/**
 * Checks if user has required permission to pay govt fees
 */
function hasPermission(user: any): boolean {
  return user?.role === 'admin' || user?.roles?.includes('admin') || user?.permissions?.includes('payGovtFees');
}

/**
 * Marks a transaction's govt fee as paid.
 * Creates a GOVT_FEE_DEDUCTION Transaction with a proper sequential TXN ref
 * on the selected payment date, plus a BankMovement for balance tracking.
 *
 * Body: { transaction_id: string, payment_date?: string (ISO 8601) }
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Authentication
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Authorization
    if (!hasPermission(user)) {
      return Response.json(
        { error: 'Insufficient permissions to pay government fees' },
        { status: 403 }
      );
    }

    // Parse and validate request body
    let body: PayGovtFeeRequest;
    try {
      body = await req.json();
    } catch (error) {
      return Response.json({ error: 'Invalid JSON in request body' }, { status: 400 });
    }

    const { transaction_id, payment_date } = body;

    // Validate transaction_id
    if (!transaction_id?.trim()) {
      return Response.json({ error: 'transaction_id is required' }, { status: 400 });
    }

    // Validate and parse payment_date if provided
    let payDate = new Date().toISOString();
    if (payment_date) {
      if (!isValidISODate(payment_date)) {
        return Response.json(
          { error: 'payment_date must be a valid ISO 8601 date string' },
          { status: 400 }
        );
      }
      payDate = new Date(payment_date).toISOString();
    }

    const payDateObj = new Date(payDate);

    // Fetch transaction
    const tx = await base44.asServiceRole.entities.Transaction.get(transaction_id);
    if (!tx) {
      return Response.json({ error: 'Transaction not found' }, { status: 404 });
    }

    // Validate deduction amount
    if (!tx.deducted || tx.deducted <= 0) {
      return Response.json(
        { error: 'No government fees to pay for this transaction' },
        { status: 400 }
      );
    }

    // Check if already paid
    if (tx.govt_fee_status === 'Paid') {
      return Response.json({ error: 'Government fee already paid' }, { status: 400 });
    }

    // Generate sequential TXN ref for the payment date
    const datePart = formatDatePart(payDateObj);

    // Query only transactions for the specific date (optimized)
    const payDateString = payDate.split('T')[0]; // YYYY-MM-DD
    const nextDayString = new Date(payDateObj.getTime() + 86400000).toISOString().split('T')[0];

    const sameDateTxns = await base44.asServiceRole.entities.Transaction.list(
      '-created_date',
      BATCH_SIZE,
      {
        transaction_type: 'GOVT_FEE_DEDUCTION',
        date: { $gte: payDateString, $lt: nextDayString },
      }
    );

    const nextSeq = String((sameDateTxns?.length ?? 0) + 1).padStart(4, '0');
    const deductRef = `TXN-${datePart}-${nextSeq}`;

    // Build reusable description
    const description = buildDescription(
      tx.auto_ref || tx.id,
      tx.customer_name,
      tx.service_display,
      tx.service_type
    );

    // Create a BankMovement for balance tracking
    const movement = await base44.asServiceRole.entities.BankMovement.create({
      date: payDate,
      type: 'transfer',
      amount: tx.deducted,
      description: description,
    });

    const deductionTx = await base44.asServiceRole.entities.Transaction.create({
      date: payDate,
      auto_ref: deductRef,
      transaction_type: 'GOVT_FEE_DEDUCTION',
      linked_txn_id: tx.id,
      linked_txn_ref: tx.auto_ref || '',
      bank_deduction_amount: tx.deducted,
      customer_name: 'Govt Fee Paid',
      mobile: DEFAULT_PHONE,
      main_category: 'Bank Movement',
      sub_category: 'Government Fee',
      service_type: 'Government Fee Payment',
      service_display: description,
      reference_number: tx.auto_ref || '',
      staff: user.full_name || user.email || 'Admin',
      service_amount: 0,
      received: 0,
      bank_amount: 0,
      payment_mode: 'Bank',
      deducted: 0,
      deducted_paid: 0,
      govt_fee_status: 'None',
      govt_fee_bank_movement_id: movement.id,
      status: 'Paid',
      tx_status: 'Done',
      profit: 0,
      is_muted: true,
      notes: 'Muted govt fee payment row — deleting this restores the original fee to Pending',
    });

    // Update the original transaction's govt_fee_status to Paid
    await base44.asServiceRole.entities.Transaction.update(transaction_id, {
      govt_fee_status: 'Paid',
      govt_fee_paid_date: payDate,
      govt_fee_bank_movement_id: movement.id,
      deducted_paid: tx.deducted,
      govt_fee_payment_source: 'Bank',
      fees_paid_from_bank: true,
    });

    const response: PayGovtFeeResponse = {
      success: true,
      deduction_txn_id: deductionTx.id,
      deduction_ref: deductRef,
      movement_id: movement.id,
      amount: tx.deducted,
      txn_ref: tx.auto_ref,
    };

    return Response.json(response, { status: 200 });
  } catch (error) {
    console.error('[payGovtFee] Unhandled error:', error);

    // Log detailed error info for debugging
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';

    return Response.json(
      {
        error: 'Internal server error',
        message: errorMessage,
      },
      { status: 500 }
    );
  }
});