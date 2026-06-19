import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const date = body.date || new Date().toISOString().slice(0, 10);
    const reasonKey = `__opening__${date}__bank`;
    const adjustments = await base44.asServiceRole.entities.BalanceAdjustment.filter({ balance_type: 'bank' }, '-created_date', 500);
    const hasOpening = adjustments.some((item) => String(item.reason || '').startsWith(reasonKey));

    return Response.json({ hasOpening, date });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});