import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

export default function VendorGrnDetailPage() {
  const { grnId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.getGrn(grnId);
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'That GRN could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [grnId]);

  useEffect(() => {
    load();
  }, [load]);

  const grn = data?.grn;
  const items = data?.items || [];
  const vendor = data?.vendor;
  const difference =
    grn && grn.paperInvoiceTotal !== null
      ? Math.round((Number(grn.paperInvoiceTotal) - Number(grn.totalAmount)) * 100) / 100
      : null;

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/vendor/grn"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 hover:text-primary-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              All GRNs
            </Link>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-primary-900">
              {grn ? grn.grnNumber : 'GRN'}
            </h1>
            <p className="mt-1 text-sm text-primary-600">
              Print this invoice or save it as a PDF to keep with the hardcopy.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => window.print()} disabled={!grn}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / Save as PDF
            </Button>
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        {loading && !grn ? (
          <p className="py-10 text-center text-sm text-primary-500">Loading the GRN…</p>
        ) : null}

        {grn ? (
          <article className="rounded-2xl border border-sand-200 bg-white p-4 sm:p-6">
            <header className="flex flex-col gap-3 border-b border-sand-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-base font-bold tracking-tight text-primary-900">
                  {vendor?.legalName || 'Vendor'}
                </p>
                {vendor?.tradingName ? (
                  <p className="text-xs text-primary-600">{vendor.tradingName}</p>
                ) : null}
                {vendor?.address ? <p className="mt-1 text-xs text-primary-500">{vendor.address}</p> : null}
                <p className="mt-1 text-xs text-primary-500">
                  {vendor?.vendorCode ? `${vendor.vendorCode}` : ''}
                  {vendor?.tin ? ` · TIN ${vendor.tin}` : ''}
                </p>
                {vendor?.contactPhone ? (
                  <p className="text-xs text-primary-500">{vendor.contactPhone}</p>
                ) : null}
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-bold uppercase tracking-[0.14em] text-maroon-600">
                  Goods received note
                </p>
                <p className="mt-1 text-sm font-semibold text-primary-900">{grn.grnNumber}</p>
                <p className="text-xs text-primary-500">Received {formatDate(grn.receivedDate)}</p>
              </div>
            </header>

            <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold uppercase tracking-wide text-primary-500">Supplier</dt>
                <dd className="mt-0.5 text-sm font-semibold text-primary-900">{grn.supplierName}</dd>
                {grn.supplierInvoiceNumber ? (
                  <dd className="text-primary-600">Invoice no. {grn.supplierInvoiceNumber}</dd>
                ) : null}
                {grn.supplierInvoiceDate ? (
                  <dd className="text-primary-600">Invoice date {formatDate(grn.supplierInvoiceDate)}</dd>
                ) : null}
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-wide text-primary-500">Received into</dt>
                <dd className="mt-0.5 text-primary-700">Your stock list</dd>
                {grn.createdByName ? (
                  <dd className="text-primary-600">Recorded by {grn.createdByName}</dd>
                ) : null}
              </div>
            </dl>

            <ul className="mt-4 space-y-2 sm:hidden">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">{item.brandName}</p>
                      {item.genericName ? (
                        <p className="text-[11px] text-primary-500">{item.genericName}</p>
                      ) : null}
                      <p className="mt-0.5 text-[11px] text-primary-600">
                        {item.strength || '—'} · {item.dosageForm}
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
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">
                        Purchase price
                      </dt>
                      <dd className="text-primary-700">{formatCurrency(item.purchasePrice)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="mt-4 hidden overflow-x-auto sm:block print:overflow-visible">
              <table className="min-w-full text-left text-xs">
                <thead className="border-y border-sand-200 bg-sand-50 uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-2 py-2 font-semibold">Drug</th>
                    <th scope="col" className="px-2 py-2 font-semibold">Strength</th>
                    <th scope="col" className="px-2 py-2 font-semibold">Dosage form</th>
                    <th scope="col" className="px-2 py-2 font-semibold">Batch</th>
                    <th scope="col" className="px-2 py-2 font-semibold">Expiry</th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">Qty</th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">Purchase price</th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-2 py-2">
                        <span className="block font-semibold text-primary-900">{item.brandName}</span>
                        {item.genericName ? (
                          <span className="block text-[11px] text-primary-500">{item.genericName}</span>
                        ) : null}
                      </td>
                      <td className="px-2 py-2 text-primary-700">{item.strength || '—'}</td>
                      <td className="px-2 py-2 text-primary-700">{item.dosageForm}</td>
                      <td className="px-2 py-2 text-primary-700">{item.batchNumber}</td>
                      <td className="px-2 py-2 whitespace-nowrap text-primary-700">
                        {formatDate(item.expiryDate)}
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatQuantity(item.quantity)}
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatCurrency(item.purchasePrice)}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-primary-900">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col items-end gap-1 border-t border-sand-200 pt-3">
              <p className="text-sm font-bold text-primary-900">
                Total purchase value: {formatCurrency(grn.totalAmount)}
              </p>
              {grn.paperInvoiceTotal !== null ? (
                <>
                  <p className="text-xs text-primary-600">
                    Hardcopy invoice total: {formatCurrency(grn.paperInvoiceTotal)}
                  </p>
                  <p
                    className={`text-xs font-semibold ${
                      difference === 0 ? 'text-leaf-700' : 'text-maroon-600'
                    }`}
                  >
                    {difference === 0
                      ? 'The GRN matches the hardcopy invoice.'
                      : `Different by ${formatCurrency(Math.abs(difference))}.`}
                  </p>
                </>
              ) : null}
              <p className="text-[11px] text-primary-400">
                {formatQuantity(items.length)} line(s) · purchase prices are for your records only
              </p>
            </div>

            {grn.notes ? (
              <div className="mt-4 rounded-xl bg-sand-50 px-3 py-2 text-xs text-primary-700">
                <p className="font-semibold uppercase tracking-wide text-primary-500">Notes</p>
                <p className="mt-1 whitespace-pre-line">{grn.notes}</p>
              </div>
            ) : null}
          </article>
        ) : null}
      </div>
    </VendorShell>
  );
}
