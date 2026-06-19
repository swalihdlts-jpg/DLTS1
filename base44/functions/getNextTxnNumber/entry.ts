import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

/**
 * Returns the next sequential TXN number for today (Dubai time).
 * Pattern: TXN-YYYYMMDD-NNNN
 * Sequence resets daily.
 */
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get today's date in Dubai timezone (UTC+4)
  const now = new Date();
  const dubaiTime = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  const year  = dubaiTime.getUTCFullYear();
  const month = String(dubaiTime.getUTCMonth() + 1).padStart(2, '0');
  const day   = String(dubaiTime.getUTCDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;
  const prefix = `TXN-${datePart}-`;

  // Fetch recent transactions and find max sequence for today
  let maxSeq = 0;
  let skip = 0;
  const batchSize = 200;

  while (true) {
    const batch = await base44.asServiceRole.entities.Transaction.list('-created_date', batchSize, skip);
    if (!batch || batch.length === 0) break;

    for (const tx of batch) {
      if (tx.auto_ref && tx.auto_ref.startsWith(prefix)) {
        const seqStr = tx.auto_ref.slice(prefix.length);
        const seq = parseInt(seqStr, 10);
        if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }

    if (batch.length < batchSize) break;

    // Stop if oldest record in batch is before today
    const oldest = batch[batch.length - 1];
    const oldestDate = new Date(oldest.created_date || oldest.date || 0);
    const oldestDubai = new Date(oldestDate.getTime() + 4 * 60 * 60 * 1000);
    const oldestDateStr = `${oldestDubai.getUTCFullYear()}${String(oldestDubai.getUTCMonth()+1).padStart(2,'0')}${String(oldestDubai.getUTCDate()).padStart(2,'0')}`;
    if (oldestDateStr < datePart) break;

    skip += batchSize;
  }

  const nextSeq = maxSeq + 1;
  const nextRef = `${prefix}${String(nextSeq).padStart(4, '0')}`;

  return Response.json({ next_ref: nextRef, sequence: nextSeq, date_part: datePart });
});