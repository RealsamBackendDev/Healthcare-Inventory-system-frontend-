const fs = require('fs');

const results = [];

const patchFile = (label, file, apply) => {
  if (!fs.existsSync(file)) {
    results.push(label + ': TARGET_MISSING');
    return;
  }
  const before = fs.readFileSync(file, 'utf8');
  const after = apply(before);
  if (after === null) {
    results.push(label + ': TARGET_MISSING');
    return;
  }
  if (after === before) {
    results.push(label + ': ALREADY_PATCHED');
    return;
  }
  fs.writeFileSync(file + '.bak-p53', before);
  fs.writeFileSync(file, after);
  results.push(label + ': PATCHED');
};

patchFile('shell-print-css', 'src/features/vendor-portal/VendorShell.jsx', (source) => {
  if (source.includes('@media print')) {
    return source;
  }
  const anchor = '      <header className="no-print border-b border-sand-200 bg-white">';
  if (!source.includes(anchor)) {
    return null;
  }
  const block = [
    '      <style>{`@media print { .no-print { display: none !important; } }`}</style>',
    anchor
  ].join('\n');
  return source.replace(anchor, block);
});

patchFile('service', 'src/services/vendorPortal.service.js', (source) => {
  if (source.includes('createSupplyInvoice')) {
    return source;
  }
  const anchor = "export const listInvoiceStock = () => get('/vendor/invoices/stock');";
  if (!source.includes(anchor)) {
    return null;
  }
  const block = [
    anchor,
    "export const listLogisticians = () => get('/vendor/local-governments');",
    'export const getSupplyReport = (params = {}) =>',
    '  get(`/vendor/invoices/supply-report${buildQuery(params)}`);',
    "export const createSupplyInvoice = (payload) => post('/vendor/invoices/from-supply', payload);"
  ].join('\n');
  return source.replace(anchor, block);
});

patchFile('invoice-detail', 'src/features/vendor-portal/VendorInvoiceDetailPage.jsx', (source) => {
  if (source.includes('Supplied to ')) {
    return source;
  }
  const anchor = [
    '                {invoice.clientAddress ? (',
    '                  <p className="text-xs text-primary-600">{invoice.clientAddress}</p>',
    '                ) : null}',
    '              </div>'
  ].join('\n');
  if (!source.includes(anchor)) {
    return null;
  }
  const block = [
    '                {invoice.clientAddress ? (',
    '                  <p className="text-xs text-primary-600">{invoice.clientAddress}</p>',
    '                ) : null}',
    '                {invoice.localGovernmentName ? (',
    '                  <p className="text-xs text-primary-600">',
    '                    Supplied to {invoice.localGovernmentName}',
    "                    {invoice.supplyDate ? ` on ${formatDate(invoice.supplyDate)}` : ''}",
    '                  </p>',
    '                ) : null}',
    '              </div>'
  ].join('\n');
  return source.replace(anchor, block);
});

patchFile('invoice-list', 'src/features/vendor-portal/VendorInvoicesPage.jsx', (source) => {
  if (source.includes('load the supply report')) {
    return source;
  }
  const anchor = [
    '              Raise an invoice for a client from the stock you hold. Any past year stays available, so you',
    '              can print an old invoice again.'
  ].join('\n');
  if (!source.includes(anchor)) {
    return null;
  }
  const block = [
    '              Pick the logistician you supplied and the date, load the supply report, then raise the invoice',
    '              from that stock. Any past year stays available, so you can print an old invoice again.'
  ].join('\n');
  return source.replace(anchor, block);
});

results.forEach((line) => console.log(line));

if (results.some((line) => line.includes('TARGET_MISSING'))) {
  console.log('FRONTEND_PATCH_INCOMPLETE');
  process.exit(1);
}

console.log('FRONTEND_PATCH_OK');
