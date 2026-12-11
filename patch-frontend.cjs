const fs = require('fs');

const report = [];
let failed = false;

function step(name, run) {
  try {
    const result = run();
    report.push(`${name}: ${result}`);
    if (result === 'TARGET_MISSING') {
      failed = true;
    }
  } catch (error) {
    report.push(`${name}: ERROR ${error.message}`);
    failed = true;
  }
}

step('service', () => {
  const target = 'src/services/vendorPortal.service.js';
  let s = fs.readFileSync(target, 'utf8');
  if (s.includes('listInvoiceStock')) {
    return 'ALREADY_PATCHED';
  }
  const anchor = "export const createGrn = (payload) => post('/vendor/grns', payload);";
  if (!s.includes(anchor)) {
    return 'TARGET_MISSING';
  }
  const block = `${anchor}

export const listInvoiceStock = () => get('/vendor/invoices/stock');
export const listInvoices = (params = {}) => get(\`/vendor/invoices\${buildQuery(params)}\`);
export const getInvoice = (invoiceId) => get(\`/vendor/invoices/\${invoiceId}\`);
export const createInvoice = (payload) => post('/vendor/invoices', payload);

export const listDispatchStock = () => get('/vendor/dispatch-stock');
export const listDispatches = (params = {}) => get(\`/vendor/dispatches\${buildQuery(params)}\`);
export const createDispatch = (payload) => post('/vendor/dispatches', payload);`;
  fs.writeFileSync(target, s.replace(anchor, block));
  return 'PATCHED';
});

step('shell-import', () => {
  const target = 'src/features/vendor-portal/VendorShell.jsx';
  let s = fs.readFileSync(target, 'utf8');
  if (s.includes('FileText')) {
    return 'ALREADY_PATCHED';
  }
  const anchor = "import { ClipboardList, LogOut, Menu, PackagePlus, Plus, Store, X } from 'lucide-react';";
  if (!s.includes(anchor)) {
    return 'TARGET_MISSING';
  }
  fs.writeFileSync(
    target,
    s.replace(
      anchor,
      "import { ClipboardList, FileText, LogOut, Menu, PackagePlus, Plus, Store, Truck, X } from 'lucide-react';"
    )
  );
  return 'PATCHED';
});

step('shell-links', () => {
  const target = 'src/features/vendor-portal/VendorShell.jsx';
  let s = fs.readFileSync(target, 'utf8');
  if (s.includes("'/vendor/invoices'")) {
    return 'ALREADY_PATCHED';
  }
  const match = s.match(/const links = \[([\s\S]*?)\n\];/);
  if (!match) {
    return 'TARGET_MISSING';
  }
  const body = match[1].replace(/,\s*$/, '');
  const rebuilt = `const links = [${body},
  { to: '/vendor/invoices', label: 'Client invoices', icon: FileText, end: false },
  { to: '/vendor/dispatch', label: 'Send to logistician', icon: Truck, end: false }
];`;
  fs.writeFileSync(target, s.replace(match[0], rebuilt));
  return 'PATCHED';
});

step('routes-import', () => {
  const target = 'src/routes/AppRoutes.jsx';
  let s = fs.readFileSync(target, 'utf8');
  if (s.includes('VendorInvoicesPage')) {
    return 'ALREADY_PATCHED';
  }
  const anchor = "import VendorDrugsPage from '../features/vendor-portal/VendorDrugsPage.jsx';\n";
  if (!s.includes(anchor)) {
    return 'TARGET_MISSING';
  }
  fs.writeFileSync(
    target,
    s.replace(
      anchor,
      `${anchor}import VendorInvoicesPage from '../features/vendor-portal/VendorInvoicesPage.jsx';
import VendorInvoiceNewPage from '../features/vendor-portal/VendorInvoiceNewPage.jsx';
import VendorInvoiceDetailPage from '../features/vendor-portal/VendorInvoiceDetailPage.jsx';
import VendorDispatchPage from '../features/vendor-portal/VendorDispatchPage.jsx';
`
    )
  );
  return 'PATCHED';
});

step('routes-path', () => {
  const target = 'src/routes/AppRoutes.jsx';
  let s = fs.readFileSync(target, 'utf8');
  if (s.includes('path="/vendor/invoices"')) {
    return 'ALREADY_PATCHED';
  }
  const anchor = '        <Route path="/vendor/drugs" element={<VendorDrugsPage />} />\n';
  if (!s.includes(anchor)) {
    return 'TARGET_MISSING';
  }
  fs.writeFileSync(
    target,
    s.replace(
      anchor,
      `${anchor}        <Route path="/vendor/invoices" element={<VendorInvoicesPage />} />
        <Route path="/vendor/invoices/new" element={<VendorInvoiceNewPage />} />
        <Route path="/vendor/invoices/:invoiceId" element={<VendorInvoiceDetailPage />} />
        <Route path="/vendor/dispatch" element={<VendorDispatchPage />} />
`
    )
  );
  return 'PATCHED';
});

report.forEach((line) => console.log(line));
console.log(failed ? 'FRONTEND_PATCH_FAILED' : 'FRONTEND_PATCH_OK');
process.exit(failed ? 1 : 0);
