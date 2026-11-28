import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Send, Trash2, Truck } from 'lucide-react';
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
  sent: 'text-leaf-600',
  accepted: 'text-amber-600',
  confirmed: 'text-primary-700',
  declined: 'text-maroon-600',
  cancelled: 'text-primary-400'
};

export default function VendorRequestsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_REQUESTS_MANAGE);

  const [requests, setRequests] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [detail, setDetail] = useState(null);
  const [mode, setMode] = useState('list');
  const [consolidationId, setConsolidationId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [requestMode, setRequestMode] = useState('gap');
  const [notes, setNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listRequests();
      setRequests(result?.items || []);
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
    setRequestMode('gap');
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
                    {candidate.reference} · {formatQuantity(candidate.gapQuantity)} short of{' '}
                    {formatQuantity(candidate.totalQuantity)}
                  </option>
                ))}
              </select>
            </label>

            {candidates.length === 0 ? (
              <p className="text-xs text-primary-400">
                Every finalized consolidation already has a vendor request. Finalize another one first.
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
                size="sm"
                onClick={createRequest}
                disabled={!consolidationId || !vendorId}
                loading={busy}
              >
                Save draft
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
                    {request.status === 'confirmed'
                      ? ` · ${formatQuantity(request.confirmedQuantity)} confirmed`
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

              {detail.status !== 'confirmed' && detail.requestedValue > 0 ? (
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
                        </td>
                        <td className="py-2 pr-3 text-right text-primary-700">
                          {formatQuantity(item.requestedQuantity)}
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold text-primary-800">
                          {item.confirmedQuantity === null ? '—' : formatQuantity(item.confirmedQuantity)}
                        </td>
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

              {detail.vendorNote ? (
                <p className="mt-3 text-xs text-primary-600">Vendor note: {detail.vendorNote}</p>
              ) : null}
              {detail.declinedReason ? (
                <p className="mt-3 text-xs text-maroon-600">Declined: {detail.declinedReason}</p>
              ) : null}
              {detail.cancelReason ? (
                <p className="mt-3 text-xs text-maroon-600">Cancelled: {detail.cancelReason}</p>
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
