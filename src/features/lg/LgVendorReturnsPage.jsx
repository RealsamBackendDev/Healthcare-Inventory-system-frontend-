import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Check, FileText, Printer, RefreshCw, Search, Truck, Undo2, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from './LgShell.jsx';
import { formatDate, formatQuantity } from '../../utils/format.js';
import * as lgService from '../../services/lg.service.js';

const REASONS = [
  { code: 'damaged', label: 'Damaged' },
  { code: 'expired', label: 'Expired' },
  { code: 'over_supply', label: 'Over supply' },
  { code: 'recall', label: 'Recall' },
  { code: 'wrong_item', label: 'Wrong item' },
  { code: 'other', label: 'Other' }
];

const emptyForm = {
  vendorId: '',
  centreId: '',
  reasonCode: '',
  note: ''
};

const emptySendForm = {
  destinationType: 'vendor',
  vendorId: '',
  healthcareCentreId: '',
  reasonCode: 'damaged',
  detail: '',
  quantity: '',
  note: ''
};

const expiryText = (item) => {
  if (item.daysToExpiry === null || item.daysToExpiry === undefined) {
    return '';
  }
  if (item.daysToExpiry < 0) {
    return ` (expired ${Math.abs(item.daysToExpiry)} day(s) ago)`;
  }
  return ` (${item.daysToExpiry} day(s) left)`;
};

export default function LgVendorReturnsPage() {
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [centres, setCentres] = useState([]);
  const [storeBatches, setStoreBatches] = useState([]);
  const [sentItems, setSentItems] = useState([]);
  const [centreNotes, setCentreNotes] = useState([]);
  const [noteBusy, setNoteBusy] = useState('');
  const [summaryMonth, setSummaryMonth] = useState(new Date().toISOString().slice(0, 7));
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [panel, setPanel] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showSend, setShowSend] = useState(false);
  const [sendForm, setSendForm] = useState(emptySendForm);
  const [batchQuery, setBatchQuery] = useState('');
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [sendBusy, setSendBusy] = useState(false);
  const [sendError, setSendError] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await lgService.listReturns();
      setItems(result?.items || []);
      setVendors(result?.vendors || []);
      setCentres(result?.centres || []);
      setStoreBatches(result?.storeBatches || []);
      setSentItems(result?.sentItems || []);
      setCentreNotes(result?.centreNotes || []);
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The stock waiting to go back could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openPanel = (item, mode) => {
    setPanel({ returnId: item.returnId, mode });
    setForm({
      ...emptyForm,
      vendorId: item.sourceVendorId || '',
      centreId: item.fromCentreId || '',
      reasonCode: item.suggestedReasonCode || 'damaged',
      quantity: String(item.quantity)
    });
    setVendorSearch('');
    setError('');
    setNotice('');
  };

  const closePanel = () => {
    setPanel(null);
    setForm(emptyForm);
    setVendorSearch('');
  };

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const setSendField = (field, value) =>
    setSendForm((current) => ({ ...current, [field]: value }));

  const requestedQuantity = (item) => {
    const value = form.quantity === '' || form.quantity === undefined ? Number(item.quantity) : Number(form.quantity);
    if (!(value > 0)) {
      setError('Enter how many units are going.');
      return null;
    }
    if (value > Number(item.quantity)) {
      setError(`Only ${formatQuantity(item.quantity)} unit(s) are on this line.`);
      return null;
    }
    return value;
  };

  const sendToVendor = async (item) => {
    setError('');
    setNotice('');
    if (!form.vendorId) {
      setError('Choose the vendor this stock is going back to.');
      return;
    }
    const quantity = requestedQuantity(item);
    if (quantity === null) {
      return;
    }

    setBusy(true);
    try {
      const result = await lgService.sendReturnToVendor(item.returnId, {
        vendorId: form.vendorId,
        quantity,
        reasonCode: form.reasonCode || item.suggestedReasonCode,
        note: form.note.trim() || null
      });
      setNotice(
        `${formatQuantity(result.quantity)} units of ${item.drugName} sent back to ${result.vendorName}. ` +
          'Print the delivery note under "On the road to vendors".'
      );
      closePanel();
      await load();
    } catch (sendError) {
      setError(sendError.message || 'The stock could not be sent back.');
    } finally {
      setBusy(false);
    }
  };

  const sendToCentre = async (item) => {
    setError('');
    setNotice('');
    const centreId = form.centreId || item.fromCentreId;
    if (!centreId) {
      setError('Choose the centre this stock is going back to.');
      return;
    }
    const quantity = requestedQuantity(item);
    if (quantity === null) {
      return;
    }

    setBusy(true);
    try {
      const result = await lgService.sendReturnToCentre(item.returnId, {
        healthcareCentreId: centreId,
        quantity,
        note: form.note.trim() || null
      });
      setNotice(
        `${formatQuantity(result.quantity)} units of ${item.drugName} sent to ${result.centreName}. They sign it in on Receive returns. ` +
          'Print the delivery note under "On the road to centres".'
      );
      closePanel();
      await load();
    } catch (sendError) {
      setError(sendError.message || 'The stock could not be sent to that centre.');
    } finally {
      setBusy(false);
    }
  };

  const pickBatch = (batch) => {
    setSelectedBatch(batch);
    setBatchQuery('');
    setSendForm((current) => ({
      ...current,
      vendorId: batch.sourceVendorId || '',
      quantity: String(batch.quantity),
      reasonCode: batch.expired ? 'expired' : current.reasonCode
    }));
  };

  const clearBatch = () => {
    setSelectedBatch(null);
    setSendForm((current) => ({ ...current, quantity: '' }));
  };

  const matches = useMemo(() => {
    const term = batchQuery.trim().toLowerCase();
    if (term.length < 2) {
      return [];
    }
    return storeBatches
      .filter(
        (batch) =>
          String(batch.drugName || '').toLowerCase().includes(term) ||
          String(batch.batchNumber || '').toLowerCase().includes(term)
      )
      .slice(0, 8);
  }, [batchQuery, storeBatches]);

  const submitSend = async () => {
    setSendError('');
    setNotice('');
    if (!selectedBatch) {
      setSendError('Search and pick the batch that is going back.');
      return;
    }
    if (sendForm.destinationType === 'vendor' && !sendForm.vendorId) {
      setSendError('Choose the vendor this stock is going back to.');
      return;
    }
    if (sendForm.destinationType === 'centre' && !sendForm.healthcareCentreId) {
      setSendError('Choose the centre this stock is going to.');
      return;
    }
    if (sendForm.destinationType === 'centre' && selectedBatch.expired) {
      setSendError('This batch has expired, so it can only go back to the vendor.');
      return;
    }
    const quantity = sendForm.quantity === '' ? selectedBatch.quantity : Number(sendForm.quantity);
    if (!(quantity > 0)) {
      setSendError('Enter how many units are going back.');
      return;
    }

    setSendBusy(true);
    try {
      const result = await lgService.sendLgReturn({
        destinationType: sendForm.destinationType,
        batchId: selectedBatch.batchId,
        vendorId: sendForm.destinationType === 'vendor' ? sendForm.vendorId : null,
        healthcareCentreId:
          sendForm.destinationType === 'centre' ? sendForm.healthcareCentreId : null,
        quantity,
        reasonCode: sendForm.reasonCode,
        detail: sendForm.reasonCode === 'other' ? sendForm.detail.trim() || undefined : undefined,
        note: sendForm.note.trim() || undefined
      });
      setNotice(
        `${formatQuantity(result.quantity)} ${result.unitOfMeasure || 'unit(s)'} of ${result.drugName} ` +
          `(batch ${result.batchNumber}) sent from the LG store to ${result.destinationName}.` +
          (result.destinationType === 'vendor'
            ? ' Print the delivery note under "On the road to vendors".'
            : '')
      );
      clearBatch();
      setSendForm({ ...emptySendForm, destinationType: sendForm.destinationType });
      await load();
    } catch (sendFailure) {
      setSendError(sendFailure.message || 'That stock could not be sent back.');
    } finally {
      setSendBusy(false);
    }
  };

  const downloadNote = async (item) => {
    setNoteBusy(item.id);
    setError('');
    setNotice('');
    try {
      const blob = await lgService.downloadReturnDeliveryNote(item.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `delivery-note-${String(item.id).slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message || 'The delivery note could not be printed.');
    } finally {
      setNoteBusy('');
    }
  };

  const downloadSummary = async () => {
    setSummaryBusy(true);
    setError('');
    setNotice('');
    try {
      const blob = await lgService.downloadReturnsSummary(summaryMonth);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `returns-summary-${summaryMonth}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message || 'The returns summary could not be printed.');
    } finally {
      setSummaryBusy(false);
    }
  };

  const downloadCentreNote = async (note) => {
    setNoteBusy(note.id);
    setError('');
    setNotice('');
    try {
      const blob = await lgService.downloadCentreDeliveryNote(note.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `delivery-note-${String(note.id).slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message || 'The delivery note could not be printed.');
    } finally {
      setNoteBusy('');
    }
  };

  const pickedVendor = vendors.find((vendor) => vendor.id === form.vendorId) || null;
  const vendorTerm = vendorSearch.trim().toLowerCase();
  const vendorMatches = vendors.filter(
    (vendor) => !vendorTerm || String(vendor.legalName || '').toLowerCase().includes(vendorTerm)
  );

  const waitingUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const expiredCount = items.filter((item) => item.expired).length;
  const nearExpiryCount = items.filter((item) => item.nearExpiry).length;

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Returns</h1>
            <p className="mt-1 text-sm text-primary-600">
              Stock centres have sent back to the LG store. Send it to the vendor or back to a
              centre. The logistician can also send LG store stock back to a vendor or on to a
              centre without waiting for a return.
            </p>
            <p className="mt-1 text-[11px] text-primary-500">
              A centre can send stock from several vendors in one go. Every line below is one batch
              and is handled on its own, going back to the vendor that supplied it. The other lines
              stay until you deal with them.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowSend((current) => !current)}>
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              Send return
            </Button>
          </div>
        </div>

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}

        <section className="surface flex flex-wrap items-end gap-2 p-3">
          <div className="min-w-[9rem] flex-1">
            <Input
              label="Month-end summary"
              type="month"
              value={summaryMonth}
              onChange={(event) => setSummaryMonth(event.target.value)}
              hint="Everything sent back to a vendor or a centre that month, with what is still on the road."
            />
          </div>
          <Button variant="outline" size="sm" onClick={downloadSummary} loading={summaryBusy}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Summary PDF
          </Button>
        </section>

        {showSend ? (
          <section className="surface space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">Send LG store stock back</p>
                <p className="text-[11px] text-primary-500">
                  Pick a batch held in the LG store and send it straight to the vendor or to a
                  centre.
                </p>
              </div>
              <button
                type="button"
                className="text-[11px] font-semibold text-primary-500"
                onClick={() => setShowSend(false)}
              >
                Close
              </button>
            </div>

            {selectedBatch ? (
              <div className="flex items-start justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50/60 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-primary-900">{selectedBatch.drugName}</p>
                  <p className="text-[11px] text-primary-600">
                    Batch {selectedBatch.batchNumber} · expires {formatDate(selectedBatch.expiryDate)}
                    {expiryText(selectedBatch)} · {formatQuantity(selectedBatch.quantity)}{' '}
                    {selectedBatch.unitOfMeasure} in the store
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 text-primary-400"
                  aria-label="Change batch"
                  onClick={clearBatch}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div>
                <Input
                  label="Drug and batch"
                  placeholder="Type a drug name or batch number"
                  value={batchQuery}
                  onChange={(event) => setBatchQuery(event.target.value)}
                />
                {batchQuery.trim().length >= 2 ? (
                  <ul className="mt-2 divide-y divide-sand-100 overflow-hidden rounded-xl border border-sand-200">
                    {matches.length === 0 ? (
                      <li className="px-3 py-3 text-xs text-primary-500">
                        No batch in the LG store matches that.
                      </li>
                    ) : null}
                    {matches.map((batch) => (
                      <li key={batch.batchId}>
                        <button
                          type="button"
                          onClick={() => pickBatch(batch)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-primary-50/60"
                        >
                          <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-300" aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-primary-900">
                              {batch.drugName}
                            </span>
                            <span className="block text-[11px] text-primary-500">
                              Batch {batch.batchNumber} · {formatQuantity(batch.quantity)}{' '}
                              {batch.unitOfMeasure} · expires {formatDate(batch.expiryDate)}
                              {expiryText(batch)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[11px] text-primary-400">
                    {storeBatches.length} batch(es) are in the LG store right now.
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                  Going to
                </span>
                <select
                  className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                  value={sendForm.destinationType}
                  onChange={(event) => setSendField('destinationType', event.target.value)}
                >
                  <option value="vendor">Back to a vendor</option>
                  <option value="centre">On to a centre</option>
                </select>
              </label>

              {sendForm.destinationType === 'vendor' ? (
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                    Vendor
                  </span>
                  <select
                    className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                    value={sendForm.vendorId}
                    onChange={(event) => setSendField('vendorId', event.target.value)}
                  >
                    <option value="">
                      {vendors.length ? 'Choose the vendor' : 'No registered vendor found'}
                    </option>
                    {vendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.legalName}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                    Centre
                  </span>
                  <select
                    className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                    value={sendForm.healthcareCentreId}
                    onChange={(event) => setSendField('healthcareCentreId', event.target.value)}
                  >
                    <option value="">
                      {centres.length ? 'Choose the centre' : 'No active centre found'}
                    </option>
                    {centres.map((centre) => (
                      <option key={centre.id} value={centre.id}>
                        {centre.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                  Why is it going back
                </span>
                <select
                  className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                  value={sendForm.reasonCode}
                  onChange={(event) => setSendField('reasonCode', event.target.value)}
                >
                  {REASONS.map((reason) => (
                    <option key={reason.code} value={reason.code}>
                      {reason.label}
                    </option>
                  ))}
                </select>
              </label>

              <Input
                label="How many of this batch"
                type="number"
                min="0"
                step="any"
                value={sendForm.quantity}
                onChange={(event) => setSendField('quantity', event.target.value)}
                placeholder={selectedBatch ? `All ${formatQuantity(selectedBatch.quantity)}` : 'Pick a batch first'}
                hint="Filled with the whole batch - change it to send part only."
              />
            </div>

            {sendForm.reasonCode === 'other' ? (
              <Input
                label="Say more"
                value={sendForm.detail}
                onChange={(event) => setSendField('detail', event.target.value)}
                placeholder="What happened to this stock"
              />
            ) : null}

            <Input
              label="Note"
              value={sendForm.note}
              onChange={(event) => setSendField('note', event.target.value)}
              placeholder="Optional: anything the receiver should know"
            />

            {sendError ? <p className="text-xs font-medium text-maroon-600">{sendError}</p> : null}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={submitSend} loading={sendBusy}>
                {sendForm.destinationType === 'vendor' ? (
                  <Truck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                )}
                Send it
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  clearBatch();
                  setSendForm({ ...emptySendForm, destinationType: sendForm.destinationType });
                  setSendError('');
                }}
              >
                Clear
              </Button>
            </div>
            <p className="text-[11px] text-primary-500">
              To a vendor, it waits on the vendor to sign it in. To a centre, it lands in their
              Receive returns page and they sign it in there.
            </p>
          </section>
        ) : null}

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Returns waiting</dt>
            <dd className="text-lg font-bold text-primary-900">{loading ? '—' : items.length}</dd>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Units held</dt>
            <dd className="text-lg font-bold text-primary-900">
              {loading ? '—' : formatQuantity(waitingUnits)}
            </dd>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Expiring soon</dt>
            <dd className="text-lg font-bold text-primary-900">
              {loading ? '—' : `${nearExpiryCount + expiredCount}`}
            </dd>
          </div>
        </dl>

        <section className="surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-primary-900">On the road to vendors</p>
              <p className="text-[11px] text-primary-500">
                Every batch already sent back to a vendor and still waiting to be signed in. Print the
                delivery note for the driver.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-sand-200 bg-sand-50 px-2 py-0.5 text-[10px] font-bold text-primary-700">
              {formatQuantity(sentItems.length)}
            </span>
          </div>

          {sentItems.length === 0 ? (
            <p className="mt-3 text-xs text-primary-500">Nothing has been sent to a vendor yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-sand-200">
              {sentItems.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-primary-900">
                      {item.drugName} · batch {item.batchNumber}
                    </p>
                    <p className="text-[11px] text-primary-500">
                      {formatQuantity(item.quantity)} {item.unitOfMeasure || 'unit(s)'} to{' '}
                      {item.vendorName || 'a vendor'} · sent {formatDate(item.sentAt)}
                      {item.vendorRequestReference
                        ? ` · from delivery ${item.vendorRequestReference}`
                        : ''}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadNote(item)}
                    loading={noteBusy === item.id}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Delivery note
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-primary-900">On the road to centres</p>
              <p className="text-[11px] text-primary-500">
                Returned stock passed on to a centre, with the delivery note for the driver. The
                centre signs each one in on Receive returns.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-sand-200 bg-sand-50 px-2 py-0.5 text-[10px] font-bold text-primary-700">
              {formatQuantity(centreNotes.length)}
            </span>
          </div>

          {centreNotes.length === 0 ? (
            <p className="mt-3 text-xs text-primary-500">Nothing has been passed on to a centre yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-sand-200">
              {centreNotes.map((note) => (
                <li key={note.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-primary-900">
                      {note.drugName} · batch {note.batchNumber}
                    </p>
                    <p className="text-[11px] text-primary-500">
                      {formatQuantity(note.quantity)} {note.unitOfMeasure || 'unit(s)'} to{' '}
                      {note.centreName} · sent {formatDate(note.sentAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadCentreNote(note)}
                    loading={noteBusy === note.id}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Delivery note
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {loading && items.length === 0 ? (
          <p className="surface px-4 py-12 text-center text-sm text-primary-500">Loading returned stock…</p>
        ) : null}

        {!loading && items.length === 0 ? (
          <div className="surface px-4 py-14 text-center">
            <Undo2 className="mx-auto h-6 w-6 text-primary-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-primary-800">Nothing is waiting to go back</p>
            <p className="mt-1 text-xs text-primary-500">
              When a centre returns stock, it shows here so you can send it to the vendor or to another
              centre. You can still send LG store stock back with Send return.
            </p>
          </div>
        ) : null}

        <ul className="space-y-3">
          {items.map((item) => {
            const open = panel && panel.returnId === item.returnId;
            const mode = open ? panel.mode : null;
            return (
              <li key={item.returnId} className="surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-primary-900">{item.drugName}</p>
                    <p className="text-[11px] text-primary-500">
                      {[item.strength, item.unitOfMeasure].filter(Boolean).join(' · ') ||
                        'No strength recorded'}
                    </p>
                    <p className="mt-1 text-xs text-primary-600">
                      Batch {item.batchNumber} · expires {formatDate(item.expiryDate)}
                      {expiryText(item)}
                    </p>
                    <p className="text-xs text-primary-600">
                      {formatQuantity(item.quantity)} of {formatQuantity(item.returnedQuantity)} units from{' '}
                      {item.fromCentreName}
                    </p>
                    <p className="text-[11px] text-primary-500">
                      {item.sourceVendorName
                        ? `Came from ${item.sourceVendorName}`
                        : 'Vendor not recorded on this batch, pick one when sending it back'}
                    </p>
                    {item.note ? (
                      <p className="mt-1 text-[11px] text-primary-500">{item.note}</p>
                    ) : null}
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      item.expired
                        ? 'border-maroon-200 bg-maroon-50 text-maroon-600'
                        : 'border-sand-200 bg-sand-50 text-primary-700'
                    }`}
                  >
                    {item.expired ? 'Expired' : 'At the LG store'}
                  </span>
                </div>

                {item.nearExpiry ? (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                    Expires soon. A centre with patients waiting may still use it before then.
                  </p>
                ) : null}

                {item.expired && !open ? (
                  <p className="mt-2 text-[11px] text-primary-500">
                    Expired stock cannot go on to a centre. Send it back to the vendor, who will isolate
                    or write it off.
                  </p>
                ) : null}

                {open ? (
                  <div className="mt-3 space-y-3 rounded-xl border border-sand-200 bg-sand-50/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-primary-600">
                        {mode === 'vendor' ? 'Send back to vendor' : 'Send it back to a centre'}
                      </p>
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-primary-500"
                        onClick={closePanel}
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="rounded-lg bg-white px-3 py-2">
                      <Input
                        label="How many units are going"
                        type="number"
                        min="0"
                        step="any"
                        value={form.quantity}
                        onChange={(event) => setField('quantity', event.target.value)}
                        placeholder={`All ${formatQuantity(item.quantity)}`}
                        hint={`This line has ${formatQuantity(item.quantity)} unit(s) of batch ${item.batchNumber}. Change it to send part only - the rest stays on this line.`}
                      />
                    </div>

                    {mode === 'vendor' ? (
                      <>
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-primary-500">
                            Back to which vendor
                          </p>
                          {pickedVendor ? (
                            <div className="flex items-start justify-between gap-3 rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-primary-900">
                                  {pickedVendor.legalName}
                                </p>
                                <p className="text-[11px] text-primary-500">
                                  {pickedVendor.id === item.sourceVendorId
                                    ? 'The vendor that supplied this batch'
                                    : 'Chosen by you'}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setVendorSearch('');
                                  setField('vendorId', '');
                                }}
                              >
                                Change
                              </Button>
                            </div>
                          ) : (
                            <>
                              <Input
                                label="Search vendors"
                                value={vendorSearch}
                                onChange={(event) => setVendorSearch(event.target.value)}
                                placeholder={
                                  vendors.length ? 'Type the vendor name' : 'No registered vendor found'
                                }
                                hint="Pick the vendor this batch came from"
                              />
                              <div className="max-h-52 space-y-1 overflow-y-auto">
                                {vendorMatches.map((vendor) => (
                                  <button
                                    key={vendor.id}
                                    type="button"
                                    onClick={() => setField('vendorId', vendor.id)}
                                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-sand-200 bg-white px-3 py-2 text-left text-sm text-primary-800 transition hover:border-primary-300 hover:bg-primary-50"
                                  >
                                    <span className="min-w-0 truncate">{vendor.legalName}</span>
                                    <Check className="h-4 w-4 shrink-0 text-primary-300" aria-hidden="true" />
                                  </button>
                                ))}
                                {vendors.length && vendorMatches.length === 0 ? (
                                  <p className="px-1 text-xs text-primary-500">
                                    No vendor matches that name.
                                  </p>
                                ) : null}
                              </div>
                            </>
                          )}
                        </div>
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                            Why is it going back
                          </span>
                          <select
                            className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                            value={form.reasonCode || item.suggestedReasonCode}
                            onChange={(event) => setField('reasonCode', event.target.value)}
                          >
                            {REASONS.map((reason) => (
                              <option key={reason.code} value={reason.code}>
                                {reason.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    ) : form.centreId && form.centreId === item.fromCentreId ? (
                      <p className="text-xs text-primary-600">
                        Going back to <span className="font-semibold">{item.fromCentreName}</span>.
                        <button
                          type="button"
                          className="ml-1 font-semibold text-primary-700 underline"
                          onClick={() => setField('centreId', '')}
                        >
                          Send it to another centre
                        </button>
                      </p>
                    ) : (
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                          Centre
                        </span>
                        <select
                          className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                          value={form.centreId}
                          onChange={(event) => setField('centreId', event.target.value)}
                        >
                          <option value="">
                            {centres.length ? 'Choose the centre' : 'No active centre found'}
                          </option>
                          {centres.map((centre) => (
                            <option key={centre.id} value={centre.id}>
                              {centre.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <Input
                      label={mode === 'vendor' ? 'Note to the vendor' : 'Note to the centre'}
                      value={form.note}
                      onChange={(event) => setField('note', event.target.value)}
                      placeholder={
                        mode === 'vendor' ? 'Optional: what happened' : 'Optional: anything they should know'
                      }
                    />

                    <div className="flex flex-wrap gap-2">
                      {mode === 'vendor' ? (
                        <Button size="sm" onClick={() => sendToVendor(item)} loading={busy}>
                          <Truck className="h-4 w-4" aria-hidden="true" />
                          Send to vendor
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => sendToCentre(item)} loading={busy}>
                          <Building2 className="h-4 w-4" aria-hidden="true" />
                          Send to centre
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={closePanel}>
                        Close
                      </Button>
                    </div>
                    <p className="text-[11px] text-primary-500">
                      {mode === 'vendor'
                        ? 'Only the quantity you enter leaves the LG store; the rest stays on this line for later. It waits on the vendor to sign it in.'
                        : 'Only the quantity you enter leaves the LG store; the rest stays on this line for later. The centre signs it in on Receive returns.'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => openPanel(item, 'vendor')}>
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      Send to vendor
                    </Button>
                    {item.expired ? null : (
                      <Button size="sm" variant="outline" onClick={() => openPanel(item, 'centre')}>
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                        Send back to {item.fromCentreName}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </LgShell>
  );
}
