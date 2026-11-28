export const VENDOR_STATUSES = [
  'draft',
  'pending_screening',
  'screened',
  'registered',
  'suspended',
  'excluded'
];

const meta = {
  draft: { label: 'Draft', className: 'bg-sand-100 text-primary-700 border-sand-300' },
  pending_screening: {
    label: 'Awaiting screening',
    className: 'bg-primary-100 text-primary-800 border-primary-200'
  },
  screened: { label: 'Screened', className: 'bg-primary-50 text-primary-700 border-primary-200' },
  registered: { label: 'Registered', className: 'bg-leaf-50 text-primary-700 border-leaf-200' },
  suspended: { label: 'Suspended', className: 'bg-maroon-50 text-maroon-600 border-maroon-200' },
  excluded: { label: 'Excluded', className: 'bg-maroon-600 text-white border-maroon-600' }
};

export const statusMeta = (status) =>
  meta[status] || { label: status || 'Unknown', className: 'bg-sand-100 text-primary-700 border-sand-300' };

export const expiryMeta = (state) => {
  if (state === 'expired') {
    return { label: 'Expired', className: 'bg-maroon-600 text-white border-maroon-600' };
  }
  if (state === 'near_expiry') {
    return { label: 'Expiring soon', className: 'bg-maroon-50 text-maroon-600 border-maroon-200' };
  }
  return { label: 'In date', className: 'bg-leaf-50 text-primary-700 border-leaf-200' };
};
