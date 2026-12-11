import { useCallback, useEffect, useState } from 'react';
import { FileText, Plus, RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from './LgShell.jsx';
import { formatCurrency, formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorRequestsService from '../../services/vendorRequests.service.js';
import * as vendorsService from '../../services/vendors.service.js';
import * as controlsService from '../../services/procurementControls.service.js';

const STATUS_TEXT = {
  open: 'Open',
  closed: 'Closed',
  awarded: 'Awarded',
  cancelled: 'Cancelled'
};

const statusClass = (status) => {
  if (status === 'awarded') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'cancelled') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (status === 'closed') {
    return 'border-slate-300 bg-slate-100 text-slate-700';
  }
  return 'border-sky-200 bg-sky-50 text-sky-700';
};

const emptyItem = () => ({ drugName: '', strength: '', unitOfMeasure: '', quantity: '' });

export default function LgRfqPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [vendors, setVendors] = useState([]);
  const [centres, setCentres] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: '',
    closesOn: '',
    notes: '',
    urgency: 'normal',
    healthcareCentreId: '',
    vendorIds: []
  });
  const [formItems, setFormItems] = useState([emptyItem()]);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [awardChoice, setAwardChoice] = useState('');
  const [awardReason, setAwardReason] = useState('');
  const [noConflict, setNoConflict] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listRfqs();
      setItems(result?.items || []);
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The quotation requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadVendors = useCallback(async () => {
    try {
      const result = await vendorsService.listVendors({ status: 'registered', pageSize: 100 });
      setVendors(result?.items || []);
    } catch (loadError) {
      setVendors([]);
    }
  }, []);

  const loadCentres = useCallback(async () => {
    try {
      const result = await controlsService.getOptions();
      setCentres(result?.centres || []);
    } catch (loadError) {
      setCentres([]);
    }
  }, []);

  useEffect(() => {
    load();
    loadVendors();
    loadCentres();
  }, [load, loadVendors, loadCentres]);

  const openDetail = async (rfqId) => {
    setDetailLoading(true);
    setFormError('');
    setNotice('');
    try {
      const rfq = await vendorRequestsService.getRfq(rfqId);
      setDetail(rfq);
      setAwardChoice(rfq.lowestQuotationId || '');
      setAwardReason('');
      setNoConflict(false);
      setCancelReason('');
    } catch (loadError) {
      setFormError(loadError.message || 'That quotation request could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setAwardChoice('');
    setAwardReason('');
    setCancelReason('');
    setFormError('');
  };

  const toggleVendor = (vendorId) => {
    setForm((current) => ({
      ...current,
      vendorIds: current.vendorIds.includes(vendorId)
        ? current.vendorIds.filter((id) => id !== vendorId)
        : [...current.vendorIds, vendorId]
    }));
  };

  const setItem = (index, field, value) => {
    setFormItems((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row))
    );
  };

  const createNow = async () => {
    setBusy('create');
    setFormError('');
    setNotice('');
    try {
      const payload = {
        title: form.title.trim() || null,
        closesOn: form.closesOn,
        notes: form.notes.trim() || null,
        urgency: form.urgency,
        healthcareCentreId: form.healthcareCentreId || null,
        vendorIds: form.vendorIds,
        items: formItems
          .filter((row) => row.drugName.trim() && Number(row.quantity) > 0)
          .map((row) => ({
            drugName: row.drugName.trim(),
            strength: row.strength.trim() || null,
            unitOfMeasure: row.unitOfMeasure.trim() || null,
            quantity: Number(row.quantity)
          }))
      };
      const rfq = await vendorRequestsService.createRfq(payload);
      setCreating(false);
      setForm({
        title: '',
        closesOn: '',
        notes: '',
        urgency: 'normal',
        healthcareCentreId: '',
        vendorIds: []
      });
      setFormItems([emptyItem()]);
      setNotice(`Quotation request ${rfq.reference} is open. The vendors can send their prices.`);
      setDetail(rfq);
      setAwardChoice(rfq.lowestQuotationId || '');
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The quotation request could not be made.');
    } finally {
      setBusy('');
    }
  };

  const awardNow = async () => {
    if (!detail) {
      return;
    }
    setBusy('award');
    setFormError('');
    setNotice('');
    try {
      const rfq = await vendorRequestsService.awardRfq(detail.id, {
        quotationId: awardChoice,
        reason: awardReason.trim(),
        noConflict
      });
      setDetail(rfq);
      setAwardReason('');
      setNoConflict(false);
      setNotice(
        `Award saved. The vendor request and the purchase order are made for ${rfq.awardedVendorName}.`
      );
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The award could not be saved.');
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
      const rfq = await vendorRequestsService.cancelRfq(detail.id, cancelReason.trim());
      setDetail(rfq);
      setCancelReason('');
      setNotice('The quotation request is cancelled.');
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The quotation request could not be cancelled.');
    } finally {
      setBusy('');
    }
  };

  const quotations = detail?.quotations || [];

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">
              Requests for quotation
            </h1>
            <p className="mt-1 text-sm text-primary-600">
              Ask several vendors to quote on the same drugs. Each vendor sends one price per line
              and a delivery day. Compare the answers and award one vendor. The award starts the
              vendor request and the purchase order.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreating((open) => !open)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New request
            </Button>
          </div>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {creating ? (
          <section className="surface space-y-3 p-4">
            <p className="text-sm font-bold text-primary-900">New request for quotation</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                label="Title (optional)"
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="For example: December drugs"
              />
              <Input
                label="Quotations close on"
                type="date"
                value={form.closesOn}
                onChange={(event) =>
                  setForm((current) => ({ ...current, closesOn: event.target.value }))
                }
              />
              <div>
                <label className="field-label" htmlFor="rfq-urgency">
                  Urgency
                </label>
                <select
                  id="rfq-urgency"
                  className="field"
                  value={form.urgency}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, urgency: event.target.value }))
                  }
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
                <p className="mt-1 text-[10px] text-primary-500">
                  An urgent request follows the urgent rule in the approval matrix.
                </p>
              </div>
              <div>
                <label className="field-label" htmlFor="rfq-centre">
                  Centre it is for (optional)
                </label>
                <select
                  id="rfq-centre"
                  className="field"
                  value={form.healthcareCentreId}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      healthcareCentreId: event.target.value
                    }))
                  }
                >
                  <option value="">The whole local government</option>
                  {centres.map((centre) => (
                    <option key={centre.id} value={centre.id}>
                      {centre.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-primary-500">
                  A matrix rule for this centre can then cover the request.
                </p>
              </div>
            </div>
            <Input
              label="Note to the vendors (optional)"
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              placeholder="For example: deliver to the LG store before noon"
            />

            <div>
              <p className="text-xs font-bold text-primary-900">Drugs</p>
              <div className="mt-2 space-y-2">
                {formItems.map((row, index) => (
                  <div key={index} className="grid grid-cols-2 gap-2 md:grid-cols-5">
                    <input
                      value={row.drugName}
                      onChange={(event) => setItem(index, 'drugName', event.target.value)}
                      placeholder="Drug name"
                      className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs md:col-span-2"
                    />
                    <input
                      value={row.strength}
                      onChange={(event) => setItem(index, 'strength', event.target.value)}
                      placeholder="Strength"
                      className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      value={row.unitOfMeasure}
                      onChange={(event) => setItem(index, 'unitOfMeasure', event.target.value)}
                      placeholder="Unit"
                      className="rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.quantity}
                      onChange={(event) => setItem(index, 'quantity', event.target.value)}
                      placeholder="Quantity"
                      className="rounded-lg border border-sand-300 px-2 py-1.5 text-right text-xs"
                    />
                  </div>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFormItems((current) => [...current, emptyItem()])}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add a drug
              </Button>
            </div>

            <div>
              <p className="text-xs font-bold text-primary-900">Vendors to ask (at least two)</p>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {vendors.map((vendor) => (
                  <label
                    key={vendor.id}
                    className="flex items-center gap-2 rounded-lg border border-sand-200 px-2 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={form.vendorIds.includes(vendor.id)}
                      onChange={() => toggleVendor(vendor.id)}
                    />
                    <span className="text-primary-800">{vendor.legalName}</span>
                    {vendor.vendorCode ? (
                      <span className="text-[10px] text-primary-400">{vendor.vendorCode}</span>
                    ) : null}
                  </label>
                ))}
                {vendors.length === 0 ? (
                  <p className="text-[11px] text-primary-500">
                    No registered vendor yet. Register a vendor first.
                  </p>
                ) : null}
              </div>
            </div>

            {formError ? <Alert variant="error">{formError}</Alert> : null}

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={createNow}
                loading={busy === 'create'}
                disabled={
                  !form.closesOn ||
                  form.vendorIds.length < 2 ||
                  !formItems.some((row) => row.drugName.trim() && Number(row.quantity) > 0)
                }
              >
                Open the request
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCreating(false)}>
                Close
              </Button>
            </div>
          </section>
        ) : null}

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading quotation requests...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No quotation request yet. Press New request and ask at least two vendors to quote.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Closes</th>
                  <th className="px-3 py-2 text-right">Quotes</th>
                  <th className="px-3 py-2">Awarded to</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((rfq) => (
                  <tr key={rfq.id} className="border-t border-sand-200">
                    <td className="px-3 py-2 font-semibold text-primary-900">
                      {rfq.reference}
                      {rfq.urgency === 'urgent' ? (
                        <span className="ml-1 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          Urgent
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-primary-700">{rfq.title || '-'}</td>
                    <td className="px-3 py-2 text-primary-700">{formatDate(rfq.closesOn)}</td>
                    <td className="px-3 py-2 text-right text-primary-700">{rfq.quotationCount}</td>
                    <td className="px-3 py-2 text-primary-700">{rfq.awardedVendorName || '-'}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                          rfq.status
                        )}`}
                      >
                        {STATUS_TEXT[rfq.status] || rfq.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => openDetail(rfq.id)}>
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
          <p className="text-sm text-primary-500">Loading the quotation request...</p>
        ) : null}

        {detail ? (
          <section className="surface space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">
                  {detail.reference}
                  {detail.title ? ` · ${detail.title}` : ''}
                </p>
                <p className="text-[11px] text-primary-500">
                  Closes {formatDate(detail.closesOn)}
                  {detail.createdByName ? ` · asked by ${detail.createdByName}` : ''}
                  {detail.createdAt ? ` on ${formatDateTime(detail.createdAt)}` : ''}
                </p>
                {detail.notes ? (
                  <p className="mt-1 text-[11px] text-primary-600">{detail.notes}</p>
                ) : null}
              </div>
              <Button variant="outline" size="sm" onClick={closeDetail}>
                <X className="h-4 w-4" aria-hidden="true" />
                Close
              </Button>
            </div>

            {formError ? <Alert variant="error">{formError}</Alert> : null}
            {notice ? <Alert variant="success">{notice}</Alert> : null}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-2 py-2">Drug</th>
                    <th className="px-2 py-2 text-right">Asked</th>
                    {quotations.map((quotation) => (
                      <th key={quotation.id} className="px-2 py-2 text-right">
                        {quotation.vendorName}
                        {quotation.id === detail.lowestQuotationId ? ' (lowest)' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((item) => (
                    <tr key={item.id} className="border-t border-sand-200">
                      <td className="px-2 py-2">
                        <span className="block font-semibold text-primary-900">{item.drugName}</span>
                        <span className="block text-[10px] text-primary-500">
                          {[item.strength, item.unitOfMeasure].filter(Boolean).join(' · ')}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatQuantity(item.quantity)}
                      </td>
                      {quotations.map((quotation) => {
                        const line = (quotation.items || []).find(
                          (entry) => entry.rfqItemId === item.id
                        );
                        return (
                          <td key={quotation.id} className="px-2 py-2 text-right text-primary-700">
                            {line
                              ? `${formatCurrency(line.unitPrice)} · ${formatQuantity(
                                  line.quantity
                                )}`
                              : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="text-xs font-bold text-primary-900">The quotations</p>
              {quotations.length === 0 ? (
                <p className="mt-1 text-[11px] text-primary-500">No vendor has answered yet.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {quotations.map((quotation) => (
                    <li
                      key={quotation.id}
                      className={`rounded-lg border p-2 ${
                        quotation.id === detail.lowestQuotationId
                          ? 'border-emerald-200 bg-emerald-50'
                          : 'border-sand-200'
                      }`}
                    >
                      <p className="text-[11px] font-semibold text-primary-900">
                        {quotation.vendorName} · {formatCurrency(quotation.totalValue)} ·{' '}
                        {quotation.status}
                        {quotation.deliveryDays !== null
                          ? ` · ${quotation.deliveryDays} day(s)`
                          : ''}
                        {quotation.promisedDate
                          ? ` · promised ${formatDate(quotation.promisedDate)}`
                          : ''}
                      </p>
                      <p className="text-[10px] text-primary-500">
                        Sent {formatDateTime(quotation.submittedAt)}
                        {quotation.submittedByName ? ` by ${quotation.submittedByName}` : ''}
                        {quotation.note ? `: ${quotation.note}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {detail.status === 'awarded' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs font-bold text-primary-900">
                  Awarded to {detail.awardedVendorName}
                </p>
                <p className="text-[11px] text-primary-700">
                  {detail.awardReason}
                </p>
                <p className="text-[10px] text-primary-500">
                  {detail.awardedByName ? `By ${detail.awardedByName} · ` : ''}
                  {detail.awardedAt ? formatDateTime(detail.awardedAt) : ''} · The vendor request
                  and the purchase order are made.
                </p>
              </div>
            ) : detail.status === 'open' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Award a quotation</p>
                  <p className="text-[11px] text-primary-500">
                    Pick the winner and write why. The other quotations are marked as lost. The
                    price on the quotation goes to the purchase order. Only the MOH awards a
                    quotation request, whatever the value.
                  </p>
                  {(detail.declarations || []).length > 0 ? (
                    <div className="rounded-lg bg-sand-50 p-2 text-[10px] text-primary-600">
                      {(detail.declarations || []).map((entry) => (
                        <p key={entry.id}>
                          {entry.userName || 'A user'}:{' '}
                          {entry.hasConflict ? 'declared a conflict' : 'declared no conflict'}
                          {entry.note ? ` - ${entry.note}` : ''}
                        </p>
                      ))}
                    </div>
                  ) : null}
                  <select
                    value={awardChoice}
                    onChange={(event) => setAwardChoice(event.target.value)}
                    className="w-full rounded-lg border border-sand-300 px-2 py-1.5 text-xs"
                  >
                    <option value="">Pick a quotation</option>
                    {quotations
                      .filter((quotation) => quotation.status === 'received')
                      .map((quotation) => (
                        <option key={quotation.id} value={quotation.id}>
                          {quotation.vendorName} · {formatCurrency(quotation.totalValue)}
                        </option>
                      ))}
                  </select>
                  <Input
                    label="Reason"
                    value={awardReason}
                    onChange={(event) => setAwardReason(event.target.value)}
                    placeholder="For example: lowest price and the shortest delivery"
                  />
                  <label className="flex items-start gap-2 text-[11px] text-primary-700">
                    <input
                      type="checkbox"
                      checked={noConflict}
                      onChange={(event) => setNoConflict(event.target.checked)}
                      className="mt-0.5"
                    />
                    I have no conflict of interest with these vendors, and I did not help any of
                    them with its quotation. My declaration is saved with the award.
                  </label>
                  <Button
                    size="sm"
                    onClick={awardNow}
                    loading={busy === 'award'}
                    disabled={!awardChoice || awardReason.trim().length < 3 || !noConflict}
                  >
                    Award
                  </Button>
                </div>

                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Cancel this request</p>
                  <p className="text-[11px] text-primary-500">
                    The request is kept with the quotations it received. No vendor request is made.
                  </p>
                  <Input
                    label="Reason"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="For example: the need changed"
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={cancelNow}
                    loading={busy === 'cancel'}
                    disabled={cancelReason.trim().length < 3}
                  >
                    Cancel request
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </LgShell>
  );
}
