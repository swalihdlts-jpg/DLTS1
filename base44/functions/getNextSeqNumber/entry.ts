import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Use service role to atomically read + increment the counter
    const counters = await base44.asServiceRole.entities.InvoiceCounter.filter({ type: 'seq_number' });
    
    let counter = counters[0];
    const lastSeq = counter ? (counter.last_seq || 0) : 0;
    const nextSeq = lastSeq + 1;
    const formatted = String(nextSeq).padStart(4, '0'); // e.g. 0001, 0002...

    if (counter) {
      await base44.asServiceRole.entities.InvoiceCounter.update(counter.id, { last_seq: nextSeq });
    } else {
      // First time: create the counter record
      const now = new Date();
      const period = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}`;
      await base44.asServiceRole.entities.InvoiceCounter.create({
        type: 'seq_number',
        period,
        last_seq: nextSeq,
      });
    }

    return Response.json({ seq: nextSeq, formatted, emirates_id_equivalent: `SEQ-${formatted}` });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});