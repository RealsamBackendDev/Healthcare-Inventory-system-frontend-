import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDateTime, formatQuantity, titleCase } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const statusTone = {
  draft: 'text-primary-400',
  sent: 'text-leaf-600',
  accepted: 'text-amber-600',
  confirmed: 'text-primary-700',
  declined: 'text-maroon-600',
  cancelled: 'text-primary-400'
};

export default function VendorRequestsPage() {
  const { hasPermission } = useAuth();
  const canRespond = hasPermission(PERMISSIONS.VENDOR_PORTAL_REQUESTS_RESPOND);

  const [requests, setRequests] = useState([]);
  const [detail, setDetail] = useState(null);
  const [lines, setLines] = useState({});
  const [note, setNote] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [showDecline, setShowDecline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listRequests();
      setRequests(result?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Your requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const prepareLines = (request) => {
    const next = {};
    (request.items || []).forEach((item) => {
      next[item.id] = {
        quantityConfirmed:
          item.confirmedQuantity === null || item.confirmedQuantity === undefined
            ? String(item.requestedQuantity)
            : String(item.confirmedQuantity),
        unitPrice: item.unitPrice === null || item.unitPrice === undefined ? '' : String(item.unitPrice)
      };
    });
    setLines(next);
    setNote(request.vendorNote || '');
    setDeclineReason('');
    setShowDecline(false);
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

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await vendorPortalService.acceptRequest(detail.id);
      setDetail(result);
      prepareLines(result);
      setNotice(`${result.reference} accepted. Set the quantities and prices, then confirm.`);
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The request could not be accepted.');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    const items = (detail.items || []).map((item) => ({
      itemId: item.id,
      quantityConfirmed: Number(lines[item.id]?.quantityConfirmed || 0),
      unitPrice: Number(lines[item.id]?.unitPrice || 0)
    }));

    if (!items.some((item) => item.quantityConfirmed > 0)) {
      setError('Enter a quantity for at least one drug.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await vendorPortalService.respondRequest(detail.id, {
        note: note.trim() || null,
        items
      });
      setDetail(result);
      prepareLines(result);
      setNotice(
        `${result.reference} confirmed at ${formatQuantity(result.confirmedQuantity)} units, ${formatCurrency(
          result.confirmedValue
        )}.`
      );
      await load();
    } catch (actionError) {
      setError(actionError.message || 'The request could not be confirmed.');
    } finally {
      setBusy(false);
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

  const editable = canRespond && detail && ['sent', 'accepted'].includes(detail.status);
  const requestedTotal = (detail?.items || []).reduce(
    (total, item) => total + Number(lines[item.id]?.quantityConfirmed || 0),
    0
  );
  const valueTotal = (detail?.items || []).reduce(
    (total, item) =>
      total +
      Number(lines[item.id]?.quantityConfirmed || 0) * Number(lines[item.id]?.unitPrice || 0),
    0
  );

  return (
    <VendorShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Supply requests</h1>
          <p className="text-xs text-primary-500">
            Requests local governments have sent you. Accept one, adjust what you can supply, then confirm.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} loading={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
      {notice ? <Alert tone="success" className="mt-4">{notice}</Alert> : null}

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
                        {request.itemCount} drug(s) · {formatDateTime(request.createdAt)}
                      </p>
                    </div>
                    <p className={`text-[11px] font-semibold uppercase ${statusTone[request.status] || ''}`}>
                      {titleCase(request.status)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-primary-500">
                    {formatQuantity(request.requestedQuantity)} units asked
                  </p>
                </button>
              </li>
            ))}
            {!loading && requests.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-primary-400">
                No requests yet. Local governments can see your stock and will send requests here.
              </li>
            ) : null}
          </ul>
        </section>

        <section className="rounded-2xl border border-sand-200 bg-white p-4">
          {!detail ? (
            <p className="py-10 text-center text-xs text-primary-400">
              Pick a request to see what is needed.
            </p>
          ) : (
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

              <div className="mt-3 space-y-3">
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
                      <p className="whitespace-nowrap text-xs text-primary-500">
                        {formatQuantity(item.requestedQuantity)} asked
                      </p>
                    </div>
                    {editable ? (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <Input
                          label="You can supply"
                          type="number"
                          min="0"
                          step="any"
                          value={lines[item.id]?.quantityConfirmed ?? ''}
                          onChange={(event) =>
                            updateLine(item.id, 'quantityConfirmed', event.target.value)
                          }
                        />
                        <Input
                          label="Unit price"
                          type="number"
                          min="0"
                          step="any"
                          value={lines[item.id]?.unitPrice ?? ''}
                          onChange={(event) => updateLine(item.id, 'unitPrice', event.target.value)}
                        />
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-primary-600">
                        {item.confirmedQuantity === null
                          ? 'Not answered yet'
                          : `${formatQuantity(item.confirmedQuantity)} at ${
                              item.unitPrice === null ? '—' : formatCurrency(item.unitPrice)
                            }`}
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
                    {formatQuantity(requestedTotal)} units · {formatCurrency(valueTotal)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {detail.status === 'sent' ? (
                      <Button variant="outline" size="sm" onClick={accept} loading={busy}>
                        Accept request
                      </Button>
                    ) : null}
                    <Button size="sm" onClick={confirm} loading={busy}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Confirm quantities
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

              {detail.status === 'confirmed' ? (
                <p className="mt-3 text-xs text-primary-600">
                  Confirmed at {formatQuantity(detail.confirmedQuantity)} units,{' '}
                  {formatCurrency(detail.confirmedValue)}. Arrange pickup or delivery with the local
                  government offline.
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
          )}
        </section>
      </div>
    </VendorShell>
  );
}
