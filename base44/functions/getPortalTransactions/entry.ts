import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const normalizeMobile = (value) => String(value || '').replace(/\D/g, '').replace(/^971/, '');

const txHasVendor = (tx, vendorIds, vendorNames, vendorMobile) => {
  const normalizedVendorMobile = normalizeMobile(vendorMobile);
  if (normalizeMobile(tx.vendor_mobile) && normalizeMobile(tx.vendor_mobile) === normalizedVendorMobile) return true;
  if (tx.vendor_id && vendorIds.has(tx.vendor_id)) return true;
  if (tx.vendor_name && vendorNames.has(String(tx.vendor_name).toLowerCase())) return true;

  let rows = tx.vendors || [];
  if (typeof rows === 'string') {
    try { rows = JSON.parse(rows); } catch { rows = []; }
  }
  if (!Array.isArray(rows)) return false;

  return rows.some((row) => {
    const rowName = String(row?.name || '').toLowerCase();
    const rowVendorId = row?.vendor_id || row?.id;
    const rowMobile = normalizeMobile(row?.mobile || row?.vendor_mobile);
    return (rowMobile && rowMobile === normalizedVendorMobile) ||
      (rowVendorId && vendorIds.has(rowVendorId)) ||
      (rowName && vendorNames.has(rowName));
  });
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const portalMobile = normalizeMobile(user.portal_mobile);
    if (!portalMobile) {
      return Response.json({ transactions: [], message: 'No portal mobile number is set for this user.' });
    }

    const allTransactions = await base44.asServiceRole.entities.Transaction.list('-created_date', 500);

    if (user.role === 'customer_portal') {
      const transactions = allTransactions.filter((tx) => normalizeMobile(tx.mobile) === portalMobile);
      return Response.json({ portal: 'customer', transactions });
    }

    if (user.role === 'vendor_portal') {
      const vendors = await base44.asServiceRole.entities.Vendor.list('-created_date', 500);
      const matchedVendors = vendors.filter((vendor) => normalizeMobile(vendor.mobile) === portalMobile);
      const vendorIds = new Set(matchedVendors.map((vendor) => vendor.id).filter(Boolean));
      const vendorNames = new Set(matchedVendors.map((vendor) => String(vendor.name || '').toLowerCase()).filter(Boolean));
      const transactions = allTransactions.filter((tx) => txHasVendor(tx, vendorIds, vendorNames, portalMobile));
      return Response.json({ portal: 'vendor', vendors: matchedVendors, transactions });
    }

    return Response.json({ error: 'Portal access only' }, { status: 403 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});