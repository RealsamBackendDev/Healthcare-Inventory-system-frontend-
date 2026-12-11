import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Printer } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const todayIso = () => new Date().toISOString().slice(0, 10);

const METHOD_LABELS = {
  transfer: 'Bank transfer',
  cash: 'Cash',
  pos: 'POS',
  cheque: 'Cheque'
};

const emptyPayment = () => ({
  amount: '',
  paidOn: todayIso(),
  method: 'transfer',
  reference: '',
  note: ''
});

export default function VendorInvoiceDetailPage() {
  const { invoiceId } = useParams();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_STOCK_MANAGE);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.getInvoice(invoiceId);
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'That invoice could not be opened.');
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    load();
  }, [load]);

  const [payment, setPayment] = useState(emptyPayment());
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [notice, setNotice] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [savingDue, setSavingDue] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState('');

  const invoice = data?.invoice;
  const items = data?.items || [];
  const payments = data?.payments || [];
  const paymentMethods = data?.paymentMethods || ['transfer', 'cash', 'pos', 'cheque'];
  const vendor = data?.vendor;

  useEffect(() => {
    if (invoice?.dueDate) {
      setDueDate(invoice.dueDate);
    }
  }, [invoice?.dueDate]);

  const handleReceipt = async (entry) => {
    setReceiptBusy(entry.id);
    setPaymentError('');
    try {
      const blob = await vendorPortalService.downloadPaymentReceipt(invoiceId, entry.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `receipt-${String(entry.id).slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setPaymentError(downloadError.message || 'The payment receipt could not be printed.');
    } finally {
      setReceiptBusy('');
    }
  };

  const handleRecordPayment = async () => {
    setPaymentError('');
    setNotice('');
    const amount = Number(payment.amount);
    if (!(amount > 0)) {
      setPaymentError('Enter the amount that was paid.');
      return;
    }
    setSavingPayment(true);
    try {
      const result = await vendorPortalService.recordInvoicePayment(invoiceId, {
        amount,
        paidOn: payment.paidOn || undefined,
        method: payment.method,
        reference: payment.reference || null,
        note: payment.note || null
      });
      setData(result);
      setPayment(emptyPayment());
      setNotice('Payment recorded.');
    } catch (saveError) {
      setPaymentError(saveError.message || 'That payment could not be recorded.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleVoidPayment = async (entry) => {
    const confirmed = window.confirm(
      `Remove the ${formatCurrency(entry.amount)} payment of ${formatDate(entry.paidOn)}? The balance goes back up.`
    );
    if (!confirmed) {
      return;
    }
    setPaymentError('');
    setNotice('');
    try {
      const result = await vendorPortalService.voidInvoicePayment(invoiceId, entry.id);
      setData(result);
      setNotice('Payment removed. The balance went back up.');
    } catch (voidError) {
      setPaymentError(voidError.message || 'That payment could not be removed.');
    }
  };

  const handleSaveDueDate = async () => {
    setPaymentError('');
    setNotice('');
    if (!dueDate) {
      setPaymentError('Pick a due date first.');
      return;
    }
    setSavingDue(true);
    try {
      const result = await vendorPortalService.updateInvoiceDueDate(invoiceId, dueDate);
      setData(result);
      setNotice('Due date saved.');
    } catch (dueError) {
      setPaymentError(dueError.message || 'The due date could not be saved.');
    } finally {
      setSavingDue(false);
    }
  };

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/vendor/invoices"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 hover:text-primary-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All invoices
          </Link>
          {invoice ? (
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print or save as PDF
            </Button>
          ) : null}
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {loading && !invoice ? (
          <p className="py-10 text-center text-sm text-primary-500">Loading the invoice…</p>
        ) : null}

        {invoice ? (
          <article className="rounded-2xl border border-sand-200 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sand-200 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-500">
                  {vendor?.vendorCode ? `${vendor.vendorCode} · ` : ''}Vendor
                </p>
                <p className="text-lg font-bold text-primary-900">
                  {vendor?.legalName || 'Your business'}
                </p>
                {vendor?.tradingName ? (
                  <p className="text-xs text-primary-600">{vendor.tradingName}</p>
                ) : null}
                {vendor?.address ? <p className="text-xs text-primary-600">{vendor.address}</p> : null}
                <p className="text-xs text-primary-600">
                  {[vendor?.contactPhone, vendor?.contactEmail].filter(Boolean).join(' · ')}
                </p>
                {vendor?.tin ? <p className="text-xs text-primary-500">TIN {vendor.tin}</p> : null}
              </div>
              <div className="text-right">
                <p className="text-sm font-bold uppercase tracking-wide text-primary-900">Invoice</p>
                <p className="text-sm font-semibold text-primary-800">{invoice.invoiceNumber}</p>
                <p className="text-xs text-primary-500">Date {formatDate(invoice.invoiceDate)}</p>
              </div>
            </div>

            <div className="grid gap-3 border-b border-sand-200 py-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Billed to
                </p>
                <p className="text-sm font-semibold text-primary-900">{invoice.clientName}</p>
                {invoice.clientPhone ? (
                  <p className="text-xs text-primary-600">{invoice.clientPhone}</p>
                ) : null}
                {invoice.clientAddress ? (
                  <p className="text-xs text-primary-600">{invoice.clientAddress}</p>
                ) : null}
                {invoice.localGovernmentName ? (
                  <p className="text-xs text-primary-600">
                    Supplied to {invoice.localGovernmentName}
                    {invoice.supplyDate ? ` on ${formatDate(invoice.supplyDate)}` : ''}
                  </p>
                ) : null}
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Items
                </p>
                <p className="text-sm font-semibold text-primary-900">
                  {formatQuantity(items.length)} drug line(s)
                </p>
                <p className="text-xs text-primary-500">Raised by {invoice.createdByName || '—'}</p>
              </div>
            </div>

            <ul className="mt-4 space-y-2 sm:hidden">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">{item.drugName}</p>
                      <p className="text-[11px] text-primary-500">
                        {[item.strength, item.dosageForm].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <p className="shrink-0 text-right text-sm font-bold text-primary-900">
                      {formatCurrency(item.lineTotal)}
                    </p>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div className="min-w-0">
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">Batch</dt>
                      <dd className="truncate text-primary-700">{item.batchNumber}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">Expiry</dt>
                      <dd className="text-primary-700">{formatDate(item.expiryDate)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">Quantity</dt>
                      <dd className="text-primary-700">{formatQuantity(item.quantity)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">Unit price</dt>
                      <dd className="text-primary-700">{formatCurrency(item.unitPrice)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="mt-4 hidden overflow-x-auto sm:block print:overflow-visible">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-sand-50 uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Drug</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Batch</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Expiry</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Qty</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Unit price</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <span className="block font-semibold text-primary-900">{item.drugName}</span>
                        <span className="block text-[11px] text-primary-500">
                          {[item.strength, item.dosageForm].filter(Boolean).join(' · ')}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-primary-700">{item.batchNumber}</td>
                      <td className="px-3 py-2 text-primary-700">{formatDate(item.expiryDate)}</td>
                      <td className="px-3 py-2 text-right text-primary-700">
                        {formatQuantity(item.quantity)}
                      </td>
                      <td className="px-3 py-2 text-right text-primary-700">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-primary-900">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid gap-3 border-t border-sand-200 pt-3 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Invoice total
                </p>
                <p className="text-lg font-bold text-primary-900">
                  {formatCurrency(invoice.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Paid
                </p>
                <p className="text-lg font-bold text-primary-900">
                  {formatCurrency(invoice.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Balance
                </p>
                <p
                  className={`text-lg font-bold ${
                    invoice.balance > 0.005 ? 'text-maroon-600' : 'text-primary-900'
                  }`}
                >
                  {formatCurrency(invoice.balance)}
                </p>
              </div>
            </div>

            <p className="mt-3 border-t border-sand-200 pt-3 text-xs text-primary-600">
              Payment due {invoice.dueDate ? formatDate(invoice.dueDate) : '—'}
              {invoice.isOverdue
                ? ` · ${invoice.daysOverdue} day(s) late`
                : invoice.balance > 0.005
                  ? ' · on time'
                  : ' · settled'}
            </p>

            {invoice.notes ? (
              <p className="mt-3 border-t border-sand-200 pt-3 text-xs text-primary-600">{invoice.notes}</p>
            ) : null}
          </article>
        ) : null}

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {paymentError ? <Alert tone="error">{paymentError}</Alert> : null}

        {invoice && canManage ? (
          <>
            <section className="no-print surface p-4">
              <p className="text-sm font-bold text-primary-900">Payment due date</p>
              <p className="mt-1 text-xs text-primary-500">
                New invoices default to {data?.defaultTermDays || 30} days. Move it if this customer
                agreed something different.
              </p>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="text-xs font-semibold text-primary-700">
                  <span className="mb-1 block">Due date</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                  />
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveDueDate}
                  loading={savingDue}
                  disabled={!dueDate || dueDate === invoice.dueDate}
                >
                  Save due date
                </Button>
              </div>
            </section>

            <section className="no-print surface p-4">
              <p className="text-sm font-bold text-primary-900">Record a payment</p>
              <p className="mt-1 text-xs text-primary-500">
                {invoice.balance > 0.005
                  ? `${formatCurrency(invoice.balance)} is still open on this invoice. Enter what reached your bank or hand.`
                  : 'This invoice is fully paid. Record another payment only if more money arrives by mistake.'}
              </p>

              {invoice.balance > 0.005 ? (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-primary-700">
                      <span className="mb-1 block">Amount received</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={payment.amount}
                        onChange={(event) =>
                          setPayment((current) => ({ ...current, amount: event.target.value }))
                        }
                        placeholder={String(invoice.balance)}
                        className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary-700">
                      <span className="mb-1 block">Date paid</span>
                      <input
                        type="date"
                        value={payment.paidOn}
                        onChange={(event) =>
                          setPayment((current) => ({ ...current, paidOn: event.target.value }))
                        }
                        className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary-700">
                      <span className="mb-1 block">How was it paid</span>
                      <select
                        value={payment.method}
                        onChange={(event) =>
                          setPayment((current) => ({ ...current, method: event.target.value }))
                        }
                        className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                      >
                        {paymentMethods.map((method) => (
                          <option key={method} value={method}>
                            {METHOD_LABELS[method] || method}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-primary-700">
                      <span className="mb-1 block">Transfer reference (optional)</span>
                      <input
                        type="text"
                        value={payment.reference}
                        onChange={(event) =>
                          setPayment((current) => ({ ...current, reference: event.target.value }))
                        }
                        placeholder="Bank narration or teller number"
                        className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-primary-700">
                    <span className="mb-1 block">Note (optional)</span>
                    <input
                      type="text"
                      value={payment.note}
                      onChange={(event) =>
                        setPayment((current) => ({ ...current, note: event.target.value }))
                      }
                      placeholder="Anything worth remembering about this payment"
                      className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                    />
                  </label>
                  <Button size="sm" onClick={handleRecordPayment} loading={savingPayment}>
                    Record payment
                  </Button>
                </div>
              ) : null}
            </section>
          </>
        ) : null}

        {invoice && payments.length > 0 ? (
          <section className="surface p-4">
            <p className="text-sm font-bold text-primary-900">Payments on this invoice</p>
            <ul className="mt-3 space-y-2">
              {payments.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-primary-900">
                        {formatCurrency(entry.amount)}
                      </p>
                      <p className="text-[11px] text-primary-600">
                        {formatDate(entry.paidOn)} · {METHOD_LABELS[entry.method] || entry.method}
                      </p>
                      {entry.reference ? (
                        <p className="text-[11px] text-primary-500">Ref {entry.reference}</p>
                      ) : null}
                      {entry.note ? (
                        <p className="text-[11px] text-primary-500">{entry.note}</p>
                      ) : null}
                      <p className="mt-0.5 text-[11px] text-primary-400">
                        Recorded by {entry.recordedByName || '—'}
                      </p>
                    </div>
                    <div className="no-print flex shrink-0 flex-col items-end gap-1">
                      {entry.isVoided ? (
                        <span className="rounded-full border border-sand-200 bg-sand-100 px-2 py-0.5 text-[11px] font-semibold text-primary-600">
                          Removed
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleReceipt(entry)}
                        disabled={receiptBusy === entry.id}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 disabled:opacity-50"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {receiptBusy === entry.id ? 'Printing…' : 'Receipt'}
                      </button>
                      {!entry.isVoided && canManage ? (
                        <button
                          type="button"
                          onClick={() => handleVoidPayment(entry)}
                          className="text-xs font-semibold text-maroon-600"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {entry.isVoided && entry.voidReason ? (
                    <p className="mt-1 text-[11px] text-primary-500">
                      Removed by {entry.voidedByName || '—'}: {entry.voidReason}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </VendorShell>
  );
}
