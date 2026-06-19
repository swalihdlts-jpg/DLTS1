import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const data = await req.json();
        const created = await base44.asServiceRole.entities.ServiceCategory.create(data);
        return Response.json(created);
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});