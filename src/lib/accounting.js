/**
 * ============================================================
 * LEDGER-BASED ACCOUNTING ENGINE v2
 * ============================================================
 * All balances are computed purely from raw transaction records.
 * No stored totals. No cumulative UI state.
 * Every function here is deterministic and side-effect-free
 * (except applyAuditLog which writes to the audit entity).
 *
 * Key rules:
 *  - Cash balance  = only Cash / Split.cash_amount transactions
 *  - Bank balance  = only Bank / Split.bank_amount transactions
 *  - Partial       = use partial_amount (collected), NOT received (total invoice)
 *  - Pending       = never affect any balance (tracked separately)
 *  - Govt fees     = reduce Bank ONLY when govt_fee_status === 'Paid' (deducted_paid > 0)
 *  - Adjustments   = separate BalanceAdjustment entity, applied on top
 *  - Date filter   = fully recomputes balances from filtered set only
 * ============================================================
 */

import { base44 } from '@/api/base44Client';

const MODE_LEDGER = {
  Cash: 'Cash Ledger',
  Bank: 'Bank Ledger',
  Card: 'Card Ledger',
  Online: 'Online Ledger',
  Cheque: 'Cheque Ledger',
  Other: 'Other Payment Ledger',
};

const credit = (amount) => ({ direction: 'credit', amount: Math.abs(amount || 0), signed_amount: Math.abs(amount || 0) });
const debit = (amount) => ({ direction: 'debit', amount: Math.abs(amount || 0), signed_amount: -Math.abs(amount || 0) });

function baseLedger(tx, user, overrides = {}) {
  return {
    entry_date: new Date().toISOString(),
    transaction_id: tx.id,
    transaction_ref: tx.auto_ref || '',
    customer_name: tx.customer_name || '',
    staff: tx.staff || '',
    payment_status: tx.status || '',
    payment_mode: tx.payment_mode || '',
    reference_number: tx.reference_number || '',
    notes: tx.notes || '',
    created_by_email: user?.email || '',
    ...overrides,
  };
}

async function createLedgerEntries(entries) {
  const valid = entries.filter(entry => entry.amount > 0);
  if (valid.length) await base44.entities.AccountingLedger.bulkCreate(valid);
}

export function buildLedgerEntries(tx, user, source = 'transaction') {
  if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') return [];
  const entries = [];
  const add = (ledger_type, movement, extra = {}) => entries.push(baseLedger(tx, user, { ledger_type, source, ...movement, ...extra }));
  const addCollection = (mode, amount, extra = {}) => {
    if (!amount) return;
    add('Customer Collection Ledger', credit(amount), { payment_mode: mode, ...extra });
    add(MODE_LEDGER[mode] || 'Other Payment Ledger', credit(amount), { payment_mode: mode, ...extra });
  };
  const addExpense = (ledgerType, sourceMode, amount, notes = '') => {
    if (!amount) return;
    add(ledgerType, credit(amount), { payment_mode: sourceMode, notes: notes || tx.expense_notes || tx.notes || '' });
    add(MODE_LEDGER[sourceMode] || 'Other Payment Ledger', debit(amount), { payment_mode: sourceMode, notes: notes || tx.expense_notes || tx.notes || '' });
  };

  if (tx.status === 'Paid') addCollection(tx.payment_mode || 'Cash', Math.max(0, (tx.received || tx.service_amount || 0) - (tx.advance_used_amount || 0)));
  if (tx.status === 'Partial') {
    (tx.payment_breakdown || []).forEach(row => addCollection(row.mode || 'Cash', row.amount || 0, { reference_number: row.reference_number || '', notes: row.notes || '' }));
    add('Due Ledger', credit(tx.pending_amount || 0));
  }
  if (tx.status === 'Pending') add('Due Ledger', credit(tx.service_amount || tx.received || 0));
  if (tx.status === 'Advance') {
    const amount = tx.advance_amount || 0;
    addCollection(tx.payment_mode || 'Cash', amount);
    add('Advance Ledger', credit(amount));
  }
  if (['Cancelled', 'Refunded'].includes(tx.status)) {
    const amount = tx.partial_amount || tx.advance_amount || tx.received || tx.service_amount || 0;
    add('Refund Ledger', credit(amount));
    add(MODE_LEDGER[tx.refund_payment_mode || tx.payment_mode || 'Cash'] || 'Other Payment Ledger', debit(amount));
  }

  // Government fee bank payments are tracked by BankMovement to avoid double-deducting bank balance.
  // Keep the expense on the transaction for profit reporting, but do not post an extra Bank Ledger debit here.
  addExpense('Vendor Expense Ledger', tx.vendor_expense_payment_source || 'Bank', tx.vendor_expense || 0, 'Vendor expense');
  addExpense('Expense Ledger', tx.medical_fee_payment_source || 'Bank', tx.medical_fee || 0, 'Medical fee');
  addExpense('Expense Ledger', tx.courier_fee_payment_source || 'Cash', tx.courier_fee || 0, 'Courier charge');
  addExpense('Expense Ledger', tx.external_expense_payment_source || 'Bank', tx.external_expense || 0, 'External expense');
  addExpense('Expense Ledger', tx.service_expense_payment_source || 'Cash', tx.service_expense || 0, 'Other service expense');

  return entries;
}

export async function postTransactionLedger(tx, user, source = 'transaction') {
  await createLedgerEntries(buildLedgerEntries(tx, user, source));
}

export async function reverseTransactionLedger(tx, user, source = 'delete_reversal') {
  const reversed = buildLedgerEntries(tx, user, source).map(entry => ({
    ...entry,
    direction: entry.direction === 'credit' ? 'debit' : 'credit',
    signed_amount: -entry.signed_amount,
    reversal_of_transaction_id: tx.id,
  }));
  await createLedgerEntries(reversed);
}

// ── Status groups ─────────────────────────────────────────────
const COLLECTED_STATUSES = ['Paid', 'Partial', 'Advance'];
const PENDING_STATUSES   = ['Pending'];
const ZERO_STATUSES      = ['Cancelled', 'Refunded'];

/**
 * txContribution(tx)
 * ------------------
 * Returns the exact cash/bank/fees impact of a SINGLE transaction.
 * All values are positive; sign is applied by the caller.
 *
 * Rules:
 *  - Pending/Cancelled/Refunded → all zeros (no balance impact)
 *  - Partial → use tx.partial_amount (only what was actually collected)
 *  - Split   → use tx.cash_amount + tx.bank_amount directly
 *  - Cash    → full collected amount goes to cash
 *  - Bank    → full collected amount goes to bank
 *  - fees (deducted_paid) reduce the SAME source that was paid:
 *      Cash tx  → fees reduce cash
 *      Bank tx  → fees reduce bank
 *      Split tx → fees reduce bank first, then cash if needed
 */
export function computeLedgerBalances(entries = []) {
  const sum = (types) => entries
    .filter(entry => types.includes(entry.ledger_type))
    .reduce((total, entry) => total + (entry.signed_amount || 0), 0);

  const totalCash = sum(['Cash Ledger']);
  const totalBank = sum(['Bank Ledger']);
  const totalCard = sum(['Card Ledger']);
  const totalOnline = sum(['Online Ledger']);
  const totalCheque = sum(['Cheque Ledger']);
  const totalOther = sum(['Other Payment Ledger']);
  const totalPending = sum(['Due Ledger', 'Due Balance Ledger']);
  const totalAdvances = sum(['Advance Ledger']);
  const totalGovtFees = sum(['Government Expense Ledger', 'Government Fee Ledger']);
  const totalVendorExpenses = sum(['Vendor Expense Ledger']);
  const totalExpenses = sum(['Expense Ledger']);
  const grossCollection = sum(['Customer Collection Ledger']);
  const totalRefunds = sum(['Refund Ledger']);
  const totalProfit = grossCollection - totalGovtFees - totalVendorExpenses - totalExpenses - totalRefunds;

  return {
    totalCash,
    totalBank,
    totalCard,
    totalOnline,
    totalCheque,
    totalOther,
    totalPending,
    totalAdvances,
    totalGovtFees,
    totalVendorExpenses,
    totalExpenses,
    grossCollection,
    totalRefunds,
    totalProfit,
    totalCashOnHand: totalCash,
  };
}

export function computeDailyLedgerBalances(entries = [], dateStr) {
  const toDay = (d) => String(d || '').slice(0, 10);
  const before = computeLedgerBalances(entries.filter(entry => toDay(entry.entry_date) < dateStr));
  const today = computeLedgerBalances(entries.filter(entry => toDay(entry.entry_date) === dateStr));
  const closing = computeLedgerBalances(entries.filter(entry => toDay(entry.entry_date) <= dateStr));

  return {
    openingCash: before.totalCash,
    openingBank: before.totalBank,
    closingCash: closing.totalCash,
    closingBank: closing.totalBank,
    dayCashIn: today.totalCash,
    dayBankIn: today.totalBank,
    dayCardIn: today.totalCard,
    dayOnlineIn: today.totalOnline,
    dayPending: today.totalPending,
    dayGrossCollection: today.grossCollection,
    dayProfit: today.totalProfit,
    dayGovtFees: today.totalGovtFees,
    dayVendorExpenses: today.totalVendorExpenses,
    dayExpenses: today.totalExpenses,
  };
}

export function txContribution(tx) {
  // Adjustment transactions (is_adjustment flag) are handled separately
  if (tx.is_adjustment) return { cash: 0, bank: 0, fees: 0 };
  // GOVT_FEE_DEDUCTION transactions are pure bank deductions — zero revenue/profit impact
  // Their bank balance impact is tracked via BankMovement (transfer type), not here
  if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') return { cash: 0, bank: 0, feesCash: 0, feesBank: 0, fees: 0 };

  if (!COLLECTED_STATUSES.includes(tx.status)) {
    return { cash: 0, bank: 0, fees: 0 };
  }

  // Muted transactions: only profit is 0 (stored on tx.profit = 0), cash/bank/fees still count.

  // For Partial: only the collected portion, not the total invoice amount
  const collected = Math.max(0, (tx.status === 'Partial'
    ? (tx.partial_amount || 0)
    : (tx.received || 0)) - (tx.advance_used_amount || 0));

  let cash = 0;
  let bank = 0;

  // Normalize mode — handle any casing or synonyms
  const rawMode = (tx.payment_mode || 'Cash').trim();
  const mode = rawMode.charAt(0).toUpperCase() + rawMode.slice(1).toLowerCase();
  // Treat Card / Online / Transfer as Bank
  const effectiveMode = ['Card', 'Online', 'Transfer'].includes(mode) ? 'Bank'
    : mode === 'Split' ? 'Split'
    : mode === 'Bank' ? 'Bank'
    : 'Cash';

  if (effectiveMode === 'Split') {
    // Split: use the recorded split amounts directly
    cash = tx.cash_amount || 0;
    bank = tx.bank_amount || 0;
    // For Partial with Split, scale proportionally to what was collected
    const splitTotal = cash + bank;
    if (tx.status === 'Partial' && splitTotal > 0) {
      const ratio = collected / splitTotal;
      cash = cash * ratio;
      bank = bank * ratio;
    }
  } else if (effectiveMode === 'Bank') {
    bank = collected;
  } else {
    // Cash (default)
    cash = collected;
  }

  // Govt fees: ONLY deduct from bank if the fee has actually been paid to the government.
  // Rules:
  //  - govt_fee_status === 'Paid'  → full deducted amount reduces bank (payment is done)
  //  - govt_fee_status === 'Pending' or 'None' → no bank deduction yet
  //  - We use deducted_paid (amount actually transferred to govt) as the authoritative figure.
  //    If deducted_paid is set and > 0, that amount has left the bank.
  //    Otherwise, the fee is still pending and must NOT reduce the bank balance.
  const feesTotal = tx.deducted || 0;
  const feesCash = 0;
  const feesBank = 0; // fee payments are deducted through BankMovement only

  return { cash, bank, feesCash, feesBank, fees: feesTotal };
}

/**
 * computeBalancesFromTransactions(transactions, adjustments?)
 * -----------------------------------------------------------
 * Source-of-truth balance computation.
 * Pass ALL transactions (or date-filtered subset) to get the correct totals.
 * Optionally pass adjustments (BalanceAdjustment records) to include manual corrections.
 *
 * Returns: { totalCash, totalBank, totalPending, totalGovtFees, totalProfit, totalCashOnHand }
 * totalCash      = cash balance after deducting govt fees paid from cash
 * totalCashOnHand = GROSS cash collected (Cash + Split cash portion) from ALL collected statuses
 *                   including Advance and Pending-by-cash — this is the physical cash in the drawer
 */
export function computeBalancesFromTransactions(transactions, adjustments = []) {
  let totalCash      = 0; // gross cash collected (no fee deduction)
  let totalBank      = 0; // gross bank collected (no fee deduction)
  let totalCashNet   = 0; // cash after fee deductions (for internal use)
  let totalBankNet   = 0; // bank after fee deductions (for internal use)
  let totalPending   = 0;
  let totalGovtFees  = 0;
  let totalProfit    = 0;
  let totalCashOnHand = 0; // alias for totalCash (gross physical cash)

  for (const tx of transactions) {
    if (PENDING_STATUSES.includes(tx.status)) {
      totalPending += tx.pending_amount || tx.service_amount || tx.received || 0;
      totalGovtFees += tx.deducted || 0;
      totalProfit += tx.profit ?? ((tx.service_amount || tx.received || 0) - ((tx.deducted || 0) + (tx.vendor_expense || 0) + (tx.medical_fee || 0) + (tx.courier_fee || 0) + (tx.external_expense || 0) + (tx.service_expense || 0)));
      continue;
    }
    if (ZERO_STATUSES.includes(tx.status)) continue;
    if (tx.is_adjustment) continue;
    if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') continue; // excluded from revenue/profit

    const { cash, bank, feesCash, feesBank, fees } = txContribution(tx);

    // bank = gross collected via bank channel
    // feesBank = amount already paid to govt (deducted from bank); 0 if fee still pending
    totalCash       += cash;
    totalBank       += bank - (feesBank || 0);
    totalCashNet    += cash - (feesCash || 0);
    totalBankNet    += bank - (feesBank || 0);
    totalGovtFees   += tx.deducted || 0;
    totalProfit     += tx.profit ?? ((cash + bank) - ((tx.deducted || 0) + (tx.vendor_expense || 0) + (tx.medical_fee || 0) + (tx.courier_fee || 0) + (tx.external_expense || 0) + (tx.service_expense || 0)));
    totalCashOnHand += cash;
  }

  // Apply manual balance adjustments (BalanceAdjustment entity)
  // Skip __opening__ overrides — those are handled by the daily carry-forward logic, not here
  for (const adj of adjustments) {
    if (adj.reason && adj.reason.startsWith('__opening__')) continue;
    const sign = adj.direction === 'credit' ? +1 : -1;
    if (adj.balance_type === 'cash') { totalCash += sign * (adj.amount || 0); totalCashNet += sign * (adj.amount || 0); }
    if (adj.balance_type === 'bank') { totalBank += sign * (adj.amount || 0); totalBankNet += sign * (adj.amount || 0); }
  }

  return { totalCash, totalBank, totalCashNet, totalBankNet, totalPending, totalGovtFees, totalProfit, totalCashOnHand };
}

/**
 * computeUserBalances(transactions, adjustments?)
 * ------------------------------------------------
 * Per-staff breakdown. Each staff member's balances are computed
 * independently from their own transactions.
 * Adjustments are attributed to the admin who made them (not spread across staff).
 *
 * Returns: { [staffName]: { cash, bank, pending, profit, txCount } }
 */
// Staff name heuristic: a real staff name should not be a known service keyword
// This catches cases where tx.staff was accidentally set to a service/category name
const SERVICE_KEYWORDS = ['typing', 'driving', 'license', 'licence', 'services', 'print', 'cv', 'tasheel', 'visa', 'renewal', 'cancel'];
function isLikelyStaffName(name) {
  if (!name || name === 'Unknown') return true; // keep Unknown
  const lower = name.toLowerCase();
  // If name matches multiple service keywords, it's probably a service name not a person
  const matchCount = SERVICE_KEYWORDS.filter(kw => lower.includes(kw)).length;
  return matchCount < 2; // allow 1 keyword match (e.g. "Ahmad Services" is borderline) but not 2+
}

export function computeUserBalances(transactions, adjustments = []) {
  const map = {};

  const ensure = (name) => {
    if (!map[name]) map[name] = { cash: 0, bank: 0, pending: 0, profit: 0, txCount: 0, flagged: false };
  };

  for (const tx of transactions) {
    const rawStaff = tx.staff || 'Unknown';
    // Flag entries that look like service names rather than staff names
    const staff = rawStaff;
    const flagged = !isLikelyStaffName(rawStaff);
    ensure(staff);
    if (flagged) map[staff].flagged = true;
    map[staff].txCount++;

    if (PENDING_STATUSES.includes(tx.status)) {
      map[staff].pending += tx.pending_amount || tx.service_amount || tx.received || 0;
      map[staff].profit += tx.profit ?? ((tx.service_amount || tx.received || 0) - ((tx.deducted || 0) + (tx.vendor_expense || 0) + (tx.medical_fee || 0) + (tx.courier_fee || 0) + (tx.external_expense || 0) + (tx.service_expense || 0)));
      continue;
    }

    if (ZERO_STATUSES.includes(tx.status)) continue;
    if (tx.is_adjustment) continue;
    if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') continue; // excluded from staff revenue/profit

    const { cash, bank, feesCash, feesBank } = txContribution(tx);
    // cash: gross cash collected (feesCash is always 0 — fees only reduce bank)
    // bank: gross bank collected minus paid govt fees
    map[staff].cash += cash;
    map[staff].bank += bank - (feesBank || 0);
    map[staff].profit += tx.profit ?? ((cash + bank) - ((tx.deducted || 0) + (tx.vendor_expense || 0) + (tx.medical_fee || 0) + (tx.courier_fee || 0) + (tx.external_expense || 0) + (tx.service_expense || 0)));
  }

  // Manual adjustments: attribute to 'adjusted_by' (admin), but skip opening-balance overrides
  for (const adj of adjustments) {
    // Skip __opening__ tagged adjustments — they are carry-forward overrides, not cash movements
    if (adj.reason && adj.reason.startsWith('__opening__')) continue;
    const name = adj.adjusted_by || 'Admin';
    ensure(name);
    const sign = adj.direction === 'credit' ? +1 : -1;
    if (adj.balance_type === 'cash') map[name].cash += sign * (adj.amount || 0);
    if (adj.balance_type === 'bank') map[name].bank += sign * (adj.amount || 0);
  }

  return map;
}

/**
 * computePeriodStats(transactions)
 * ---------------------------------
 * Fast stats for a date-filtered slice of transactions.
 * Returns { collected, cashCollected, bankCollected, txCount, profitTotal }
 */
export function computePeriodStats(transactions) {
  let collected     = 0;
  let cashCollected = 0;
  let bankCollected = 0;
  let txCount       = 0;
  let profitTotal   = 0;
  let govtFeesTotal = 0;

  for (const tx of transactions) {
    if (!COLLECTED_STATUSES.includes(tx.status) && tx.status !== 'Pending') continue;
    if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') continue; // excluded from period stats
    txCount++;
    const amount = Math.max(0, (tx.status === 'Partial' ? (tx.partial_amount || 0) : (tx.received || 0)) - (tx.advance_used_amount || 0));
    collected     += amount;
    profitTotal   += tx.profit ?? (amount - ((tx.deducted || 0) + (tx.vendor_expense || 0) + (tx.medical_fee || 0) + (tx.courier_fee || 0) + (tx.external_expense || 0) + (tx.service_expense || 0)));
    govtFeesTotal += tx.deducted || 0;

    const rawMode = (tx.payment_mode || 'Cash').trim();
    const mode = rawMode.charAt(0).toUpperCase() + rawMode.slice(1).toLowerCase();
    if (mode === 'Cash')  cashCollected += amount;
    else if (mode === 'Split') {
      cashCollected += tx.cash_amount || 0;
      bankCollected += tx.bank_amount || 0;
    } else {
      // Bank, Card, Online, Transfer — all go to bank
      bankCollected += amount;
    }
  }

  return { collected, cashCollected, bankCollected, txCount, profitTotal, govtFeesTotal };
}

/**
 * computeDailyBalances(allTx, allMovements, allAdjustments, dateStr)
 * ------------------------------------------------------------------
 * Centralized daily balance engine used by BOTH Dashboard and Daily Report.
 * Returns: { openingCash, closingCash, openingBank, closingBank,
 *            dayCashIn, dayBankIn, dayFeesCash, dayFeesBank, dayDeposits, dayTransfers, dayReceiving }
 *
 * Opening = all activity before dateStr
 * Closing = opening + today's activity
 *
 * Cash tracks gross collected cash (no fee deductions) + adjustments - deposits to bank
 * Bank tracks net bank (after fee deductions) + movements + adjustments
 */
export function computeDailyBalances(allTx, allMovements, allAdjustments, dateStr) {
  // Extract YYYY-MM-DD from any date string/ISO without needing moment
  const toDay = (d) => {
    if (!d) return '';
    const s = String(d);
    // Handle ISO: "2026-05-08T12:00:00.000Z" → "2026-05-08"
    return s.slice(0, 10);
  };

  // Filter non-opening adjustments (skip __opening__ tagged ones)
  const realAdj = allAdjustments.filter(a => !(a.reason && a.reason.startsWith('__opening__')));
  // Opening override adjustments for this specific date
  const tag = `__opening__${dateStr}__`;
  const cashOverride = allAdjustments.find(a => a.reason?.startsWith(`${tag}cash`));
  const bankOverride = allAdjustments.find(a => a.reason?.startsWith(`${tag}bank`));

  // ── Pre-day transactions ──
  const preTx = allTx.filter(t => toDay(t.date || t.created_date) < dateStr);
  const preAdj = realAdj.filter(a => toDay(a.date) < dateStr);
  const preMov = allMovements.filter(m => toDay(m.date || m.created_date) < dateStr);

  // Pre-day balances from transactions + adjustments (using the centralized engine)
  const pre = computeBalancesFromTransactions(preTx, preAdj);

  // Apply pre-day bank movements
  let preMovCash = 0, preMovBank = 0;
  for (const m of preMov) {
    if (m.type === 'deposit')   { preMovBank += m.amount; preMovCash -= m.amount; }
    if (m.type === 'transfer')  { preMovBank -= m.amount; }
    if (m.type === 'receiving') { preMovBank += m.amount; }
  }

  // Computed opening = pre-day net totals + pre-day movements
  // pre.totalCash is now net (fees deducted), matching closingCash formula
  const openingCashCalc = pre.totalCash + preMovCash;
  const openingBankCalc = pre.totalBank + preMovBank;

  // Use override if set
  const openingCash = cashOverride ? cashOverride.balance_after : openingCashCalc;
  const openingBank = bankOverride ? bankOverride.balance_after : openingBankCalc;

  // ── Today's transactions ──
  const todayTx = allTx.filter(t => toDay(t.date || t.created_date) === dateStr);
  const todayAdj = realAdj.filter(a => toDay(a.date) === dateStr);
  const todayMov = allMovements.filter(m => toDay(m.date || m.created_date) === dateStr);

  let dayCashIn = 0, dayBankIn = 0, dayFeesCash = 0, dayFeesBank = 0;

  for (const tx of todayTx) {
    if (tx.transaction_type === 'GOVT_FEE_DEDUCTION') continue; // excluded from daily revenue
    const { cash, bank, feesCash, feesBank } = txContribution(tx);
    dayCashIn += cash;
    dayBankIn += bank;
    dayFeesCash += feesCash || 0;
    dayFeesBank += feesBank || 0;
  }

  // Today's adjustments
  let todayCashAdj = 0, todayBankAdj = 0;
  for (const adj of todayAdj) {
    const sign = adj.direction === 'credit' ? +1 : -1;
    if (adj.balance_type === 'cash') todayCashAdj += sign * (adj.amount || 0);
    if (adj.balance_type === 'bank') todayBankAdj += sign * (adj.amount || 0);
  }

  // Today's bank movements
  let dayDeposits = 0, dayTransfers = 0, dayReceiving = 0;
  for (const m of todayMov) {
    if (m.type === 'deposit')   dayDeposits  += m.amount;
    if (m.type === 'transfer')  dayTransfers += m.amount;
    if (m.type === 'receiving') dayReceiving += m.amount;
  }

  // Closing cash = opening + cash in + adjustments - deposits (cash moved to bank)
  const closingCash = openingCash + dayCashIn + todayCashAdj - dayDeposits;
  // Closing bank = opening + bank in - paid govt fees only + adjustments + movements
  // dayFeesBank already reflects ONLY fees where govt_fee_status === 'Paid'
  const closingBank = openingBank + dayBankIn - dayFeesBank + todayBankAdj + dayDeposits - dayTransfers + dayReceiving;

  return {
    openingCash, closingCash,
    openingBank, closingBank,
    openingCashCalc, openingBankCalc,
    cashOverride: cashOverride ? cashOverride.balance_after : null,
    bankOverride: bankOverride ? bankOverride.balance_after : null,
    dayCashIn, dayBankIn, dayFeesCash, dayFeesBank,
    todayCashAdj, todayBankAdj,
    dayDeposits, dayTransfers, dayReceiving,
  };
}

/**
 * writeAuditLog(params)
 * ---------------------
 * Writes a single audit log entry to BalanceAuditLog entity.
 * Non-blocking — caller does not need to await unless ordering matters.
 */
export async function writeAuditLog({ eventType, transactionId, transactionRef, staff, cashDelta, bankDelta, description }) {
  await base44.entities.BalanceAuditLog.create({
    timestamp: new Date().toISOString(),
    event_type: eventType,
    transaction_id: transactionId || '',
    transaction_ref: transactionRef || '',
    staff: staff || '',
    cash_delta: cashDelta || 0,
    bank_delta: bankDelta || 0,
    description: description || '',
  });
}

/**
 * Legacy shim — kept for backward compatibility with existing call sites.
 * New code should rely on computeBalancesFromTransactions instead.
 * @deprecated
 */
export async function applyTxBalance() {
  // No-op: balances are now computed, not stored.
  // Balance state is always derived from raw transactions at render time.
}

/**
 * Legacy shim — no longer writes to BalanceRecord.
 * @deprecated
 */
export async function adjustBalance() {
  // No-op: use BalanceAdjustment entity via BalanceAdjustDialog instead.
}