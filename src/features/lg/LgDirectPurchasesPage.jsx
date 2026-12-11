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
  pending_approval: 'Waits for approval',
  approved: 'Approved',
  rejected: 'Refused',
  cancelled: 'Cancelled'
};

const REASON_TEXT = {
  emergency: 'Emergency',
  exclusive_source: 'Exclusive source',
  framework_agreement: 'Framework agreement',
  compatibility: 'Compatibility',
  low_value: 'Low value',
  failed_competition: 'Failed competition',
  other: 'Other reason'
};

const statusClass = (status) => {
  if (status === 'approved') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'rejected') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (status === 'cancelled') {
    return 'border-slate-300 bg-slate-100 text-slate-700';
  }
  return 'border-amber-200 bg-amber-50 text-amber-700';
};

const emptyItem = () => ({
  drugName: '',
  strength: '',
  unitOfMeasure: '',
  quantity: '',
  unitPrice: ''
});

export default function LgDirectPurchasesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [vendors, setVendors] = useState([]);
  const [centres, setCentres] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    vendorId: '',
    supplierName: '',
    reasonCode: 'emergency',
    urgency: 'normal',
    healthcareCentreId: '',
    justification: '',
    evidenceNote: '',
    quoteReference: ''
  });
  const [formItems, setFormItems] = useState([emptyItem()]);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [decisionNote, setDecisionNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listDirectPurchases();
      setItems(result?.items || []);
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The direct purchases could not be loaded.');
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

  const openDetail = async (directId) => {
    setDetailLoading(true);
    setFormError('');
    setNotice('');
    try {
      const record = await vendorRequestsService.getDirectPurchase(directId);
      setDetail(record);
      setDecisionNote('');
      setCancelReason('');
    } catch (loadError) {
      setFormError(loadError.message || 'That direct purchase could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setDecisionNote('');
    setCancelReason('');
    setFormError('');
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
      const record = await vendorRequestsService.createDirectPurchase({
        vendorId: form.vendorId || null,
        supplierName: form.vendorId ? null : form.supplierName.trim(),
        reasonCode: form.reasonCode,
        urgency: form.urgency,
        healthcareCentreId: form.healthcareCentreId || null,
        justification: form.justification.trim(),
        evidenceNote: form.evidenceNote.trim(),
        quoteReference: form.quoteReference.trim() || null,
        items: formItems
          .filter((row) => row.drugName.trim() && Number(row.quantity) > 0)
          .map((row) => ({
            drugName: row.drugName.trim(),
            strength: row.strength.trim() || null,
            unitOfMeasure: row.unitOfMeasure.trim() || null,
            quantity: Number(row.quantity),
            unitPrice: Number(row.unitPrice || 0)
          }))
      });
      setCreating(false);
      setForm({
        vendorId: '',
        supplierName: '',
        reasonCode: 'emergency',
        urgency: 'normal',
        healthcareCentreId: '',
        justification: '',
        evidenceNote: '',
        quoteReference: ''
      });
      setFormItems([emptyItem()]);
      setDetail(record);
      setNotice(`Direct purchase ${record.reference} is saved. It waits for a second person to approve.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The direct purchase could not be saved.');
    } finally {
      setBusy('');
    }
  };

  const decide = async (decision) => {
    if (!detail) {
      return;
    }
    setBusy(decision);
    setFormError('');
    setNotice('');
    try {
      const record =
        decision === 'approve'
          ? await vendorRequestsService.approveDirectPurchase(
              detail.id,
              decisionNote.trim() || null
            )
          : await vendorRequestsService.rejectDirectPurchase(detail.id, decisionNote.trim());
      setDetail(record);
      setDecisionNote('');
      setNotice(
        decision === 'approve'
          ? `Approved. ${record.vendorId ? 'The vendor request and the purchase order are made.' : 'The supplier is not on the vendor list, so no purchase order is made.'}`
          : 'The direct purchase is refused.'
      );
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The decision could not be saved.');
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
      const record = await vendorRequestsService.cancelDirectPurchase(
        detail.id,
        cancelReason.trim()
      );
      setDetail(record);
      setCancelReason('');
      setNotice('The direct purchase is cancelled.');
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The record could not be cancelled.');
    } finally {
      setBusy('');
    }
  };

  const total = formItems.reduce(
    (sum, row) => sum + Number(row.quantity || 0) * Number(row.unitPrice || 0),
    0
  );

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Direct purchases</h1>
            <p className="mt-1 text-sm text-primary-600">
              A buy without a request for quotation needs a reason, the evidence that was seen and
              the price. A second person must approve it. A registered vendor then gets the vendor
              request and the purchase order.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreating((open) => !open)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New record
            </Button>
          </div>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {creating ? (
          <section className="surface space-y-3 p-4">
            <p className="text-sm font-bold text-primary-900">New direct purchase</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="direct-vendor">
                  Registered vendor
                </label>
                <select
                  id="direct-vendor"
                  value={form.vendorId}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, vendorId: event.target.value }))
                  }
                  className="field"
                >
                  <option value="">Supplier not on the vendor list</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.legalName}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Supplier name (if not on the list)"
                value={form.supplierName}
                onChange={(event) =>
                  setForm((current) => ({ ...current, supplierName: event.target.value }))
                }
                disabled={Boolean(form.vendorId)}
                placeholder="For example: Mainland Pharmacy Ltd"
              />
              <div>
                <label className="field-label" htmlFor="direct-reason">
                  Reason code
                </label>
                <select
                  id="direct-reason"
                  value={form.reasonCode}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, reasonCode: event.target.value }))
                  }
                  className="field"
                >
                  {Object.entries(REASON_TEXT).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Quotation or price reference (optional)"
                value={form.quoteReference}
                onChange={(event) =>
                  setForm((current) => ({ ...current, quoteReference: event.target.value }))
                }
                placeholder="For example: the vendor price list of 3 Dec"
              />
              <div>
                <label className="field-label" htmlFor="direct-urgency">
                  Urgency
                </label>
                <select
                  id="direct-urgency"
                  value={form.urgency}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, urgency: event.target.value }))
                  }
                  className="field"
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </select>
                <p className="mt-1 text-[10px] text-primary-500">
                  An urgent buy follows the urgent rule in the approval matrix.
                </p>
              </div>
              <div>
                <label className="field-label" htmlFor="direct-centre">
                  Centre it is for (optional)
                </label>
                <select
                  id="direct-centre"
                  value={form.healthcareCentreId}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      healthcareCentreId: event.target.value
                    }))
                  }
                  className="field"
                >
                  <option value="">The whole local government</option>
                  {centres.map((centre) => (
                    <option key={centre.id} value={centre.id}>
                      {centre.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-primary-500">
                  A matrix rule for this centre can then cover the buy.
                </p>
              </div>
            </div>
            <Input
              label="Why this buy cannot go through a quotation"
              value={form.justification}
              onChange={(event) =>
                setForm((current) => ({ ...current, justification: event.target.value }))
              }
              placeholder="For example: the store has no ORS and the centres need it today"
            />
            <Input
              label="Evidence seen"
              value={form.evidenceNote}
              onChange={(event) =>
                setForm((current) => ({ ...current, evidenceNote: event.target.value }))
              }
              placeholder="For example: phone price from two suppliers, kept in the file"
            />

            <div>
              <p className="text-xs font-bold text-primary-900">Drugs</p>
              <div className="mt-2 space-y-2">
                {formItems.map((row, index) => (
                  <div key={index} className="grid grid-cols-2 gap-2 md:grid-cols-6">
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
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.unitPrice}
                      onChange={(event) => setItem(index, 'unitPrice', event.target.value)}
                      placeholder="Unit price"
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
              <p className="text-xs font-semibold text-primary-900">
                Total {formatCurrency(total)}
              </p>
            </div>

            {formError ? <Alert variant="error">{formError}</Alert> : null}

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={createNow}
                loading={busy === 'create'}
                disabled={
                  form.justification.trim().length < 10 ||
                  form.evidenceNote.trim().length < 5 ||
                  (form.vendorId ? false : form.supplierName.trim().length < 2) ||
                  !formItems.some((row) => row.drugName.trim() && Number(row.quantity) > 0)
                }
              >
                Save for approval
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCreating(false)}>
                Close
              </Button>
            </div>
          </section>
        ) : null}

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading direct purchases...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No direct purchase yet. Use this page only when a quotation is not possible.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Supplier</th>
                  <th className="px-3 py-2">Reason</th>
                  <th className="px-3 py-2 text-right">Value</th>
                  <th className="px-3 py-2">Recorded</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((record) => (
                  <tr key={record.id} className="border-t border-sand-200">
                    <td className="px-3 py-2 font-semibold text-primary-900">
                      {record.reference}
                      {record.urgency === 'urgent' ? (
                        <span className="ml-1 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          Urgent
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {record.vendorName || '-'}
                      {record.vendorException ? (
                        <span className="ml-1 text-[10px] text-primary-400">(not listed)</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {REASON_TEXT[record.reasonCode] || record.reasonCode}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-primary-900">
                      {formatCurrency(record.totalValue)}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {formatDate(record.createdAt)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                          record.status
                        )}`}
                      >
                        {STATUS_TEXT[record.status] || record.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => openDetail(record.id)}>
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
          <p className="text-sm text-primary-500">Loading the direct purchase...</p>
        ) : null}

        {detail ? (
          <section className="surface space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">{detail.reference}</p>
                <p className="text-[11px] text-primary-500">
                  {detail.vendorName} · {REASON_TEXT[detail.reasonCode] || detail.reasonCode}
                  {detail.urgency === 'urgent' ? ' · Urgent' : ''} ·
                  recorded {formatDateTime(detail.createdAt)}
                  {detail.requestedByName ? ` by ${detail.requestedByName}` : ''} ·{' '}
                  {STATUS_TEXT[detail.status] || detail.status}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={closeDetail}>
                <X className="h-4 w-4" aria-hidden="true" />
                Close
              </Button>
            </div>

            {formError ? <Alert variant="error">{formError}</Alert> : null}
            {notice ? <Alert variant="success">{notice}</Alert> : null}

            <div className="grid gap-2 text-[11px] text-primary-700 md:grid-cols-2">
              <p>
                <span className="font-semibold text-primary-900">Why: </span>
                {detail.justification}
              </p>
              <p>
                <span className="font-semibold text-primary-900">Evidence: </span>
                {detail.evidenceNote}
                {detail.quoteReference ? ` · ${detail.quoteReference}` : ''}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-2 py-2">Drug</th>
                    <th className="px-2 py-2 text-right">Quantity</th>
                    <th className="px-2 py-2 text-right">Unit price</th>
                    <th className="px-2 py-2 text-right">Line value</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((line) => (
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
                        {formatQuantity(line.quantity)}
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatCurrency(line.unitPrice)}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-primary-900">
                        {formatCurrency(line.lineValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-sand-300">
                    <td className="px-2 py-2 text-xs font-bold text-primary-900" colSpan={3}>
                      Total
                    </td>
                    <td className="px-2 py-2 text-right text-xs font-bold text-primary-900">
                      {formatCurrency(detail.totalValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {detail.status === 'pending_approval' ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Approve or refuse</p>
                  <p className="text-[11px] text-primary-500">
                    {detail.approvalsRequired > 1
                      ? `This value needs ${detail.approvalsRequired} approvals. ${detail.approvalsCount} so far. `
                      : ''}
                    The MOH approves every direct purchase. The person who recorded the buy cannot
                    approve it.
                    {detail.vendorId
                      ? ' Approval makes the vendor request and the purchase order.'
                      : ' The supplier is not on the vendor list, so no purchase order is made.'}
                  </p>
                  <Input
                    label="Note (needed to refuse)"
                    value={decisionNote}
                    onChange={(event) => setDecisionNote(event.target.value)}
                    placeholder="For example: the evidence is not enough"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => decide('approve')}
                      loading={busy === 'approve'}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => decide('reject')}
                      loading={busy === 'reject'}
                      disabled={decisionNote.trim().length < 3}
                    >
                      Refuse
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                  <p className="text-xs font-bold text-primary-900">Cancel this record</p>
                  <p className="text-[11px] text-primary-500">
                    The record is kept with its reason. Nothing is ordered.
                  </p>
                  <Input
                    label="Reason"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="For example: the vendor brought the drugs on request"
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={cancelNow}
                    loading={busy === 'cancel'}
                    disabled={cancelReason.trim().length < 3}
                  >
                    Cancel record
                  </Button>
                </div>
              </div>
            ) : null}

            {detail.status === 'approved' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-primary-700">
                <p className="font-bold text-primary-900">
                  {detail.decidedByName ? `Approved by ${detail.decidedByName}` : 'Approved'}
                  {detail.decidedAt ? ` on ${formatDateTime(detail.decidedAt)}` : ''}
                </p>
                {detail.decisionNote ? <p>{detail.decisionNote}</p> : null}
                <p>
                  {detail.purchaseOrderId
                    ? 'The vendor request and the purchase order are made.'
                    : 'No purchase order: the supplier is not on the vendor list.'}
                </p>
              </div>
            ) : null}

            {detail.status === 'rejected' ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-primary-700">
                <p className="font-bold text-primary-900">Refused</p>
                <p>
                  {detail.decidedByName ? `By ${detail.decidedByName}` : ''}
                  {detail.decidedAt ? ` on ${formatDateTime(detail.decidedAt)}` : ''}
                  {detail.decisionNote ? `: ${detail.decisionNote}` : ''}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </LgShell>
  );
}
