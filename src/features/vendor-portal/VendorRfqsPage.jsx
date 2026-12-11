import { useCallback, useEffect, useState } from 'react';
import { FileText, RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { formatCurrency, formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const STATUS_TEXT = {
  open: 'Open',
  closed: 'Closed',
  awarded: 'Awarded',
  cancelled: 'Cancelled',
  lost: 'Lost',
  received: 'Sent'
};

export default function VendorRfqsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [prices, setPrices] = useState({});
  const [quantities, setQuantities] = useState({});
  const [deliveryDays, setDeliveryDays] = useState('');
  const [promisedDate, setPromisedDate] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listRfqs();
      setItems(result?.items || []);
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The quotation requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (rfqId) => {
    setDetailLoading(true);
    setFormError('');
    setNotice('');
    try {
      const rfq = await vendorPortalService.getRfq(rfqId);
      setDetail(rfq);
      const mine = rfq.myQuotation;
      const priceMap = {};
      const quantityMap = {};
      (rfq.items || []).forEach((item) => {
        const line = (mine?.items || []).find((entry) => entry.rfqItemId === item.id);
        priceMap[item.id] = line ? String(line.unitPrice) : '';
        quantityMap[item.id] = String(line ? line.quantity : item.quantity);
      });
      setPrices(priceMap);
      setQuantities(quantityMap);
      setDeliveryDays(mine?.deliveryDays !== null && mine?.deliveryDays !== undefined ? String(mine.deliveryDays) : '');
      setPromisedDate(mine?.promisedDate || '');
      setNote(mine?.note || '');
    } catch (loadError) {
      setFormError(loadError.message || 'That quotation request could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setPrices({});
    setQuantities({});
    setDeliveryDays('');
    setPromisedDate('');
    setNote('');
    setFormError('');
  };

  const submit = async () => {
    if (!detail) {
      return;
    }
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      const rfq = await vendorPortalService.submitQuotation(detail.id, {
        deliveryDays: deliveryDays === '' ? null : Number(deliveryDays),
        promisedDate: promisedDate || null,
        note: note.trim() || null,
        items: (detail.items || []).map((item) => ({
          rfqItemId: item.id,
          quantity: Number(quantities[item.id] || item.quantity),
          unitPrice: Number(prices[item.id] || 0)
        }))
      });
      setDetail(rfq);
      setNotice('Your quotation is sent. You can send a new price while the request is open.');
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The quotation could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  const answered = (detail?.items || []).every((item) => Number(prices[item.id]) > 0);

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Quotation requests</h1>
            <p className="mt-1 text-sm text-primary-600">
              Local governments ask you to quote on drugs. Send one price per line and the day you
              can deliver. The local government compares the answers and awards one vendor.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading quotation requests...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No local government has asked you to quote yet.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Local government</th>
                  <th className="px-3 py-2">Closes</th>
                  <th className="px-3 py-2 text-right">My price</th>
                  <th className="px-3 py-2">My answer</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((rfq) => (
                  <tr key={rfq.id} className="border-t border-sand-200">
                    <td className="px-3 py-2 font-semibold text-primary-900">{rfq.reference}</td>
                    <td className="px-3 py-2 text-primary-700">
                      {rfq.localGovernmentName || '-'}
                    </td>
                    <td className="px-3 py-2 text-primary-700">{formatDate(rfq.closesOn)}</td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {rfq.quotationTotal === null ? '-' : formatCurrency(rfq.quotationTotal)}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {rfq.quotationStatus ? STATUS_TEXT[rfq.quotationStatus] || rfq.quotationStatus : 'Not sent'}
                    </td>
                    <td className="px-3 py-2 text-primary-700">
                      {STATUS_TEXT[rfq.status] || rfq.status}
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
                  {detail.localGovernmentName || 'Local government'} · closes{' '}
                  {formatDate(detail.closesOn)} · {STATUS_TEXT[detail.status] || detail.status}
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

            {detail.myQuotation ? (
              <p className="text-[11px] text-primary-600">
                Your quotation: {formatCurrency(detail.myQuotation.totalValue)} ·{' '}
                {STATUS_TEXT[detail.myQuotation.status] || detail.myQuotation.status} · sent{' '}
                {formatDateTime(detail.myQuotation.submittedAt)}
              </p>
            ) : null}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-2 py-2">Drug</th>
                    <th className="px-2 py-2 text-right">Asked</th>
                    <th className="px-2 py-2 text-right">Your quantity</th>
                    <th className="px-2 py-2 text-right">Your unit price</th>
                    <th className="px-2 py-2 text-right">Line value</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((item) => {
                    const quantity = Number(quantities[item.id] || 0);
                    const price = Number(prices[item.id] || 0);
                    return (
                      <tr key={item.id} className="border-t border-sand-200">
                        <td className="px-2 py-2">
                          <span className="block font-semibold text-primary-900">
                            {item.drugName}
                          </span>
                          <span className="block text-[10px] text-primary-500">
                            {[item.strength, item.unitOfMeasure].filter(Boolean).join(' · ')}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right text-primary-700">
                          {formatQuantity(item.quantity)}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {detail.isOpen ? (
                            <input
                              type="number"
                              min="0"
                              value={quantities[item.id] ?? ''}
                              onChange={(event) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [item.id]: event.target.value
                                }))
                              }
                              className="w-20 rounded-lg border border-sand-300 px-2 py-1 text-right text-xs"
                            />
                          ) : (
                            formatQuantity(quantity)
                          )}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {detail.isOpen ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={prices[item.id] ?? ''}
                              onChange={(event) =>
                                setPrices((current) => ({
                                  ...current,
                                  [item.id]: event.target.value
                                }))
                              }
                              className="w-24 rounded-lg border border-sand-300 px-2 py-1 text-right text-xs"
                            />
                          ) : (
                            formatCurrency(price)
                          )}
                        </td>
                        <td className="px-2 py-2 text-right font-semibold text-primary-900">
                          {formatCurrency(quantity * price)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {detail.isOpen ? (
              <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                <p className="text-xs font-bold text-primary-900">Your answer</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    label="Delivery days"
                    type="number"
                    value={deliveryDays}
                    onChange={(event) => setDeliveryDays(event.target.value)}
                    placeholder="For example: 7"
                  />
                  <Input
                    label="Delivery day (optional)"
                    type="date"
                    value={promisedDate}
                    onChange={(event) => setPromisedDate(event.target.value)}
                  />
                </div>
                <Input
                  label="Note (optional)"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="For example: the price holds for 30 days"
                />
                <Button size="sm" onClick={submit} loading={busy} disabled={!answered}>
                  Send quotation
                </Button>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </VendorShell>
  );
}
