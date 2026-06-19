import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { userId, full_name } = await req.json();
  if (!userId || !full_name?.trim()) {
    return Response.json({ error: 'userId and full_name are required' }, { status: 400 });
  }

  await base44.asServiceRole.entities.User.update(userId, { full_name: full_name.trim() });

  return Response.json({ success: true });
});