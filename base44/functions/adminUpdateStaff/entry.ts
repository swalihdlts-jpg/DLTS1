import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const isAdminUser = (user) => user?.role === 'admin' || user?._app_role === 'admin';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!isAdminUser(user)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { action, userId, full_name, avatar_url, targetEmail, role, portal_mobile, salary_amount, annual_leave_days, leave_used_days, staff_position } = body;

    if (action === 'resetPassword') {
      if (!targetEmail) return Response.json({ error: 'targetEmail is required' }, { status: 400 });
      await base44.auth.resetPasswordRequest(targetEmail);
      return Response.json({ success: true });
    }

    if (!userId) return Response.json({ error: 'userId is required' }, { status: 400 });

    const updates = {};
    if (full_name !== undefined) updates.display_name = full_name.trim();
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;
    if (role !== undefined) updates.role = role;
    if (portal_mobile !== undefined) updates.portal_mobile = portal_mobile;
    if (salary_amount !== undefined) updates.salary_amount = Number(salary_amount) || 0;
    if (annual_leave_days !== undefined) updates.annual_leave_days = Number(annual_leave_days) || 0;
    if (leave_used_days !== undefined) updates.leave_used_days = Number(leave_used_days) || 0;
    if (staff_position !== undefined) updates.staff_position = staff_position;

    if (Object.keys(updates).length > 0) {
      await base44.asServiceRole.entities.User.update(userId, updates);
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});