import { useCallback, useEffect, useState } from 'react';
import { Check, Download, PackagePlus, RefreshCw, Send, Trash2, Truck } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDateTime, formatQuantity, titleCase } from '../../utils/format.js';
import * as vendorRequestsService from '../../services/vendorRequests.service.js';
import * as vendorsService from '../../services/vendors.service.js';

const statusTone = {
  draft: 'text-primary-500',
  pending_approval: 'text-amber-600',
  sent: 'text-leaf-600',
  accepted: 'text-amber-600',
  confirmed: 'text-primary-700',
  partially_received: 'text-leaf-600',
  received: 'text-leaf-700',
  closed_short: 'text-maroon-600',
  declined: 'text-maroon-600',
  cancelled: 'text-primary-400'
};

const receivedStatuses = ['confirmed', 'partially_received', 'received'];

export default function VendorRequestsPage() {
  const { hasPermission, user } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_REQUESTS_MANAGE);
  const canReceive = hasPermission(PERMISSIONS.WAREHOUSE_RECEIVE);
  const canApprove = hasPermission(PERMISSIONS.VENDOR_REQUESTS_APPROVE);

  const [requests, setRequests] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [detail, setDetail] = useState(null);
  const [mode, setMode] = useState('list');
  const [consolidationId, setConsolidationId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [requestMode, setRequestMode] = useState('full');
  const [notes, setNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [approvalLimit, setApprovalLimit] = useState(null);
  const [limitDraft, setLimitDraft] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [quality, setQuality] = useState({});
  const [showCloseShort, setShowCloseShort] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [downloading, setDownloading] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listRequests();
      setRequests(result?.items || []);
      try {
        const setting = await vendorRequestsService.getApprovalSetting();
        setApprovalLimit(setting?.limit ?? null);
        setLimitDraft(setting?.limit === null ? '' : String(setting.limit));
      } catch (settingError) {
        setApprovalLimit(null);
      }
    } catch (loadError) {
      setError(loadError.message || 'Vendor requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = async () => {
    setMode('new');
    setDetail(null);
    setConsolidationId('');
    setVendorId('');
    setRequestMode('full');
    setNotes('');
    setError('');
    setNotice('');
    try {
      const [candidateRows, vendorRows] = await Promise.all([
        vendorRequestsService.listCandidates(),
        vendorsService.listVendors({ status: 'registered', pageSize: 100 })
      ]);
      setCandidates(candidateRows || []);
      setVendors(vendorRows?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Consolidations and vendors could not be loaded.');
    }
  };

  const createRequest = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await vendorRequestsService.createRequest({
        consolidationId,
        vendorId,
        mode: requestMode,
        notes: notes.trim() || null
      });
      setNotice(`${created.reference} saved as a draft for ${created.vendorName}.`);
      setMode('list');
      setDetail(created);
      await load();
    } catch (createError) {
      setError(createError.message || 'The request could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const sendNewRequest = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await vendorRequestsService.sendFromConsolidation({
        consolidationId,
        vendorId,
        mode: requestMode,
        notes: notes.trim() || null
      });
      setNotice(`${created.reference} sent to ${created.vendorName}. It is on the vendor portal now.`);
      setMode('list');
      setDetail(created);
      setConsolidationId('');
      setVendorId('');
      await load();
    } catch (sendError) {
      setError(sendError.message || 'The request could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  const openDetail = async (requestId) => {
    setMode('list');
    setShowCancel(false);
    setCancelReason('');
    setError('');
    try {
      const result = await vendorRequestsService.getRequest(requestId);
      setDetail(result);
    } catch (loadError) {
      setError(loadError.message || 'The request could not be opened.');
    }
  };

  const receiveStock = async () => {
    setBusy(true);
    setError('');
    try {
      const items = outstandingLines.map((item) => {
        const entry = quality[item.id] || {};
        const rejected = Number(entry.rejected || 0);
        const damaged = Number(entry.damaged || 0);
        return {
          itemId: item.id,
          acceptedQuantity: Math.max(0, Number(item.remainingQuantity) - rejected - damaged),
          rejectedQuantity: rejected,
          damagedQuantity: damaged,
          note: entry.note || null
        };
      });
      const result = await vendorRequestsService.receiveRequest(detail.id, { items });
      setDetail(result);
      setQuality({});
      setNotice(
        result.fullyReceived
          ? `${result.receiptNumber} posted. Everything the vendor confirmed is in the LG store now.`
          : `${result.receiptNumber} posted. The rest of this request is still outstanding.`
      );
      await load();
    } catch (receiveError) {
      setError(receiveError.message || 'The receipt could not be posted.');
    } finally {
      setBusy(false);
    }
  };

  const removeLine = async (itemId) => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorRequestsService.removeRequestItem(detail.id, itemId);
      setDetail(result);
      setNotice('Line removed from the draft.');
      await load();
    } catch (removeError) {
      setError(removeError.message || 'That line could not be removed.');
    } finally {
      setBusy(false);
    }
  };

  const act = async (action) => {
    setBusy(true);
    setError('');
    try {
      const result =
        action === 'send'
          ? await vendorRequestsService.sendRequest(detail.id)
          : await vendorRequestsService.cancelRequest(detail.id, cancelReason.trim());
      setDetail(result);
      setNotice(
        action === 'send'
          ? `${result.reference} sent to ${result.vendorName}.`
          : `${result.reference} cancelled.`
      );
      setShowCancel(false);
      setCancelReason('');
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The request could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  const approveNow = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorRequestsService.approveRequest(detail.id);
      setDetail(result);
      setNotice(`${result.reference} approved and sent to ${result.vendorName}.`);
      await load();
    } catch (approveError) {
      setError(approveError.message || 'The request could not be approved.');
    } finally {
      setBusy(false);
    }
  };

  const rejectNow = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorRequestsService.rejectRequest(detail.id, rejectReason.trim());
      setDetail(result);
      setNotice(`${result.reference} went back to draft. The builder can change it.`);
      setShowReject(false);
      setRejectReason('');
      await load();
    } catch (rejectError) {
      setError(rejectError.message || 'The request could not be rejected.');
    } finally {
      setBusy(false);
    }
  };

  const saveLimit = async () => {
    setSavingLimit(true);
    setError('');
    try {
      const setting = await vendorRequestsService.updateApprovalSetting(Number(limitDraft));
      setApprovalLimit(setting?.limit ?? null);
      setNotice(
        `Approval limit saved. A request of ${formatCurrency(setting.limit)} or more now needs a second person.`
      );
    } catch (limitError) {
      setError(limitError.message || 'The limit could not be saved.');
    } finally {
      setSavingLimit(false);
    }
  };

  const outstandingLines = (detail?.items || []).filter(
    (item) => Number(item.remainingQuantity) > 0
  );
  const missingBatchLines = outstandingLines.filter(
    (item) => !item.batchNumber || !item.expiryDate
  );
  const acceptedOf = (item) => {
    const entry = quality[item.id] || {};
    return Math.max(
      0,
      Number(item.remainingQuantity) - Number(entry.rejected || 0) - Number(entry.damaged || 0)
    );
  };
  const setQualityValue = (itemId, key, value) =>
    setQuality((current) => ({
      ...current,
      [itemId]: { ...(current[itemId] || {}), [key]: value }
    }));
  const closeShortNow = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorRequestsService.closeShortRequest(detail.id, closeReason.trim());
      setDetail(result);
      setShowCloseShort(false);
      setCloseReason('');
      setNotice(
        `${result.reference} closed short. ${formatQuantity(
          result.closedShortQuantity
        )} unit(s) stayed unsupplied.`
      );
      await load();
    } catch (closeError) {
      setError(closeError.message || 'The request could not be closed short.');
    } finally {
      setBusy(false);
    }
  };
  const downloadReport = async (format) => {
    setDownloading(format);
    setError('');
    try {
      const blob = await vendorRequestsService.downloadRequestsReport({}, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vendor-procurement-report.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('Download started. Check your Downloads folder.');
    } catch (downloadError) {
      setError(downloadError.message || 'The report could not be downloaded.');
    } finally {
      setDownloading('');
    }
  };

  return (
    <LgShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Vendor requests</h1>
          <p className="text-xs text-primary-500">
            Send collated demand to a registered vendor and track what they confirm
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadReport('csv')}
            loading={downloading === 'csv'}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadReport('excel')}
            loading={downloading === 'excel'}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Excel
          </Button>
          {canManage ? (
            <Button size="sm" onClick={openNew}>
              <Send className="h-4 w-4" aria-hidden="true" />
              New request
            </Button>
          ) : null}
        </div>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      {notice ? <Alert tone="success" className="mt-4">{notice}</Alert> : null}
      {requests.filter((request) => request.status === 'draft').length > 0 ? (
        <Alert tone="info" className="mt-4">
          {requests.filter((request) => request.status === 'draft').length} draft request(s) are not
          sent yet, so the vendor cannot see them. Open one in the list and press Send to vendor.
        </Alert>
      ) : null}
      {requests.filter((request) => request.status === 'pending_approval').length > 0 ? (
        <Alert tone="info" className="mt-4">
          {requests.filter((request) => request.status === 'pending_approval').length} request(s)
          wait for approval. A second person must approve one before the vendor sees it.
        </Alert>
      ) : null}
      {canApprove ? (
        <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
          <p className="text-sm font-bold text-primary-900">Approval limit</p>
          <p className="text-xs text-primary-500">
            A vendor request of this value or more waits for a second person. Set it to 0 to
            approve every request.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="w-48">
              <Input
                label="Limit"
                type="number"
                min="0"
                step="any"
                value={limitDraft}
                onChange={(event) => setLimitDraft(event.target.value)}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={saveLimit}
              loading={savingLimit}
              disabled={limitDraft === '' || Number(limitDraft) < 0}
            >
              Save limit
            </Button>
            {approvalLimit !== null ? (
              <p className="pb-2 text-xs text-primary-500">
                Now {formatCurrency(approvalLimit)}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
      {canManage && detail?.status === 'draft' ? (
        <div className="mt-2 flex justify-end">
          <Button size="sm" onClick={() => act('send')} loading={busy}>
            <Truck className="h-4 w-4" aria-hidden="true" />
            Send {detail.reference} to {detail.vendorName}
          </Button>
        </div>
      ) : null}

      {mode === 'new' ? (
        <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
          <h2 className="text-sm font-bold text-primary-900">New vendor request</h2>
          <p className="text-xs text-primary-500">
            Start from a finalized consolidation, pick the vendor, then send it.
          </p>

          <div className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                Consolidation
              </span>
              <select
                className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                value={consolidationId}
                onChange={(event) => setConsolidationId(event.target.value)}
              >
                <option value="">Select a consolidation</option>
                {candidates.map((candidate) => (
                  <option key={candidate.consolidationId} value={candidate.consolidationId}>
                    {candidate.reference} ·{' '}
                    {formatQuantity(candidate.outstandingQuantity ?? candidate.totalQuantity)} left to
                    order of {formatQuantity(candidate.totalQuantity)}
                  </option>
                ))}
              </select>
            </label>

            {candidates.length === 0 ? (
              <p className="text-xs text-primary-400">
                Every finalized consolidation is fully on a vendor request. Finalize another one first.
              </p>
            ) : null}

            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                Vendor
              </span>
              <select
                className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                value={vendorId}
                onChange={(event) => setVendorId(event.target.value)}
              >
                <option value="">Select a registered vendor</option>
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.legalName} · {vendor.stockCount} stock line(s)
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap gap-4 text-sm text-primary-700">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="request-mode"
                  checked={requestMode === 'gap'}
                  onChange={() => setRequestMode('gap')}
                />
                Only the gap
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="request-mode"
                  checked={requestMode === 'full'}
                  onChange={() => setRequestMode('full')}
                />
                Full requested quantity
              </label>
            </div>

            <Input
              label="Note for the vendor"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional, for example a delivery window"
            />

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setMode('list')}>
                Close
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={createRequest}
                disabled={!consolidationId || !vendorId}
                loading={busy}
              >
                Save draft
              </Button>
              <Button
                size="sm"
                onClick={sendNewRequest}
                disabled={!consolidationId || !vendorId}
                loading={busy}
              >
                <Truck className="h-4 w-4" aria-hidden="true" />
                Send to vendor
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-sand-200 bg-white">
          <ul className="divide-y divide-sand-100">
            {requests.map((request) => (
              <li key={request.id}>
                <button
                  type="button"
                  onClick={() => openDetail(request.id)}
                  className={`w-full px-4 py-3 text-left transition hover:bg-primary-50 ${
                    detail?.id === request.id ? 'bg-primary-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-primary-800">{request.reference}</p>
                      <p className="text-xs text-primary-500">
                        {request.vendorName} · {request.itemCount} drug(s) ·{' '}
                        {formatDateTime(request.createdAt)}
                      </p>
                    </div>
                    <p className={`text-[11px] font-semibold uppercase ${statusTone[request.status] || ''}`}>
                      {titleCase(request.status)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-primary-500">
                    {formatQuantity(request.requestedQuantity)} units asked
                    {receivedStatuses.includes(request.status)
                      ? ` · ${formatQuantity(request.confirmedQuantity)} confirmed`
                      : ''}
                    {request.receivedQuantity > 0
                      ? ` · ${formatQuantity(request.receivedQuantity)} received`
                      : ''}
                  </p>
                </button>
              </li>
            ))}
            {!loading && requests.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-primary-400">
                No vendor requests yet. Send one from a finalized consolidation.
              </li>
            ) : null}
          </ul>
        </section>

        <section className="rounded-2xl border border-sand-200 bg-white p-4">
          {!detail ? (
            <p className="py-10 text-center text-xs text-primary-400">
              Pick a request to see the lines and the vendor answer.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-primary-900">{detail.reference}</p>
                  <p className="text-xs text-primary-500">
                    {detail.vendorName} · {detail.vendorCode}
                  </p>
                  {detail.consolidationReference ? (
                    <p className="text-xs text-primary-500">From {detail.consolidationReference}</p>
                  ) : null}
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

              {!receivedStatuses.includes(detail.status) && detail.requestedValue > 0 ? (
                <p className="mt-3 text-xs text-primary-600">
                  Expected value at the vendor's prices:{' '}
                  <strong className="font-semibold text-primary-800">
                    {formatCurrency(detail.requestedValue)}
                  </strong>
                </p>
              ) : null}

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-primary-50 p-2">
                  <p className="text-[11px] uppercase text-primary-400">Asked</p>
                  <p className="text-sm font-bold text-primary-800">
                    {formatQuantity(detail.requestedQuantity)}
                  </p>
                </div>
                <div className="rounded-xl bg-primary-50 p-2">
                  <p className="text-[11px] uppercase text-primary-400">Confirmed</p>
                  <p className="text-sm font-bold text-primary-800">
                    {formatQuantity(detail.confirmedQuantity)}
                  </p>
                </div>
                <div className="rounded-xl bg-leaf-50 p-2">
                  <p className="text-[11px] uppercase text-leaf-600">Value</p>
                  <p className="text-sm font-bold text-primary-800">
                    {formatCurrency(detail.confirmedValue)}
                  </p>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-primary-400">
                      <th className="py-1 pr-3">Drug</th>
                      <th className="py-1 pr-3 text-right">Asked</th>
                      <th className="py-1 pr-3 text-right">Confirmed</th>
                      {receivedStatuses.includes(detail.status) ? (
                        <th className="py-1 pr-3 text-right">Received</th>
                      ) : null}
                      <th className="py-1 pr-3 text-right">Price</th>
                      <th className="py-1 pr-3 text-right">Value</th>
                      {detail.status === 'draft' && canManage ? <th className="py-1">&nbsp;</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-primary-800">{item.drugName}</p>
                          <p className="text-xs text-primary-400">
                            {[item.strength, item.dosageForm, item.unitOfMeasure]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          {item.batchNumber ? (
                            <p className="text-xs text-primary-400">
                              Batch {item.batchNumber} · exp {item.expiryDate}
                            </p>
                          ) : null}
                        </td>
                        <td className="py-2 pr-3 text-right text-primary-700">
                          {formatQuantity(item.requestedQuantity)}
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold text-primary-800">
                          {item.confirmedQuantity === null ? '—' : formatQuantity(item.confirmedQuantity)}
                        </td>
                        {receivedStatuses.includes(detail.status) ? (
                          <td className="py-2 pr-3 text-right text-primary-700">
                            {formatQuantity(item.receivedQuantity)}
                          </td>
                        ) : null}
                        <td className="py-2 pr-3 text-right text-primary-700">
                          {item.unitPrice === null ? '—' : formatCurrency(item.unitPrice)}
                        </td>
                        <td className="py-2 pr-3 text-right text-primary-700">
                          {item.lineValue === null
                            ? item.requestedValue === null
                              ? '—'
                              : formatCurrency(item.requestedValue)
                            : formatCurrency(item.lineValue)}
                        </td>
                        {detail.status === 'draft' && canManage ? (
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeLine(item.id)}
                              disabled={busy}
                              aria-label={`Remove ${item.drugName}`}
                              className="rounded-lg p-1.5 text-maroon-600 transition hover:bg-maroon-50 disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {detail.receivedQuantity > 0 ? (
                <p className="mt-3 text-xs text-primary-600">
                  {formatQuantity(detail.receivedQuantity)} units received into the LG store at{' '}
                  {formatCurrency(detail.receivedValue)}
                  {detail.receivedAt ? ` · ${formatDateTime(detail.receivedAt)}` : ''}
                  {detail.receivedByName ? ` · ${detail.receivedByName}` : ''}
                </p>
              ) : null}
              {(detail.items || []).some(
                (item) => item.rejectedQuantity > 0 || item.damagedQuantity > 0
              ) ? (
                <p className="mt-1 text-xs text-maroon-600">
                  Kept out of stock:{' '}
                  {formatQuantity(
                    (detail.items || []).reduce(
                      (total, item) => total + Number(item.rejectedQuantity || 0),
                      0
                    )
                  )}{' '}
                  rejected,{' '}
                  {formatQuantity(
                    (detail.items || []).reduce(
                      (total, item) => total + Number(item.damagedQuantity || 0),
                      0
                    )
                  )}{' '}
                  damaged.
                </p>
              ) : null}

              {canReceive && ['confirmed', 'partially_received'].includes(detail.status) ? (
                <div className="mt-4 rounded-xl border border-sand-200 p-3">
                  <p className="text-sm font-semibold text-primary-800">
                    Receive the vendor's delivery
                  </p>
                  <p className="text-xs text-primary-500">
                    The vendor confirmed the batch, expiry, quantity and price, so the receipt is
                    posted exactly as confirmed — nothing to type. Store cost and every
                    centre's selling price follow automatically.
                  </p>

                  <ul className="mt-3 space-y-2">
                    {outstandingLines.map((item) => (
                      <li key={item.id} className="rounded-xl border border-sand-200 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-primary-800">
                              {item.drugName}
                            </p>
                            <p className="text-xs text-primary-400">
                              {item.batchNumber ? `Batch ${item.batchNumber}` : 'No batch from the vendor'}
                              {' · '}
                              {item.expiryDate ? `expires ${item.expiryDate}` : 'no expiry from the vendor'}
                            </p>
                          </div>
                          <p className="whitespace-nowrap text-xs text-primary-600">
                            {formatQuantity(item.remainingQuantity)} at {formatCurrency(item.unitPrice)}
                          </p>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          <label className="text-[11px] font-semibold uppercase tracking-wide text-primary-400">
                            Accepted
                            <input
                              readOnly
                              value={formatQuantity(acceptedOf(item))}
                              className="mt-1 w-full rounded-lg border border-sand-200 bg-primary-50 px-2 py-1 text-sm text-primary-700"
                            />
                          </label>
                          <label className="text-[11px] font-semibold uppercase tracking-wide text-primary-400">
                            Rejected
                            <input
                              type="number"
                              min="0"
                              max={Number(item.remainingQuantity)}
                              value={quality[item.id]?.rejected ?? ''}
                              onChange={(event) =>
                                setQualityValue(item.id, 'rejected', event.target.value)
                              }
                              className="mt-1 w-full rounded-lg border border-sand-200 px-2 py-1 text-sm text-primary-800"
                            />
                          </label>
                          <label className="text-[11px] font-semibold uppercase tracking-wide text-primary-400">
                            Damaged
                            <input
                              type="number"
                              min="0"
                              max={Number(item.remainingQuantity)}
                              value={quality[item.id]?.damaged ?? ''}
                              onChange={(event) =>
                                setQualityValue(item.id, 'damaged', event.target.value)
                              }
                              className="mt-1 w-full rounded-lg border border-sand-200 px-2 py-1 text-sm text-primary-800"
                            />
                          </label>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {missingBatchLines.length > 0 ? (
                    <Alert tone="error" className="mt-3">
                      The vendor has not confirmed a batch for{' '}
                      {missingBatchLines.map((item) => item.drugName).join(', ')}. Ask the vendor to
                      confirm again before you receive.
                    </Alert>
                  ) : null}

                  <div className="mt-3 flex justify-end">
                    <Button
                      size="sm"
                      onClick={receiveStock}
                      loading={busy}
                      disabled={missingBatchLines.length > 0}
                    >
                      <PackagePlus className="h-4 w-4" aria-hidden="true" />
                      Receive all into the LG store
                    </Button>
                  </div>
                </div>
              ) : null}

              {canManage && detail.status === 'partially_received' ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-semibold text-primary-800">Balance not supplied</p>
                  <p className="text-xs text-primary-600">
                    {formatQuantity(detail.outstandingQuantity)} unit(s),{' '}
                    {formatCurrency(detail.outstandingValue)} are still open. Close the request
                    short when the vendor will not send the balance.
                  </p>
                  {showCloseShort ? (
                    <div className="mt-3">
                      <Input
                        label="Why did the balance not come?"
                        value={closeReason}
                        onChange={(event) => setCloseReason(event.target.value)}
                      />
                      <div className="mt-2 flex justify-end">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={closeReason.trim().length < 3}
                          onClick={closeShortNow}
                          loading={busy}
                        >
                          Close short
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 flex justify-end">
                      <Button variant="outline" size="sm" onClick={() => setShowCloseShort(true)}>
                        Close the balance short
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              {detail.closedShortQuantity > 0 ? (
                <p className="mt-3 text-xs text-maroon-600">
                  Closed short: {formatQuantity(detail.closedShortQuantity)} unit(s),{' '}
                  {formatCurrency(detail.closedShortValue)} did not arrive
                  {detail.closedShortReason ? ` — ${detail.closedShortReason}` : ''}
                  {detail.closedShortByName ? ` · ${detail.closedShortByName}` : ''}
                </p>
              ) : null}

              {detail.vendorNote ? (
                <p className="mt-3 text-xs text-primary-600">Vendor note: {detail.vendorNote}</p>
              ) : null}
              {detail.declinedReason ? (
                <p className="mt-3 text-xs text-maroon-600">Declined: {detail.declinedReason}</p>
              ) : null}
              {detail.cancelReason ? (
                <p className="mt-3 text-xs text-maroon-600">Cancelled: {detail.cancelReason}</p>
              ) : null}
              {detail.approvalStatus === 'rejected' ? (
                <p className="mt-3 text-xs text-maroon-600">
                  Approval rejected
                  {detail.approvalDecidedByName ? ` by ${detail.approvalDecidedByName}` : ''}
                  {detail.approvalNote ? `: ${detail.approvalNote}` : ''}
                </p>
              ) : null}
              {detail.approvalStatus === 'approved' ? (
                <p className="mt-3 text-xs text-leaf-600">
                  Approved
                  {detail.approvalDecidedByName ? ` by ${detail.approvalDecidedByName}` : ''}
                  {detail.approvalDecidedAt
                    ? ` on ${formatDateTime(detail.approvalDecidedAt)}`
                    : ''}
                </p>
              ) : null}

              {detail.status === 'pending_approval' ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-semibold text-primary-800">
                    Waiting for approval
                  </p>
                  <p className="text-xs text-primary-600">
                    The value is {formatCurrency(detail.requestedValue)}. The vendor cannot see this
                    request until a second person approves it.
                  </p>
                  {detail.createdByName ? (
                    <p className="mt-1 text-xs text-primary-500">
                      Built by {detail.createdByName}. The same person cannot approve it.
                    </p>
                  ) : null}
                  {canApprove ? (
                    user && detail.createdById && detail.createdById === user.id ? (
                      <p className="mt-2 text-xs text-amber-700">
                        You built this request, so ask another approver to open it.
                      </p>
                    ) : (
                      <>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button size="sm" onClick={approveNow} loading={busy}>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Approve and send to vendor
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setShowReject((open) => !open)}
                          >
                            Send back
                          </Button>
                        </div>
                        {showReject ? (
                          <div className="mt-3">
                            <Input
                              label="Why is it sent back?"
                              value={rejectReason}
                              onChange={(event) => setRejectReason(event.target.value)}
                            />
                            <div className="mt-2 flex justify-end">
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={rejectReason.trim().length < 3}
                                onClick={rejectNow}
                                loading={busy}
                              >
                                Confirm send back
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </>
                    )
                  ) : (
                    <p className="mt-2 text-xs text-primary-500">
                      Ask a manager with the approval permission to open it.
                    </p>
                  )}
                </div>
              ) : null}

              {canManage && ['draft', 'sent', 'accepted'].includes(detail.status) ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {detail.status === 'draft' ? (
                    <Button size="sm" onClick={() => act('send')} loading={busy}>
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      Send to vendor
                    </Button>
                  ) : null}
                  <Button variant="danger" size="sm" onClick={() => setShowCancel((open) => !open)}>
                    Cancel request
                  </Button>
                </div>
              ) : null}

              {showCancel ? (
                <div className="mt-3 rounded-xl border border-sand-200 p-3">
                  <Input
                    label="Reason for cancelling"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                  />
                  <div className="mt-2 flex justify-end">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={cancelReason.trim().length < 3}
                      onClick={() => act('cancel')}
                      loading={busy}
                    >
                      Confirm cancellation
                    </Button>
                  </div>
                </div>
              ) : null}

              {detail.events && detail.events.length > 0 ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-400">
                    History
                  </p>
                  <ul className="mt-1 space-y-1 text-xs text-primary-600">
                    {detail.events.map((event) => (
                      <li key={`${event.action}-${event.createdAt}`}>
                        {titleCase(event.action.replace('request.', ''))} ·{' '}
                        {event.actorName || 'System'} · {formatDateTime(event.createdAt)}
                        {event.notes ? ` — ${event.notes}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </LgShell>
  );
}
