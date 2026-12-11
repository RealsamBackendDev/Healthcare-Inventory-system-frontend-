import { useCallback, useEffect, useState } from 'react';
import { MinusCircle, PlusCircle, Printer, RefreshCw, Search, Truck, XCircle } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate, formatDateTime, formatQuantity, titleCase } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';
import { normalizeDrugName, stockMatchesItem } from '../../utils/drugName.js';

// A batch belongs to a line only when it is the same drug. The generic name
// decides: a vendor can hold many brands of one generic (Diclomol and
// Diclofenac are both Diclofenac).
const batchMatchesItem = (option, item) => stockMatchesItem(option, item);

// The line is the generic drug. The brand is extra, not a second drug.
const optionTitle = (option) => {
  const generic = option.genericName || option.drugName || '';
  const brand =
    option.brandName && normalizeDrugName(option.brandName) !== normalizeDrugName(generic)
      ? option.brandName
      : null;
  return brand ? `${generic} · ${brand}` : generic;
};

// The batch decides the most a line can take. The vendor may send more or
// less than was asked, so the asked amount is only the starting number.
const batchLimit = (option) => {
  const left = Number(option?.quantityAvailable || 0);
  return Number.isFinite(left) && left > 0 ? left : 0;
};

// Start the line at the asked amount, but never above what the batch holds.
const startQuantity = (item, option) => {
  if (!option) {
    return 0;
  }
  const left = batchLimit(option);
  const asked = Number(item?.requestedQuantity);
  const start = Number.isFinite(asked) && asked > 0 ? Math.min(asked, left) : left;
  return start > 0 ? start : 0;
};

// A request waits for the vendor only while it was just sent or accepted.
// Once the vendor dispatches, the invoice is ready and the vendor is done,
// even if the LG store has not booked the stock into its shelves yet.
const isOpenRequest = (request) => ['sent', 'accepted'].includes(request.status);

// The choices in the filter dropdown on the request page.
const REQUEST_FILTERS = [
  { value: 'all', label: 'All requests' },
  { value: 'awaiting', label: 'Await dispatch' },
  { value: 'dispatched', label: 'Fully dispatched' },
  { value: 'partial', label: 'Partial dispatch' },
  { value: 'declined', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' }
];

const statusTone = {
  draft: 'text-primary-400',
  sent: 'text-leaf-600',
  accepted: 'text-amber-600',
  confirmed: 'text-primary-700',
  partially_received: 'text-leaf-600',
  received: 'text-leaf-700',
  declined: 'text-maroon-600',
  cancelled: 'text-primary-400'
};

// Why a request closed, in the list. The vendor sees the reason and the day.
const RequestOutcome = ({ request }) => {
  if (request.status === 'declined' && request.declinedReason) {
    return (
      <p className="mt-1 text-xs text-maroon-600">
        Declined
        {request.respondedAt ? ` on ${formatDateTime(request.respondedAt)}` : ''}:{' '}
        {request.declinedReason}
      </p>
    );
  }
  if (request.status === 'cancelled') {
    return (
      <p className="mt-1 text-xs text-maroon-600">
        Withdrawn by the local government
        {request.cancelledAt ? ` on ${formatDateTime(request.cancelledAt)}` : ''}
        {request.cancelReason ? `: ${request.cancelReason}` : ''}
      </p>
    );
  }
  return null;
};

export default function VendorRequestsPage() {
  const { hasPermission, vendor } = useAuth();
  const canRespond = hasPermission(PERMISSIONS.VENDOR_PORTAL_REQUESTS_RESPOND);

  const [requests, setRequests] = useState([]);
  const [detail, setDetail] = useState(null);
  const [lines, setLines] = useState({});
  const [dropped, setDropped] = useState([]);
  const [note, setNote] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [showDecline, setShowDecline] = useState(false);
  const [orderDate, setOrderDate] = useState('');
  const [orderDateNote, setOrderDateNote] = useState('');
  const [orderBusy, setOrderBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');

  // The search runs on the server, so the answer is right even when the
  // vendor has many requests. A change to the picked filter reloads the list.
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listRequests({
        category: filterStatus !== 'all' ? filterStatus : undefined,
        from: filterFrom || undefined,
        to: filterTo || undefined,
        pageSize: 100
      });
      setRequests(result?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Your requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterFrom, filterTo]);

  useEffect(() => {
    load();
  }, [load]);

  // Only batches of the drug on this line. The backend already sends each
  // line its own batches; we filter again as a second guard.
  const batchesFor = (request, item) => {
    const source = Array.isArray(item?.stockBatches)
      ? item.stockBatches
      : request?.stockOptions || [];
    return source.filter(
      (option) => Number(option.quantityAvailable) > 0 && batchMatchesItem(option, item)
    );
  };

  const prepareLines = (request) => {
    const next = {};
    (request.items || []).forEach((item) => {
      const options = batchesFor(request, item);
      const confirmedOption = options.find((option) => option.batchNumber === item.batchNumber);
      const chosen = confirmedOption || options[0] || null;
      const limit = batchLimit(chosen);
      const saved = Number(item.confirmedQuantity);
      const started =
        item.confirmedQuantity === null || item.confirmedQuantity === undefined || !Number.isFinite(saved)
          ? startQuantity(item, chosen)
          : Math.min(saved, limit);
      next[item.id] = {
        stockId: chosen ? chosen.id : '',
        quantityConfirmed: chosen ? String(started > 0 ? started : 0) : '0'
      };
    });
    setLines(next);
    setDropped([]);
    setNote(request.vendorNote || '');
    setDeclineReason('');
    setShowDecline(false);
  };

  const selectBatch = (item, stockId) => {
    const option = batchesFor(detail, item).find((entry) => entry.id === stockId);
    setLines((current) => ({
      ...current,
      [item.id]: {
        stockId,
        quantityConfirmed: option ? String(startQuantity(item, option)) : '0'
      }
    }));
  };

  // Why a line cannot be sent yet, in plain words. Empty string means it is fine.
  const lineProblem = (item) => {
    const option = batchesFor(detail, item).find(
      (entry) => entry.id === lines[item.id]?.stockId
    );
    if (!option) {
      return '';
    }
    const entered = Number(lines[item.id]?.quantityConfirmed || 0);
    if (!Number.isFinite(entered)) {
      return 'enter a number.';
    }
    if (entered < 0) {
      return 'enter 0 or more.';
    }
    if (entered <= 0) {
      return '';
    }
    const left = batchLimit(option);
    if (entered > left) {
      return `this batch has ${formatQuantity(left)} left. Enter ${formatQuantity(left)} or less.`;
    }
    return '';
  };

  const linePrice = (item) => {
    const option = batchesFor(detail, item).find((entry) => entry.id === lines[item.id]?.stockId);
    return option ? Number(option.unitPrice) : null;
  };

  const openDetail = async (requestId) => {
    setError('');
    setNotice('');
    try {
      const result = await vendorPortalService.getRequest(requestId);
      setDetail(result);
      prepareLines(result);
    } catch (loadError) {
      setError(loadError.message || 'The request could not be opened.');
    }
  };

  const updateLine = (itemId, key, value) => {
    setLines((current) => ({
      ...current,
      [itemId]: { ...(current[itemId] || {}), [key]: value }
    }));
  };

  const removeLine = (itemId) => {
    setDropped((current) => (current.includes(itemId) ? current : [...current, itemId]));
    setLines((current) => ({ ...current, [itemId]: { stockId: '', quantityConfirmed: '0' } }));
  };

  const restoreLine = (itemId) => {
    setDropped((current) => current.filter((id) => id !== itemId));
    const item = (detail?.items || []).find((entry) => entry.id === itemId);
    if (!item) {
      return;
    }
    const chosen = batchesFor(detail, item)[0] || null;
    setLines((current) => ({
      ...current,
      [itemId]: {
        stockId: chosen ? chosen.id : '',
        quantityConfirmed: chosen ? String(startQuantity(item, chosen)) : '0'
      }
    }));
  };

  const dispatch = async () => {
    const items = (detail.items || [])
      .filter((item) => !dropped.includes(item.id))
      .map((item) => ({
        itemId: item.id,
        stockId: lines[item.id]?.stockId || null,
        quantityConfirmed: Number(lines[item.id]?.quantityConfirmed || 0)
      }));

    if (!items.some((item) => item.quantityConfirmed > 0)) {
      setError('Pick a batch and quantity for at least one drug.');
      return;
    }

    // Catch a wrong amount here, so the vendor sees the line and the number.
    const overLine = (detail.items || [])
      .filter((item) => !dropped.includes(item.id))
      .find((item) => lineProblem(item));
    if (overLine) {
      setError(`${overLine.drugName}: ${lineProblem(overLine)}`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await vendorPortalService.dispatchRequest(detail.id, {
        note: note.trim() || null,
        items
      });
      setNotice(
        `${result.reference} dispatched. ${formatQuantity(
          result.confirmedQuantity
        )} units are now in the LG store (${result.receiptNumber}). The logistician can send them to the centres.`
      );
      setDetail(null);
      setLines({});
      setDropped([]);
      setNote('');
      await load();
    } catch (actionError) {
      const first = Array.isArray(actionError.details) ? actionError.details[0] : null;
      const more = first?.message ? ` ${first.message}.` : '';
      setError(`${actionError.message || 'The dispatch could not be posted.'}${more}`);
    } finally {
      setBusy(false);
    }
  };

  // Say that the order is seen, and give the day it will be delivered.
  const acknowledgeOrder = async () => {
    setOrderBusy('acknowledge');
    setError('');
    setNotice('');
    try {
      const order = await vendorPortalService.acknowledgePurchaseOrder(detail.id, {
        promisedDate: orderDate,
        note: orderDateNote.trim() || null
      });
      setDetail((current) => ({ ...current, purchaseOrder: order }));
      setNotice(`${order.poNumber} acknowledged for ${formatDate(order.promisedDate)}.`);
      setOrderDate('');
      setOrderDateNote('');
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The order could not be acknowledged.');
    } finally {
      setOrderBusy('');
    }
  };

  // A new delivery day waits for the local government to agree to it.
  const askNewDate = async () => {
    setOrderBusy('date');
    setError('');
    setNotice('');
    try {
      const order = await vendorPortalService.requestDeliveryDate(detail.id, {
        promisedDate: orderDate,
        note: orderDateNote.trim()
      });
      setDetail((current) => ({ ...current, purchaseOrder: order }));
      setNotice('Your new delivery day is sent. It waits for the local government.');
      setOrderDate('');
      setOrderDateNote('');
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The new delivery day could not be sent.');
    } finally {
      setOrderBusy('');
    }
  };

  const decline = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorPortalService.declineRequest(detail.id, declineReason.trim());
      setDetail(result);
      prepareLines(result);
      setNotice(`${result.reference} declined.`);
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The request could not be declined.');
    } finally {
      setBusy(false);
    }
  };

  const editable = canRespond && detail && isOpenRequest(detail);
  const openRequests = requests.filter(isOpenRequest);
  // Requests already answered: these stay in the vendor's record as the invoice.
  const answeredRequests = requests.filter((request) => !isOpenRequest(request));

  const filtersActive = filterStatus !== 'all' || filterFrom !== '' || filterTo !== '';
  // The server already filtered this list, so what came back is the answer.
  const visibleRequests = requests;

  // Search picks the status and the dates. The reload follows by itself.
  const applyFilters = () => {
    setFilterStatus(draftStatus);
    setFilterFrom(draftFrom);
    setFilterTo(draftTo);
  };

  const resetFilters = () => {
    setFilterStatus('all');
    setFilterFrom('');
    setFilterTo('');
    setDraftStatus('all');
    setDraftFrom('');
    setDraftTo('');
  };

  // Print or save the invoice as a PDF. The browser does the work, so the
  // vendor can use the same button on a phone and on a computer.
  const printInvoice = () => {
    if (!detail) {
      return;
    }
    const escape = (value) =>
      String(value ?? '').replace(/[&<>"]/g, (char) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char])
      );
    const rows = (detail.items || [])
      .map((item) => {
        const pack = [item.strength, item.dosageForm].filter(Boolean).join(' · ');
        return `<tr>
          <td><strong>${escape(item.drugName)}</strong>${
            pack ? `<br><span class="small">${escape(pack)}</span>` : ''
          }</td>
          <td>${escape(item.batchNumber || '—')}</td>
          <td>${escape(item.expiryDate ? formatDate(item.expiryDate) : '—')}</td>
          <td class="right">${escape(formatQuantity(item.requestedQuantity))}</td>
          <td class="right"><strong>${
            item.confirmedQuantity === null ? '—' : escape(formatQuantity(item.confirmedQuantity))
          }</strong></td>
          <td class="right">${item.unitPrice === null ? '—' : escape(formatCurrency(item.unitPrice))}</td>
          <td class="right">${item.lineValue === null ? '—' : escape(formatCurrency(item.lineValue))}</td>
        </tr>`;
      })
      .join('');
    const seller = vendor?.legalName || detail.vendorName || 'Vendor';
    const sellerLine = [vendor?.code || detail.vendorCode, 'Vendor portal']
      .filter(Boolean)
      .join(' · ');
    // The LG store receipt ties the printed invoice to the stock record.
    const receiptNote = (detail.receipts || [])
      .filter((entry) => entry.receiptNumber)
      .map(
        (entry) =>
          `${escape(entry.receiptNumber)}${
            entry.receivedAt ? ` on ${escape(formatDateTime(entry.receivedAt))}` : ''
          }`
      )
      .join(', ');
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Supply invoice ${escape(detail.reference)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #14301f; margin: 24px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  p { margin: 2px 0; }
  .muted { color: #5d7263; font-size: 12px; }
  .small { color: #5d7263; font-size: 11px; }
  .head { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid #14532d; padding-bottom: 12px; }
  .right { text-align: right; }
  .doc { font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #5d7263; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
  th { text-align: left; background: #f4f7f3; padding: 8px; border-bottom: 1px solid #dbe4dc; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; }
  th.right { text-align: right; }
  td { padding: 8px; border-bottom: 1px solid #e8eeea; vertical-align: top; }
  tfoot td { font-weight: 700; background: #f8faf8; border-top: 2px solid #14532d; }
  .foot { margin-top: 14px; font-size: 11px; color: #5d7263; }
  .bar { margin-bottom: 16px; }
  .bar button { padding: 10px 16px; font-size: 14px; font-weight: 600; color: #fff; background: #166534; border: 0; border-radius: 8px; cursor: pointer; }
  @page { size: A4 portrait; margin: 14mm; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
  <div class="bar no-print">
    <button type="button" onclick="window.print()">Print or save as PDF</button>
  </div>
  <div class="head">
    <div>
      <h1>${escape(seller)}</h1>
      <p class="muted">${escape(sellerLine)}</p>
      <p class="muted">Supply invoice for the local government</p>
      ${receiptNote ? `<p class="muted">Received into the LG store: ${receiptNote}</p>` : ''}
    </div>
    <div class="right">
      <p class="doc">Supply invoice</p>
      <p><strong>${escape(detail.reference)}</strong></p>
      <p class="muted">Sent ${escape(formatDateTime(detail.sentAt))}</p>
      <p class="muted">${escape(titleCase(detail.status))}</p>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Drug</th>
        <th>Batch</th>
        <th>Expiry</th>
        <th class="right">Asked</th>
        <th class="right">Sent</th>
        <th class="right">Price</th>
        <th class="right">Amount</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="4" class="right">Total</td>
        <td class="right">${escape(formatQuantity(detail.confirmedQuantity))}</td>
        <td></td>
        <td class="right">${escape(formatCurrency(detail.confirmedValue))}</td>
      </tr>
    </tfoot>
  </table>
  <p class="foot">Price and batch are what the vendor supplied. The local government pays for the units sent, not for the units asked.</p>
  <p class="foot">Printed ${escape(formatDateTime(new Date().toISOString()))}</p>
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`;
    // A blob link prints the same on a phone and on a computer. If the browser
    // blocks the new window, tell the vendor how to allow it.
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      URL.revokeObjectURL(url);
      setError('Allow pop-ups for this site to print or save the invoice.');
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const showInvoice =
    detail && !isOpenRequest(detail) && ['confirmed', 'partially_received', 'received'].includes(detail.status);
  const requestedTotal = (detail?.items || []).reduce(
    (total, item) => total + Number(lines[item.id]?.quantityConfirmed || 0),
    0
  );
  const valueTotal = (detail?.items || []).reduce((total, item) => {
    const option = (detail?.stockOptions || []).find(
      (entry) => entry.id === lines[item.id]?.stockId
    );
    return total + Number(lines[item.id]?.quantityConfirmed || 0) * Number(option?.unitPrice || 0);
  }, 0);

  return (
    <VendorShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Supply requests</h1>
          <p className="text-xs text-primary-500">
            Requests local governments have sent you. Press Dispatch, set what you can supply, then send it back to the logistician.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} loading={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      {notice ? <Alert tone="success" className="mt-4">{notice}</Alert> : null}

      {!detail ? (
        <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                Status
              </span>
              <select
                value={draftStatus}
                onChange={(event) => setDraftStatus(event.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
              >
                {REQUEST_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="From date"
              type="date"
              value={draftFrom}
              onChange={(event) => setDraftFrom(event.target.value)}
            />
            <Input
              label="To date"
              type="date"
              value={draftTo}
              onChange={(event) => setDraftTo(event.target.value)}
            />
            <div className="flex items-end gap-2">
              <Button size="sm" onClick={applyFilters}>
                <Search className="h-4 w-4" aria-hidden="true" />
                Search
              </Button>
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            </div>
          </div>
          {filtersActive ? (
            <p className="mt-2 text-[11px] text-primary-500">
              {visibleRequests.length} request(s) match your search.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="mt-4">
        {!detail && !filtersActive ? (
          <section className="rounded-2xl border border-sand-200 bg-white">
            <ul className="divide-y divide-sand-100">
              {openRequests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-primary-800">{request.reference}</p>
                    <p className="text-xs text-primary-500">
                      {request.itemCount} drug(s) · {formatDateTime(request.createdAt)}
                    </p>
                    <p className="mt-1 text-xs text-primary-500">
                      {formatQuantity(request.requestedQuantity)} units asked
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className={`text-[11px] font-semibold uppercase ${statusTone[request.status] || ''}`}>
                      {titleCase(request.status)}
                    </p>
                    <Button size="sm" onClick={() => openDetail(request.id)}>
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      Dispatch
                    </Button>
                  </div>
                </li>
              ))}
              {!loading && openRequests.length === 0 ? (
                <li className="px-4 py-8 text-center text-xs text-primary-400">
                  Nothing to answer. A request leaves this list once its stock reaches the store.
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}

        {!detail && !filtersActive && answeredRequests.length > 0 ? (
          <section className="mt-4 rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-100 px-4 py-3">
              <p className="text-sm font-bold text-primary-900">Sent already</p>
              <p className="text-[11px] text-primary-500">
                Requests you have answered. Open one to see its supply invoice.
              </p>
            </div>
            <ul className="divide-y divide-sand-100">
              {answeredRequests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-primary-800">{request.reference}</p>
                    <p className="text-xs text-primary-500">
                      {request.itemCount} drug(s) · sent {formatDateTime(request.sentAt)}
                    </p>
                    <p className="mt-1 text-xs text-primary-500">
                      {formatQuantity(request.confirmedQuantity)} units ·{' '}
                      {formatCurrency(request.confirmedValue)}
                    </p>
                    <RequestOutcome request={request} />
                  </div>
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-[11px] font-semibold uppercase ${
                        statusTone[request.status] || ''
                      }`}
                    >
                      {titleCase(request.status)}
                    </p>
                    <Button variant="outline" size="sm" onClick={() => openDetail(request.id)}>
                      View
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {!detail && filtersActive ? (
          <section className="rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-100 px-4 py-3">
              <p className="text-sm font-bold text-primary-900">Results</p>
              <p className="text-[11px] text-primary-500">
                Select a request to open it.
              </p>
            </div>
            <ul className="divide-y divide-sand-100">
              {visibleRequests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-primary-800">{request.reference}</p>
                    <p className="text-xs text-primary-500">
                      {request.itemCount} drug(s) · sent {formatDateTime(request.sentAt)}
                    </p>
                    <p className="mt-1 text-xs text-primary-500">
                      {isOpenRequest(request)
                        ? `${formatQuantity(request.requestedQuantity)} units asked`
                        : `${formatQuantity(request.confirmedQuantity)} units · ${formatCurrency(
                            request.confirmedValue
                          )}`}
                    </p>
                    <RequestOutcome request={request} />
                  </div>
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-[11px] font-semibold uppercase ${
                        statusTone[request.status] || ''
                      }`}
                    >
                      {titleCase(request.status)}
                    </p>
                    {isOpenRequest(request) ? (
                      <Button size="sm" onClick={() => openDetail(request.id)}>
                        <Truck className="h-4 w-4" aria-hidden="true" />
                        Dispatch
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => openDetail(request.id)}>
                        View
                      </Button>
                    )}
                  </div>
                </li>
              ))}
              {visibleRequests.length === 0 ? (
                <li className="px-4 py-8 text-center text-xs text-primary-400">
                  No request matches this search. Change the status or the dates, then press Search.
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}

        {detail ? (
          <section className="rounded-2xl border border-sand-200 bg-white p-4">
            <button
              type="button"
              onClick={() => {
                setDetail(null);
                setLines({});
                setDropped([]);
                setShowDecline(false);
              }}
              className="mb-3 text-xs font-semibold text-primary-600"
            >
              ← All requests
            </button>
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-primary-900">{detail.reference}</p>
                  <p className="text-xs text-primary-500">
                    Sent {formatDateTime(detail.sentAt)}
                    {detail.consolidationReference ? ` · from ${detail.consolidationReference}` : ''}
                  </p>
                </div>
                <p className={`text-[11px] font-semibold uppercase ${statusTone[detail.status] || ''}`}>
                  {titleCase(detail.status)}
                </p>
              </div>

              {detail.notes ? (
                <Alert tone="info" className="mt-3">
                  {detail.notes}
                </Alert>
              ) : null}

              {detail.purchaseOrder ? (
                <div className="mt-3 space-y-2 rounded-xl border border-sand-200 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary-500">
                        Purchase order
                      </p>
                      <p className="text-sm font-bold text-primary-900">
                        {detail.purchaseOrder.poNumber}
                      </p>
                      <p className="text-[11px] text-primary-500">
                        {detail.purchaseOrder.promisedDate
                          ? `You promised delivery on ${formatDate(detail.purchaseOrder.promisedDate)}`
                          : 'You have not yet said when you will deliver'}
                        {detail.purchaseOrder.acknowledgedAt
                          ? ` · acknowledged ${formatDateTime(detail.purchaseOrder.acknowledgedAt)}`
                          : ''}
                      </p>
                    </div>
                    <p className="text-[11px] font-semibold uppercase text-primary-600">
                      {titleCase(detail.purchaseOrder.status)}
                    </p>
                  </div>

                  {detail.purchaseOrder.pendingDeliveryDate ? (
                    <p className="text-[11px] text-amber-700">
                      New day asked: {formatDate(detail.purchaseOrder.pendingDeliveryDate.promisedDate)}.
                      It waits for the local government.
                    </p>
                  ) : null}

                  {canRespond &&
                  detail.purchaseOrder.status !== 'cancelled' &&
                  detail.purchaseOrder.status !== 'closed' ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        label={
                          detail.purchaseOrder.acknowledgedAt
                            ? 'New delivery day'
                            : 'Delivery day'
                        }
                        type="date"
                        value={orderDate}
                        onChange={(event) => setOrderDate(event.target.value)}
                      />
                      <Input
                        label={
                          detail.purchaseOrder.acknowledgedAt ? 'Why the day changes' : 'Note (optional)'
                        }
                        value={orderDateNote}
                        onChange={(event) => setOrderDateNote(event.target.value)}
                      />
                      <div className="sm:col-span-2">
                        {detail.purchaseOrder.acknowledgedAt ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={askNewDate}
                            loading={orderBusy === 'date'}
                            disabled={
                              !orderDate ||
                              orderDateNote.trim().length < 3 ||
                              Boolean(detail.purchaseOrder.pendingDeliveryDate)
                            }
                          >
                            Ask for a new day
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={acknowledgeOrder}
                            loading={orderBusy === 'acknowledge'}
                            disabled={!orderDate}
                          >
                            Acknowledge order
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {showInvoice ? (
                <div className="mt-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-500">
                      Supply invoice
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] text-primary-500">{detail.itemCount} drug(s)</p>
                      <Button variant="outline" size="sm" onClick={printInvoice}>
                        <Printer className="h-4 w-4" aria-hidden="true" />
                        Print / Save as PDF
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 overflow-x-auto rounded-xl border border-sand-200">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                        <tr>
                          <th className="px-2 py-2 font-semibold">Drug</th>
                          <th className="px-2 py-2 font-semibold">Batch</th>
                          <th className="px-2 py-2 font-semibold">Expiry</th>
                          <th className="px-2 py-2 text-right font-semibold">Asked</th>
                          <th className="px-2 py-2 text-right font-semibold">Sent</th>
                          <th className="px-2 py-2 text-right font-semibold">Price</th>
                          <th className="px-2 py-2 text-right font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        {detail.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-2 py-2">
                              <p className="font-semibold text-primary-800">{item.drugName}</p>
                              <p className="text-[10px] text-primary-400">
                                {[item.strength, item.dosageForm].filter(Boolean).join(' · ')}
                              </p>
                            </td>
                            <td className="px-2 py-2 text-primary-600">
                              {item.batchNumber || '—'}
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-primary-600">
                              {item.expiryDate ? formatDate(item.expiryDate) : '—'}
                            </td>
                            <td className="px-2 py-2 text-right text-primary-600">
                              {formatQuantity(item.requestedQuantity)}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-primary-900">
                              {item.confirmedQuantity === null
                                ? '—'
                                : formatQuantity(item.confirmedQuantity)}
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-right text-primary-600">
                              {item.unitPrice === null ? '—' : formatCurrency(item.unitPrice)}
                            </td>
                            <td className="whitespace-nowrap px-2 py-2 text-right font-semibold text-primary-900">
                              {item.lineValue === null ? '—' : formatCurrency(item.lineValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-sand-50">
                        <tr>
                          <td
                            colSpan={4}
                            className="px-2 py-2 text-right text-[10px] font-semibold uppercase tracking-wide text-primary-500"
                          >
                            Total
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-primary-900">
                            {formatQuantity(detail.confirmedQuantity)}
                          </td>
                          <td />
                          <td className="whitespace-nowrap px-2 py-2 text-right font-bold text-primary-900">
                            {formatCurrency(detail.confirmedValue)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] text-primary-500">
                    Price and batch are what you supplied. The local government pays for the units
                    sent, not for the units asked.
                  </p>
                </div>
              ) : null}

              <div className={showInvoice ? 'hidden' : 'mt-3 space-y-3'}>
                {detail.items.map((item) => (
                  <div key={item.id} className="rounded-xl border border-sand-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-primary-800">{item.drugName}</p>
                        <p className="text-xs text-primary-400">
                          {[item.strength, item.dosageForm, item.unitOfMeasure]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="whitespace-nowrap text-xs text-primary-500">
                          {formatQuantity(item.requestedQuantity)} asked
                        </p>
                        {editable && !dropped.includes(item.id) ? (
                          <button
                            type="button"
                            onClick={() => removeLine(item.id)}
                            aria-label={`Remove ${item.drugName}`}
                            className="rounded-lg p-1 text-maroon-600 transition hover:bg-maroon-50"
                          >
                            <MinusCircle className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {editable && dropped.includes(item.id) ? (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-primary-50 px-2 py-1.5">
                        <p className="text-xs text-primary-500">Not supplying this drug.</p>
                        <button
                          type="button"
                          onClick={() => restoreLine(item.id)}
                          className="flex items-center gap-1 text-xs font-semibold text-leaf-600"
                        >
                          <PlusCircle className="h-4 w-4" aria-hidden="true" />
                          Add back
                        </button>
                      </div>
                    ) : null}
                    {editable && !dropped.includes(item.id) ? (
                      <div className="mt-2 space-y-2">
                        {batchesFor(detail, item).length === 0 ? (
                          <p className="text-xs text-maroon-600">
                            You have no batch of {item.drugName} in your stock. Add it under My
                            stock first, and put {item.drugName} in the generic name of that drug
                            so this page can find it.
                          </p>
                        ) : (
                          <>
                            <label className="block text-sm">
                              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                                Batch you are supplying
                              </span>
                              <select
                                className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                                value={lines[item.id]?.stockId ?? ''}
                                onChange={(event) => selectBatch(item, event.target.value)}
                              >
                                <option value="">Not supplying this drug</option>
                                {batchesFor(detail, item).map((option) => (
                                  <option key={option.id} value={option.id}>
                                    {optionTitle(option) ? `${optionTitle(option)} · ` : ''}
                                    {option.batchNumber} · exp {option.expiryDate} ·{' '}
                                    {formatQuantity(option.quantityAvailable)} left ·{' '}
                                    {formatCurrency(option.unitPrice)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <Input
                                label="You can supply"
                                type="number"
                                min="0"
                                max={String(
                                  batchLimit(
                                    batchesFor(detail, item).find(
                                      (entry) => entry.id === lines[item.id]?.stockId
                                    )
                                  )
                                )}
                                step="any"
                                disabled={!lines[item.id]?.stockId}
                                value={lines[item.id]?.quantityConfirmed ?? ''}
                                onChange={(event) =>
                                  updateLine(item.id, 'quantityConfirmed', event.target.value)
                                }
                              />
                              <p className="self-end pb-2 text-xs text-primary-600">
                                {linePrice(item) === null
                                  ? 'Pick a batch'
                                  : `${formatCurrency(linePrice(item))} each`}
                              </p>
                            </div>
                            {lineProblem(item) ? (
                              <p className="text-xs text-maroon-600">
                                {item.drugName}: {lineProblem(item)}
                              </p>
                            ) : (
                              <p className="text-xs text-primary-400">
                                You can send more or less than asked. The limit is what the batch
                                holds.
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-primary-600">
                        {item.confirmedQuantity === null
                          ? 'Not answered yet'
                          : `${formatQuantity(item.confirmedQuantity)} at ${
                              item.unitPrice === null ? '—' : formatCurrency(item.unitPrice)
                            }`}
                        {item.batchNumber ? ` · batch ${item.batchNumber} · exp ${item.expiryDate}` : ''}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {editable ? (
                <>
                  <div className="mt-3">
                    <Input
                      label="Note to the local government"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Optional, for example a delivery date"
                    />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-primary-700">
                    To dispatch: {formatQuantity(requestedTotal)} units · {formatCurrency(valueTotal)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={dispatch} loading={busy}>
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      Dispatch to logistician
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setShowDecline((open) => !open)}>
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Decline
                    </Button>
                  </div>
                </>
              ) : null}

              {showDecline && editable ? (
                <div className="mt-3 rounded-xl border border-sand-200 p-3">
                  <Input
                    label="Reason for declining"
                    value={declineReason}
                    onChange={(event) => setDeclineReason(event.target.value)}
                  />
                  <div className="mt-2 flex justify-end">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={declineReason.trim().length < 3}
                      onClick={decline}
                      loading={busy}
                    >
                      Confirm decline
                    </Button>
                  </div>
                </div>
              ) : null}

              {['confirmed', 'received', 'partially_received'].includes(detail.status) ? (
                <p className="mt-3 text-xs text-primary-600">
                  {detail.receivedQuantity > 0 ? (
                    <>
                      Received into the LG store: {formatQuantity(detail.receivedQuantity)} of{' '}
                      {formatQuantity(detail.confirmedQuantity)} units
                      {detail.receivedAt ? ` on ${formatDateTime(detail.receivedAt)}` : ''}.
                      {detail.receiptNumber ? ` Store receipt ${detail.receiptNumber}.` : ''}
                    </>
                  ) : (
                    <>
                      Dispatched {formatQuantity(detail.confirmedQuantity)} units. Waiting for the
                      logistician to receive them into the LG store.
                    </>
                  )}
                </p>
              ) : null}

              {detail.declinedReason ? (
                <p className="mt-3 text-xs text-maroon-600">Declined: {detail.declinedReason}</p>
              ) : null}
              {detail.cancelReason ? (
                <p className="mt-3 text-xs text-maroon-600">
                  Withdrawn by the local government: {detail.cancelReason}
                </p>
              ) : null}
            </>
          </section>
        ) : null}
      </div>
    </VendorShell>
  );
}
