import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CONNECTOR_ID = '6a01f9040002e1bf141f821e';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { transaction, sheet_id } = body;

    if (!transaction) return Response.json({ error: 'Missing transaction' }, { status: 400 });
    if (!sheet_id)    return Response.json({ error: 'Missing sheet_id' }, { status: 400 });

    // Get the app user's Google Sheets access token
    const { accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);

    // Build the row values matching the Excel columns:
    // DATE | CUSTOMER NAME | TRANSACTION DESCRIPTION | Done By | Source | Total Received | GOV FEES | DEPOSIT/TRANSFER | BANK BALANCE | TXN REF | STATUS | PAYMENT MODE | NOTES
    const txDate = transaction.date
      ? new Date(transaction.date).toLocaleDateString('en-GB')
      : new Date().toLocaleDateString('en-GB');

    const description = transaction.service_display || transaction.service_type || transaction.main_category || '';
    const received = transaction.status === 'Partial'
      ? (transaction.partial_amount || 0)
      : (transaction.received || 0);
    const govtFee = transaction.govt_fee_status === 'Paid'
      ? (transaction.deducted_paid > 0 ? transaction.deducted_paid : (transaction.deducted || 0))
      : 0;

    const row = [
      txDate,
      transaction.customer_name || '',
      description,
      transaction.staff || '',
      transaction.walk_in_type || 'walkin',
      received,
      govtFee,
      '',                           // DEPOSIT/TRANSFER — filled by movements, not tx
      '',                           // BANK BALANCE — running calc in sheet
      transaction.auto_ref || '',
      transaction.status || '',
      transaction.payment_mode || 'Cash',
      transaction.notes || '',
      transaction.emirates_id || '',
      transaction.mobile || '',
    ];

    // Append the row to the sheet (Sheet1 by default, or first sheet)
    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheet_id}/values/Sheet1!A:O:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

    const appendRes = await fetch(appendUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [row],
      }),
    });

    if (!appendRes.ok) {
      const err = await appendRes.text();
      return Response.json({ error: `Google Sheets API error: ${err}` }, { status: 400 });
    }

    const result = await appendRes.json();
    return Response.json({ success: true, updatedRange: result.updates?.updatedRange });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});