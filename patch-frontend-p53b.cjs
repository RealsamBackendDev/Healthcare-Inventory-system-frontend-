const fs = require('fs');
const path = require('path');

const root = process.cwd();
let failed = false;

const swap = (file, label, marker, oldText, newText) => {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    console.log(`${label}: TARGET_MISSING`);
    failed = true;
    return;
  }
  const current = fs.readFileSync(full, 'utf8');
  if (current.includes(marker)) {
    console.log(`${label}: ALREADY_PATCHED`);
    return;
  }
  if (!current.includes(oldText)) {
    console.log(`${label}: TARGET_MISSING`);
    failed = true;
    return;
  }
  fs.copyFileSync(full, `${full}.bak-p53b`);
  fs.writeFileSync(full, current.replace(oldText, newText));
  console.log(`${label}: PATCHED`);
};

swap(
  'src/services/vendorPortal.service.js',
  'service: listSupplyDays',
  'export const listSupplyDays',
  "export const createSupplyInvoice = (payload) => post('/vendor/invoices/from-supply', payload);",
  "export const listSupplyDays = (params = {}) =>\n  get(`/vendor/invoices/supply-days${buildQuery(params)}`);\nexport const createSupplyInvoice = (payload) => post('/vendor/invoices/from-supply', payload);"
);

swap(
  'src/features/vendor-portal/VendorShell.jsx',
  'shell: stock label',
  "label: 'Stock on hand'",
  "{ to: '/vendor', label: 'My stock'",
  "{ to: '/vendor', label: 'Stock on hand'"
);

swap(
  'src/features/vendor-portal/VendorShell.jsx',
  'shell: grn label',
  "label: 'Receive stock'",
  "label: 'Goods received (GRN)'",
  "label: 'Receive stock'"
);

swap(
  'src/features/vendor-portal/VendorShell.jsx',
  'shell: invoices label',
  "label: 'Invoices'",
  "label: 'Client invoices'",
  "label: 'Invoices'"
);

swap(
  'src/features/vendor-portal/VendorShell.jsx',
  'shell: dispatch label',
  "label: 'Send stock out'",
  "label: 'Send to logistician'",
  "label: 'Send stock out'"
);

swap(
  'src/features/vendor-portal/VendorInvoicesPage.jsx',
  'invoices: title',
  '>Invoices</h1>',
  '>Client invoices</h1>',
  '>Invoices</h1>'
);

swap(
  'src/features/vendor-portal/VendorInvoicesPage.jsx',
  'invoices: intro',
  'and the dates, choose the supply day',
  'and the date, load the supply report, then raise the invoice',
  'and the dates, choose the supply day, then save the invoice'
);

swap(
  'src/features/vendor-portal/VendorInvoicesPage.jsx',
  'invoices: button',
  'Make an invoice',
  'New invoice',
  'Make an invoice'
);

swap(
  'src/features/vendor-portal/VendorInvoicesPage.jsx',
  'invoices: empty state',
  'Make an invoice, or pick All years',
  'Raise a new invoice, or pick All years',
  'Make an invoice, or pick All years'
);

swap(
  'src/features/vendor-portal/VendorStockPage.jsx',
  'stock: title',
  '>Stock on hand</h1>',
  '>Stock you can supply</h1>',
  '>Stock on hand</h1>'
);

swap(
  'src/features/vendor-portal/VendorGrnsPage.jsx',
  'grns: title',
  '>Receive stock</h1>',
  '>Goods received notes</h1>',
  '>Receive stock</h1>'
);

swap(
  'src/features/vendor-portal/VendorGrnNewPage.jsx',
  'grn new: title',
  '>Record a delivery</h1>',
  '>New GRN</h1>',
  '>Record a delivery</h1>'
);

if (failed) {
  console.log('FRONTEND_PATCH_FAILED');
  process.exit(1);
}

console.log('FRONTEND_PATCH_OK');
