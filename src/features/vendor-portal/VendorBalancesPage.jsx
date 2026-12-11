import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, FileText, Printer, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const invoiceChip = (invoice) => {
  if (invoice.isOverdue) {
    return { label: `${invoice.daysOverdue} day(s) late`, className: 'bg-maroon-50 text-maroon-600 border-maroon-100' };
  }
  if (invoice.paymentStatus === 'paid') {
    return { label: 'Paid', className: 'bg-leaf-50 text-primary-700 border-leaf-200' };
  }
  if (invoice.paymentStatus === 'part') {
    return { label: 'Part paid', className: 'bg-sand-100 text-primary-700 border-sand-200' };
  }
  return { label: 'Not paid', className: 'bg-sand-100 text-primary-700 border-sand-200' };
};

export default function VendorBalancesPage() {
  const { vendor, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openKey, setOpenKey] = useState('');
  const [statementBusy, setStatementBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.getBalances();
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'Your balances could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatement = async () => {
    setStatementBusy(true);
    setError('');
    try {
      const blob = await vendorPortalService.downloadStatement();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `statement-${data?.asOf || 'today'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message || 'The statement could not be printed.');
    } finally {
      setStatementBusy(false);
    }
  };

  const summary = data?.summary;
  const buckets = data?.buckets || [];
  const customers = data?.customers || [];
  const owing = customers.filter((customer) => customer.outstanding > 0);

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Balances</h1>
            <p className="mt-1 text-sm text-primary-600">
              What has been billed, what has been paid, and what is still owed to you. Record a
              transfer, cash or POS payment against an invoice, and print the list for the
              programme office when a payment is late.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => window.print()} disabled={!data}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print report
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleStatement}
              loading={statementBusy}
              disabled={!data}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Statement PDF
            </Button>
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="hidden print:block">
          <p className="text-lg font-bold text-primary-900">{vendor?.legalName || 'Vendor'}</p>
          <p className="text-sm text-primary-700">
            Outstanding payments report · {data?.asOf ? formatDate(data.asOf) : ''}
          </p>
          <p className="mt-1 text-xs text-primary-600">
            Prepared for the local government and programme office. Oldest unpaid first.
          </p>
        </div>

        {loading && !data ? (
          <p className="py-10 text-center text-sm text-primary-500">Loading your balances…</p>
        ) : null}

        {summary ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Outstanding
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">
                  {formatCurrency(summary.outstanding)}
                </p>
                <p className="text-[11px] text-primary-500">{summary.invoiceCount} open invoice(s)</p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Overdue
                </p>
                <p className="mt-1 text-lg font-bold text-maroon-600">
                  {formatCurrency(summary.overdue)}
                </p>
                <p className="text-[11px] text-primary-500">Past the due date</p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Due in 7 days
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">
                  {formatCurrency(summary.dueSoon)}
                </p>
                <p className="text-[11px] text-primary-500">Not late yet</p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Supplied, not invoiced
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">
                  {formatCurrency(summary.unbilledValue)}
                </p>
                <p className="text-[11px] text-primary-500">
                  {summary.unbilledDays} supply day(s) without an invoice
                </p>
              </div>
            </div>

            <div className="surface p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-primary-900">How late the money is</p>
                <p className="text-[11px] text-primary-500">
                  Billed {formatCurrency(summary.billed)} · Paid {formatCurrency(summary.paid)}
                </p>
              </div>
              <ul className="mt-3 space-y-2">
                {buckets.map((bucket) => {
                  const share = summary.outstanding > 0 ? (bucket.amount / summary.outstanding) * 100 : 0;
                  return (
                    <li key={bucket.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-primary-700">{bucket.label}</span>
                        <span className="text-primary-800">{formatCurrency(bucket.amount)}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-sand-100">
                        <div
                          className="h-full rounded-full bg-maroon-500"
                          style={{ width: `${Math.min(100, Math.max(share, bucket.amount > 0 ? 3 : 0))}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-primary-900">
                By customer {owing.length > 0 ? `· ${owing.length} owing` : ''}
              </p>

              {customers.length === 0 ? (
                <div className="surface px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-primary-800">Nothing billed yet</p>
                  <p className="mt-1 text-xs text-primary-500">
                    Make an invoice from a supply day and it will show up here.
                  </p>
                </div>
              ) : null}

              {customers.map((customer) => {
                const open = openKey === customer.key;
                return (
                  <div key={customer.key} className="rounded-2xl border border-sand-200 bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenKey(open ? '' : customer.key)}
                      className="flex w-full items-start justify-between gap-3 p-3 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-primary-900">{customer.name}</p>
                        <p className="mt-0.5 text-[11px] text-primary-500">
                          {customer.code ? `${customer.code} · ` : ''}
                          {customer.invoiceCount} invoice(s) · billed {formatCurrency(customer.billed)} ·
                          paid {formatCurrency(customer.paid)}
                        </p>
                        {customer.oldestOverdueDays > 0 ? (
                          <span className="mt-1 inline-flex items-center rounded-full border border-maroon-100 bg-maroon-50 px-2 py-0.5 text-[11px] font-semibold text-maroon-600">
                            {customer.oldestOverdueDays} day(s) overdue
                          </span>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-primary-900">
                          {formatCurrency(customer.outstanding)}
                        </p>
                        <p className="text-[11px] text-primary-500">outstanding</p>
                        <span className="no-print mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-maroon-600">
                          {open ? 'Hide' : 'Invoices'}
                          {open ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                      </div>
                    </button>

                    <div className={open ? 'border-t border-sand-200 p-3' : 'hidden print:block print:border-t print:border-sand-200 print:p-3'}>
                      <ul className="space-y-2">
                        {customer.invoices.map((invoice) => {
                          const chip = invoiceChip(invoice);
                          return (
                            <li
                              key={invoice.id}
                              className="rounded-xl border border-sand-200 p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-primary-900">
                                    {invoice.invoiceNumber}
                                  </p>
                                  <p className="text-[11px] text-primary-500">
                                    {formatDate(invoice.invoiceDate)} · due{' '}
                                    {invoice.dueDate ? formatDate(invoice.dueDate) : '—'}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${chip.className}`}
                                >
                                  {chip.label}
                                </span>
                              </div>
                              <dl className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-primary-500">
                                    Total
                                  </dt>
                                  <dd className="text-primary-800">{formatCurrency(invoice.totalAmount)}</dd>
                                </div>
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-primary-500">
                                    Paid
                                  </dt>
                                  <dd className="text-primary-800">{formatCurrency(invoice.paidAmount)}</dd>
                                </div>
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-primary-500">
                                    Balance
                                  </dt>
                                  <dd className="font-bold text-primary-900">
                                    {formatCurrency(invoice.balance)}
                                  </dd>
                                </div>
                              </dl>
                              <Link
                                to={`/vendor/invoices/${invoice.id}`}
                                className="no-print mt-2 inline-block text-xs font-semibold text-maroon-600"
                              >
                                Record payment or open invoice
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden border-t border-sand-300 pt-6 print:block">
              <p className="text-xs text-primary-700">
                Total outstanding: <strong>{formatCurrency(summary.outstanding)}</strong> · Overdue:{' '}
                <strong>{formatCurrency(summary.overdue)}</strong>
              </p>
              <div className="mt-8 grid grid-cols-2 gap-8 text-xs text-primary-700">
                <div>
                  <p className="border-t border-primary-400 pt-1">Prepared by ({user?.fullName || 'Vendor'})</p>
                </div>
                <div>
                  <p className="border-t border-primary-400 pt-1">Received by (LG / programme office)</p>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </VendorShell>
  );
}
