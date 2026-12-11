const fs = require('fs');
const path = require('path');

const serviceOld = "export const submitForScreening = () => post('/vendor/submit');";
const serviceNew = [
  serviceOld,
  '',
  "export const listVendorDrugs = (params = {}) => get(`/vendor/vendor-drugs${buildQuery(params)}`);",
  '',
  "export const createVendorDrug = (payload) => post('/vendor/vendor-drugs', payload);",
  '',
  'export const updateVendorDrug = (drugId, payload) => patch(`/vendor/vendor-drugs/${drugId}`, payload);',
  '',
  'export const listGrns = (params = {}) => get(`/vendor/grns${buildQuery(params)}`);',
  '',
  'export const getGrn = (grnId) => get(`/vendor/grns/${grnId}`);',
  '',
  "export const createGrn = (payload) => post('/vendor/grns', payload);"
].join('\n');

const importOld = "import VendorPortalRequestsPage from '../features/vendor-portal/VendorRequestsPage.jsx';";
const importNew = [
  importOld,
  "import VendorGrnsPage from '../features/vendor-portal/VendorGrnsPage.jsx';",
  "import VendorGrnNewPage from '../features/vendor-portal/VendorGrnNewPage.jsx';",
  "import VendorGrnDetailPage from '../features/vendor-portal/VendorGrnDetailPage.jsx';",
  "import VendorDrugsPage from '../features/vendor-portal/VendorDrugsPage.jsx';"
].join('\n');

const routesOld = '        <Route path="/vendor/requests" element={<VendorPortalRequestsPage />} />';
const routesNew = [
  routesOld,
  '        <Route path="/vendor/grn" element={<VendorGrnsPage />} />',
  '        <Route path="/vendor/grn/new" element={<VendorGrnNewPage />} />',
  '        <Route path="/vendor/grn/:grnId" element={<VendorGrnDetailPage />} />',
  '        <Route path="/vendor/drugs" element={<VendorDrugsPage />} />'
].join('\n');

const edits = [
  { file: 'src/services/vendorPortal.service.js', pairs: [[serviceOld, serviceNew]] },
  {
    file: 'src/routes/AppRoutes.jsx',
    pairs: [
      [importOld, importNew],
      [routesOld, routesNew]
    ]
  }
];

let changed = 0;
let already = 0;
const missing = [];

for (const entry of edits) {
  let text = fs.readFileSync(entry.file, 'utf8');
  let touched = false;
  for (const pair of entry.pairs) {
    const find = pair[0];
    const replace = pair[1];
    if (text.indexOf(replace) !== -1 && text.indexOf(find) === -1) {
      continue;
    }
    if (text.indexOf(find) === -1) {
      missing.push(entry.file + ' :: ' + find.split('\n')[0].slice(0, 50));
      continue;
    }
    text = text.split(find).join(replace);
    touched = true;
  }
  if (touched) {
    const backup = path.join('.bak-p36', entry.file);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    if (!fs.existsSync(backup)) {
      fs.copyFileSync(entry.file, backup);
    }
    fs.writeFileSync(entry.file, text);
    changed += 1;
    console.log('PATCHED ' + entry.file);
  } else {
    already += 1;
    console.log('ALREADY ' + entry.file);
  }
}

console.log('PATCHED ' + changed + ' file(s), already ' + already);
if (missing.length) {
  console.log('MISSING');
  missing.forEach((line) => console.log('  ' + line));
}
