import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Get today's date in Dubai time (UTC+4)
    const now = new Date();
    const dubaiOffset = 4 * 60; // UTC+4 in minutes
    const dubaiNow = new Date(now.getTime() + dubaiOffset * 60 * 1000);
    const todayStr = dubaiNow.toISOString().split('T')[0]; // YYYY-MM-DD
    const todayStart = new Date(todayStr + 'T00:00:00+04:00').toISOString();
    const todayEnd = new Date(todayStr + 'T23:59:59+04:00').toISOString();

    // Fetch today's transactions
    const allTransactions = await base44.asServiceRole.entities.Transaction.filter({
      date: { $gte: todayStart, $lte: todayEnd }
    });

    // Fetch today's petty expenses
    const allExpenses = await base44.asServiceRole.entities.PettyExpense.filter({
      date: { $gte: todayStart, $lte: todayEnd }
    });

    // Compute summary
    let totalReceived = 0, totalCash = 0, totalBank = 0, totalProfit = 0, totalDeducted = 0;
    let countPaid = 0, countPending = 0, countPartial = 0, countCancelled = 0;
    const staffMap = {};

    for (const tx of allTransactions) {
      if (tx.status === 'Cancelled') { countCancelled++; continue; }

      totalReceived += tx.received || 0;
      totalProfit += tx.profit || 0;
      totalDeducted += tx.deducted || 0;

      if (tx.payment_mode === 'Cash') totalCash += tx.received || 0;
      else if (tx.payment_mode === 'Bank') totalBank += tx.received || 0;
      else if (tx.payment_mode === 'Split') {
        totalCash += tx.cash_amount || 0;
        totalBank += tx.bank_amount || 0;
      }

      if (tx.status === 'Paid') countPaid++;
      else if (tx.status === 'Pending') countPending++;
      else if (tx.status === 'Partial') countPartial++;

      const staff = tx.staff || 'Unassigned';
      if (!staffMap[staff]) staffMap[staff] = { count: 0, received: 0, profit: 0 };
      staffMap[staff].count++;
      staffMap[staff].received += tx.received || 0;
      staffMap[staff].profit += tx.profit || 0;
    }

    const totalExpensesCash = allExpenses.filter(e => e.payment_mode === 'Cash').reduce((s, e) => s + (e.amount || 0), 0);
    const totalExpensesBank = allExpenses.filter(e => e.payment_mode === 'Bank').reduce((s, e) => s + (e.amount || 0), 0);
    const totalExpenses = totalExpensesCash + totalExpensesBank;

    // Build staff rows HTML
    const staffRows = Object.entries(staffMap).map(([name, data]) =>
      `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #1e293b;">${name}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #1e293b;text-align:center;">${data.count}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #1e293b;text-align:right;">AED ${data.received.toFixed(2)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #1e293b;text-align:right;">AED ${data.profit.toFixed(2)}</td>
      </tr>`
    ).join('');

    const formattedDate = dubaiNow.toLocaleDateString('en-AE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;color:#e2e8f0;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#1e3a5f,#0f172a);border:1px solid #1e40af;border-radius:12px;padding:28px 32px;margin-bottom:20px;text-align:center;">
      <div style="font-size:22px;font-weight:700;color:#60a5fa;letter-spacing:1px;">DLTS OFFICE MANAGER</div>
      <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Daily Report Summary</div>
      <div style="font-size:15px;font-weight:600;color:#e2e8f0;margin-top:10px;">${formattedDate}</div>
    </div>

    <!-- Key Stats -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
      <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;">
        <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Total Received</div>
        <div style="font-size:22px;font-weight:700;color:#34d399;margin-top:4px;">AED ${totalReceived.toFixed(2)}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;">
        <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Net Profit</div>
        <div style="font-size:22px;font-weight:700;color:#60a5fa;margin-top:4px;">AED ${totalProfit.toFixed(2)}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;">
        <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Cash Collected</div>
        <div style="font-size:20px;font-weight:600;color:#fbbf24;margin-top:4px;">AED ${totalCash.toFixed(2)}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;">
        <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Bank Collected</div>
        <div style="font-size:20px;font-weight:600;color:#a78bfa;margin-top:4px;">AED ${totalBank.toFixed(2)}</div>
      </div>
    </div>

    <!-- Transaction Stats -->
    <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
      <div style="font-size:13px;font-weight:600;color:#94a3b8;margin-bottom:12px;text-transform:uppercase;letter-spacing:1px;">Transactions</div>
      <div style="display:flex;gap:20px;flex-wrap:wrap;">
        <span style="color:#34d399;">✓ ${countPaid} Paid</span>
        <span style="color:#f59e0b;">⏳ ${countPending} Pending</span>
        <span style="color:#60a5fa;">½ ${countPartial} Partial</span>
        <span style="color:#f87171;">✗ ${countCancelled} Cancelled</span>
        <span style="color:#94a3b8;">Total: ${allTransactions.length}</span>
      </div>
      <div style="margin-top:10px;color:#94a3b8;font-size:13px;">Govt. Fees Deducted: <strong style="color:#f87171;">AED ${totalDeducted.toFixed(2)}</strong></div>
    </div>

    <!-- Petty Expenses -->
    ${totalExpenses > 0 ? `
    <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
      <div style="font-size:13px;font-weight:600;color:#94a3b8;margin-bottom:8px;text-transform:uppercase;letter-spacing:1px;">Petty Expenses</div>
      <div style="display:flex;gap:20px;">
        <span style="color:#fbbf24;">Cash: AED ${totalExpensesCash.toFixed(2)}</span>
        <span style="color:#a78bfa;">Bank: AED ${totalExpensesBank.toFixed(2)}</span>
        <span style="color:#f87171;">Total: AED ${totalExpenses.toFixed(2)}</span>
      </div>
    </div>` : ''}

    <!-- Staff Breakdown -->
    ${staffRows ? `
    <div style="background:#1e293b;border:1px solid #334155;border-radius:10px;overflow:hidden;margin-bottom:20px;">
      <div style="padding:14px 20px;font-size:13px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #334155;">Staff Performance</div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#0f172a;">
            <th style="padding:10px 12px;text-align:left;color:#64748b;font-weight:500;">Staff</th>
            <th style="padding:10px 12px;text-align:center;color:#64748b;font-weight:500;">Txns</th>
            <th style="padding:10px 12px;text-align:right;color:#64748b;font-weight:500;">Received</th>
            <th style="padding:10px 12px;text-align:right;color:#64748b;font-weight:500;">Profit</th>
          </tr>
        </thead>
        <tbody>${staffRows}</tbody>
      </table>
    </div>` : ''}

    <!-- Footer -->
    <div style="text-align:center;font-size:11px;color:#475569;margin-top:16px;">
      This is an automated report generated by DLTS Office Manager Pro at 9:00 PM Dubai Time.
    </div>
  </div>
</body>
</html>`;

    // Get all users
    const users = await base44.asServiceRole.entities.User.list();
    const recipients = users.filter(u => u.email).map(u => u.email);

    if (recipients.length === 0) {
      return Response.json({ success: false, message: 'No recipients found' });
    }

    // Get Gmail access token
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

    // Send email to each recipient
    const subject = `Daily Report — ${formattedDate} | AED ${totalReceived.toFixed(2)} Received`;
    let sent = 0;

    for (const email of recipients) {
      const rawMessage = [
        `To: ${email}`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        ``,
        htmlBody
      ].join('\r\n');

      const encoded = btoa(unescape(encodeURIComponent(rawMessage)))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ raw: encoded })
      });

      if (res.ok) sent++;
    }

    return Response.json({
      success: true,
      message: `Daily report sent to ${sent}/${recipients.length} recipients`,
      date: todayStr,
      summary: { totalReceived, totalProfit, totalCash, totalBank, transactions: allTransactions.length }
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});