import { useCallback, useEffect, useState } from 'react';
import { FileText, RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from './LgShell.jsx';
import { formatCurrency, formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorRequestsService from '../../services/vendorRequests.service.js';

const STATUS_TEXT = {
  issued: 'Issued',
  acknowledged: 'Acknowledged',
  amended: 'Amended',
  cancelled: 'Cancelled',
  closed: 'Closed'
};

const statusClass = (status) => {
  if (status === 'cancelled') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (status === 'amended') {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  if (status === 'acknowledged') {
    return 'border-sky-200 bg-sky-50 text-sky-700';
  }
  if (status === 'closed') {
    return 'border-slate-300 bg-slate-100 text-slate-700';
  }
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
};

export default function LgPurchaseOrdersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [prices, setPrices] = useState({});
  const [quantities, setQuantities] = useState({});
  const [amendReason, setAmendReason] = useState('');
  const [quantityReason, setQuantityReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [dateNote, setDateNote] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listPurchaseOrders();
      setItems(result?.items || []);
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The purchase orders could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (poId) => {
    setDetailLoading(true);
    setFormError('');
    setNotice('');
    try {
      const order = await vendorRequestsService.getPurchaseOrder(poId);
      setDetail(order);
      setPrices(
        Object.fromEntries((order.lines || []).map((line) => [line.id, String(line.unitPrice)]))
      );
      setQuantities(
        Object.fromEntries((order.lines || []).map((line) => [line.id, String(line.quantity)]))
      );
      setAmendReason('');
      setQuantityReason('');
      setCancelReason('');
      setDateNote('');
      setCloseNote('');
    } catch (loadError) {
      setFormError(loadError.message || 'That purchase order could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setPrices({});
    setQuantities({});
    setAmendReason('');
    setQuantityReason('');
    setCancelReason('');
    setDateNote('');
    setCloseNote('');
    setFormError('');
  };

  // The vendor asked for a new delivery day. Agree to it or refuse it.
  const decideDate = async (scheduleId, decision) => {
    setBusy(decision);
    setFormError('');
    setNotice('');
    try {
      const order = await vendorRequestsService.decideDeliveryDate(
        scheduleId,
        decision,
        dateNote.trim() || null
      );
      setDetail(order);
      setDateNote('');
      setNotice(
        decision === 'approve'
          ? `Delivery day agreed: ${order.promisedDate || '-'}.`
          : 'The new delivery day is refused. The old day stays.'
      );
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The new delivery day could not be saved.');
    } finally {
      setBusy('');
    }
  };

  const canChange = detail && detail.status !== 'cancelled';
  // The ordered quantity can change after stock arrives too. Prices and a
  // cancellation stay locked once units have arrived.
  const canChangeQuantity = canChange && detail.status !== 'closed';
  const hasArrived =
    detail && (detail.lines || []).some((line) => Number(line.quantityReceived || 0) > 0);
  const quantityBelowArrived =
    detail &&
    (detail.lines || []).some(
      (line) =>
        Number(quantities[line.id]) > 0 &&
        Number(quantities[line.id]) < Number(line.quantityReceived || 0)
    );

  const savePrices = async () => {
    if (!detail) {
      return;
    }
    setBusy('amend');
    setFormError('');
    setNotice('');
    try {
      const changed = (detail.lines || [])
        .filter((line) => Number(prices[line.id]) !== Number(line.unitPrice))
        .map((line) => ({ lineId: line.id, unitPrice: Number(prices[line.id]) }));

      const order = await vendorRequestsService.amendPurchaseOrder(detail.id, {
        reason: amendReason.trim(),
        lines: changed
      });
      setDetail(order);
      setPrices(
        Object.fromEntries((order.lines || []).map((line) => [line.id, String(line.unitPrice)]))
      );
      setAmendReason('');
      setNotice(`Purchase order ${order.poNumber} is now revision ${order.revisionNo}.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The prices could not be changed.');
    } finally {
      setBusy('');
    }
  };

  const saveQuantities = async () => {
    if (!detail) {
      return;
    }
    setBusy('quantity');
    setFormError('');
    setNotice('');
    try {
      const changed = (detail.lines || [])
        .filter((line) => Number(quantities[line.id]) !== Number(line.quantity))
        .map((line) => ({ lineId: line.id, quantity: Number(quantities[line.id]) }));

      const order = await vendorRequestsService.changePurchaseOrderQuantities(detail.id, {
        reason: quantityReason.trim(),
        lines: changed
      });
      setDetail(order);
      setQuantities(
        Object.fromEntries((order.lines || []).map((line) => [line.id, String(line.quantity)]))
      );
      setPrices(
        Object.fromEntries((order.lines || []).map((line) => [line.id, String(line.unitPrice)]))
      );
      setQuantityReason('');
      setNotice(`Purchase order ${order.poNumber} is now revision ${order.revisionNo}.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The quantities could not be changed.');
    } finally {
      setBusy('');
    }
  };

  const closeNow = async () => {
    if (!detail) {
      return;
    }
    setBusy('close');
    setFormError('');
    setNotice('');
    try {
      const order = await vendorRequestsService.closePurchaseOrder(
        detail.id,
        closeNote.trim() || null
      );
      setDetail(order);
      setCloseNote('');
      setNotice(`Purchase order ${order.poNumber} is closed.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The purchase order could not be closed.');
    } finally {
      setBusy('');
    }
  };

  const cancelNow = async () => {
    if (!detail) {
      return;
    }
    setBusy('cancel');
    setFormError('');
    setNotice('');
    try {
      const order = await vendorRequestsService.cancelPurchaseOrder(
        detail.id,
        cancelReason.trim()
      );
      setDetail(order);
      setCancelReason('');
      setNotice(`Purchase order ${order.poNumber} is cancelled.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The purchase order could not be cancelled.');
    } finally {
      setBusy('');
    }
  };

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Purchase orders</h1>
            <p className="mt-1 text-sm text-primary-600">
              Each request that goes to a vendor gets a purchase order. The order keeps the lines
              and prices as they were when it was issued. A price change, a quantity change or a
              cancellation keeps the old values in the revision history.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading purchase orders...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No purchase order yet. Send a vendor request to a vendor and the order is made at
              once.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">PO number</th>
                  <th className="px-3 py-2">Vendor</th>
                  <th className="px-3 py-2">Request</th>
                  <th className="px-3 py-2 text-right">Value</th>
                  <th className="px-3 py-2">Promised</th>
                  <th className="px-3 py-2">Rev</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Issued</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((order) => (
                  <tr key={order.id} className="border-t border-sand-200">
                    <td className="px-3 py-2 font-semibold text-primary-900">{order.poNumber}</td>
                    <td className="px-3 py-2 text-primary-700">{order.vendorName || '-'}</td>
                    <td className="px-3 py-2 text-primary-700">{order.requestReference || '-'}</td>
                    <td className="px-3 py-2 text-right font-semibold text-primary-900">
                      {formatCurrency(order.totalValue)}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {order.promisedDate ? formatDate(order.promisedDate) : 'Not given'}
                    </td>
                    <td className="px-3 py-2 text-primary-700">{order.revisionNo}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                          order.status
                        )}`}
                      >
                        {STATUS_TEXT[order.status] || order.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-primary-700">{formatDate(order.issuedAt)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => openDetail(order.id)}>
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailLoading ? (
          <p className="text-sm text-primary-500">Loading the purchase order...</p>
        ) : null}

        {detail ? (
          <section className="surface space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">{detail.poNumber}</p>
                <p className="text-[11px] text-primary-500">
                  {detail.vendorName || 'Vendor'} · request {detail.requestReference || '-'} ·
                  revision {detail.revisionNo} · issued {formatDateTime(detail.issuedAt)}
                  {detail.issuedByName ? ` by ${detail.issuedByName}` : ''}
                </p>
                <p className="mt-1 text-[11px] text-primary-500">
                  Status: {STATUS_TEXT[detail.status] || detail.status}
                  {detail.acknowledgedAt
                    ? ` · seen by vendor ${formatDateTime(detail.acknowledgedAt)}${
                        detail.acknowledgedByName ? ` (${detail.acknowledgedByName})` : ''
                      }`
                    : ' · not yet seen by the vendor'}
                  {detail.promisedDate ? ` · promises delivery on ${formatDate(detail.promisedDate)}` : ''}
                  {detail.cancelledAt
                    ? ` · cancelled ${formatDateTime(detail.cancelledAt)}${
                        detail.cancelReason ? `: ${detail.cancelReason}` : ''
                      }`
                    : ''}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={closeDetail}>
                <X className="h-4 w-4" aria-hidden="true" />
                Close
              </Button>
            </div>

            {formError ? <Alert variant="error">{formError}</Alert> : null}
            {notice ? <Alert variant="success">{notice}</Alert> : null}

            {detail.acknowledgeNote ? (
              <p className="text-[11px] text-primary-600">
                Vendor note on the order: {detail.acknowledgeNote}
              </p>
            ) : null}

            {detail.pendingDeliveryDate ? (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-bold text-primary-900">
                  The vendor asks to move the delivery
                </p>
                <p className="text-[11px] text-primary-700">
                  From {detail.promisedDate ? formatDate(detail.promisedDate) : 'no day'} to{' '}
                  {formatDate(detail.pendingDeliveryDate.promisedDate)}. Asked by{' '}
                  {detail.pendingDeliveryDate.requestedByName || 'the vendor'} on{' '}
                  {formatDateTime(detail.pendingDeliveryDate.requestedAt)}.
                </p>
                {detail.pendingDeliveryDate.note ? (
                  <p className="text-[11px] text-primary-600">{detail.pendingDeliveryDate.note}</p>
                ) : null}
                <Input
                  label="Note (needed to refuse)"
                  value={dateNote}
                  onChange={(event) => setDateNote(event.target.value)}
                  placeholder="For example: the drugs are needed this week"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => decideDate(detail.pendingDeliveryDate.id, 'approve')} loading={busy === 'approve'}>
                    Agree to the new day
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => decideDate(detail.pendingDeliveryDate.id, 'reject')}
                    loading={busy === 'reject'}
                    disabled={dateNote.trim().length < 3}
                  >
                    Keep the old day
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-2 py-2">Drug</th>
                    <th className="px-2 py-2 text-right">Ordered</th>
                    <th className="px-2 py-2 text-right">Arrived</th>
                    <th className="px-2 py-2 text-right">Open</th>
                    <th className="px-2 py-2 text-right">Unit price</th>
                    <th className="px-2 py-2 text-right">Line value</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.lines || []).map((line) => (
                    <tr key={line.id} className="border-t border-sand-200">
                      <td className="px-2 py-2">
                        <span className="block font-semibold text-primary-900">
                          {line.drugName}
                        </span>
                        <span className="block text-[10px] text-primary-500">
                          {[line.strength, line.unitOfMeasure].filter(Boolean).join(' · ')}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {canChangeQuantity ? (
                          <input
                            type="number"
                            min={Number(line.quantityReceived || 0)}
                            step="0.01"
                            value={quantities[line.id] ?? ''}
                            onChange={(event) =>
                              setQuantities((current) => ({
                                ...current,
                                [line.id]: event.target.value
                              }))
                            }
                            className="w-20 rounded-lg border border-sand-300 px-2 py-1 text-right text-xs"
                          />
                        ) : (
                          formatQuantity(line.quantity)
                        )}
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatQuantity(line.quantityReceived)}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-primary-900">
                        {formatQuantity(line.quantityOpen)}
                      </td>
                      <td className="px-2 py-2 text-right">
                        {canChange && !hasArrived ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={prices[line.id] ?? ''}
                            onChange={(event) =>
                              setPrices((current) => ({
                                ...current,
                                [line.id]: event.target.value
                              }))
                            }
                            className="w-24 rounded-lg border border-sand-300 px-2 py-1 text-right text-xs"
                          />
                        ) : (
                          <span className="text-primary-700">{formatCurrency(line.unitPrice)}</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-primary-900">
                        {formatCurrency(line.lineValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-sand-300">
                    <td className="px-2 py-2 text-xs font-bold text-primary-900" colSpan={5}>
                      Total
                    </td>
                    <td className="px-2 py-2 text-right text-xs font-bold text-primary-900">
                      {formatCurrency(detail.totalValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {hasArrived ? (
              <p className="text-[11px] text-primary-500">
                Stock has arrived on this order, so the prices cannot change and the order cannot be
                cancelled. The ordered quantity can still change, but it cannot go below the units
                that arrived. Use receiving or a short close for the rest.
              </p>
            ) : null}

            {canChangeQuantity ? (
              <div className="grid gap-3 md:grid-cols-3">
                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Change a quantity</p>
                  <p className="text-[11px] text-primary-500">
                    Type the new ordered quantity above, then write why. The request follows the
                    new quantity. The old and new values stay in the revision history.
                    {hasArrived
                      ? ' A line cannot go below the units that already arrived.'
                      : ''}
                  </p>
                  {quantityBelowArrived ? (
                    <p className="text-[11px] font-semibold text-rose-600">
                      One line is below the units that arrived. Raise it before you save.
                    </p>
                  ) : null}
                  <Input
                    label="Reason"
                    value={quantityReason}
                    onChange={(event) => setQuantityReason(event.target.value)}
                    placeholder="For example: the centres need fewer units"
                  />
                  <Button
                    size="sm"
                    onClick={saveQuantities}
                    loading={busy === 'quantity'}
                    disabled={quantityReason.trim().length < 3 || Boolean(quantityBelowArrived)}
                  >
                    Save quantity
                  </Button>
                </div>

                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Change a price</p>
                  <p className="text-[11px] text-primary-500">
                    Type the new price above, then write why. The old and new values stay in the
                    revision history.
                  </p>
                  <Input
                    label="Reason"
                    value={amendReason}
                    onChange={(event) => setAmendReason(event.target.value)}
                    placeholder="For example: vendor sent a new price list"
                  />
                  <Button
                    size="sm"
                    onClick={savePrices}
                    loading={busy === 'amend'}
                    disabled={amendReason.trim().length < 3}
                  >
                    Save revision
                  </Button>
                </div>

                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Cancel this order</p>
                  <p className="text-[11px] text-primary-500">
                    The order is kept with all its lines. The reason is saved in the revision
                    history.
                  </p>
                  <Input
                    label="Reason"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="For example: vendor cannot supply"
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={cancelNow}
                    loading={busy === 'cancel'}
                    disabled={cancelReason.trim().length < 3}
                  >
                    Cancel order
                  </Button>
                </div>
              </div>
            ) : null}

            {detail.status !== 'cancelled' ? (
              <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                <p className="text-xs font-bold text-primary-900">Close the order</p>
                {detail.status === 'closed' ? (
                  <p className="text-[11px] text-primary-600">
                    Closed {formatDateTime(detail.closedAt)}
                    {detail.closedByName ? ` by ${detail.closedByName}` : ''}.
                    {detail.shortClosedQuantity > 0
                      ? ` ${formatQuantity(detail.shortClosedQuantity)} unit(s) did not come.`
                      : ' Every unit on the order is settled.'}
                    {detail.closeNote ? ` Note: ${detail.closeNote}` : ''}
                  </p>
                ) : detail.closeout ? (
                  <>
                    <p className="text-[11px] text-primary-500">
                      Ordered {formatQuantity(detail.closeout.orderedQuantity)} · arrived{' '}
                      {formatQuantity(detail.closeout.receivedQuantity)} · open{' '}
                      {formatQuantity(detail.closeout.openQuantity)} ·{' '}
                      {detail.closeout.openCases} open case(s).
                    </p>
                    {detail.closeout.blockers.length > 0 ? (
                      <ul className="list-disc space-y-1 pl-5 text-[11px] text-amber-700">
                        {detail.closeout.blockers.map((blocker) => (
                          <li key={blocker}>{blocker}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-emerald-700">
                        Everything on this order is settled. You can close it.
                      </p>
                    )}
                    <Input
                      label={
                        detail.closeout.openQuantity > 0
                          ? 'Note (needed for the short balance)'
                          : 'Note (optional)'
                      }
                      value={closeNote}
                      onChange={(event) => setCloseNote(event.target.value)}
                      placeholder="For example: the rest will not be supplied"
                    />
                    <Button
                      size="sm"
                      onClick={closeNow}
                      loading={busy === 'close'}
                      disabled={
                        !detail.closeout.canClose ||
                        (detail.closeout.openQuantity > 0 && closeNote.trim().length < 3)
                      }
                    >
                      Close order
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}

            {(detail.deliverySchedule || []).length > 0 ? (
              <div>
                <p className="text-xs font-bold text-primary-900">Delivery day changes</p>
                <ul className="mt-2 space-y-2">
                  {(detail.deliverySchedule || []).map((entry) => (
                    <li key={entry.id} className="rounded-lg border border-sand-200 p-2">
                      <p className="text-[11px] font-semibold text-primary-900">
                        {entry.previousDate ? formatDate(entry.previousDate) : 'No day'} →{' '}
                        {formatDate(entry.promisedDate)} · {entry.status.replace('_', ' ')}
                      </p>
                      <p className="text-[11px] text-primary-600">
                        {entry.requestedByName || 'Vendor'} asked on{' '}
                        {formatDateTime(entry.requestedAt)}
                        {entry.note ? `: ${entry.note}` : ''}
                      </p>
                      {entry.decidedAt ? (
                        <p className="text-[10px] text-primary-500">
                          {entry.status === 'approved' ? 'Agreed' : 'Refused'} by{' '}
                          {entry.decidedByName || 'the local government'} on{' '}
                          {formatDateTime(entry.decidedAt)}
                          {entry.decisionNote ? `: ${entry.decisionNote}` : ''}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <p className="text-xs font-bold text-primary-900">Revision history</p>
              <ul className="mt-2 space-y-2">
                {(detail.revisions || []).map((revision) => (
                  <li key={revision.id} className="rounded-lg border border-sand-200 p-2">
                    <p className="text-[11px] font-semibold text-primary-900">
                      Revision {revision.revisionNo} · {revision.changeType}
                      {revision.actorName ? ` · ${revision.actorName}` : ''} ·{' '}
                      {formatDateTime(revision.at)}
                    </p>
                    {revision.reason ? (
                      <p className="text-[11px] text-primary-600">{revision.reason}</p>
                    ) : null}
                    {revision.beforeValues && revision.afterValues ? (
                      <p className="mt-1 text-[10px] text-primary-500">
                        Total {formatCurrency(revision.beforeValues.totalValue)} →{' '}
                        {formatCurrency(revision.afterValues.totalValue)}
                      </p>
                    ) : null}
                    {revision.changeType === 'quantity_changed' &&
                    revision.beforeValues?.lines &&
                    revision.afterValues?.lines ? (
                      <ul className="mt-1 space-y-0.5 text-[10px] text-primary-500">
                        {revision.afterValues.lines.map((line, index) => {
                          const oldLine = revision.beforeValues.lines[index];
                          if (!oldLine || Number(oldLine.quantity) === Number(line.quantity)) {
                            return null;
                          }
                          return (
                            <li key={`${line.drugName}-${index}`}>
                              {line.drugName}: {formatQuantity(oldLine.quantity)} →{' '}
                              {formatQuantity(line.quantity)}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                    {revision.changeType === 'acknowledged' || revision.changeType === 'rescheduled' ? (
                      <p className="mt-1 text-[10px] text-primary-500">
                        Delivery day{' '}
                        {revision.beforeValues?.promisedDate
                          ? formatDate(revision.beforeValues.promisedDate)
                          : 'not given'}{' '}
                        →{' '}
                        {revision.afterValues?.promisedDate
                          ? formatDate(revision.afterValues.promisedDate)
                          : 'not given'}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
      </div>
    </LgShell>
  );
}
