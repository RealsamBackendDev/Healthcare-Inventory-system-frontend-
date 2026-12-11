import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw, Wallet } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

export default function VendorInvoicesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_STOCK_MANAGE);
  const [invoices, setInvoices] = useState([]);
  const [years, setYears] = useState([]);
  const [year, setYear] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listInvoices({ year, pageSize: 100 });
      setInvoices(result?.items || []);
      setYears(result?.years || []);
    } catch (loadError) {
      setError(loadError.message || 'Your invoices could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleTotal = invoices.reduce((total, invoice) => total + Number(invoice.totalAmount || 0), 0);

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Invoices</h1>
            <p className="mt-1 text-sm text-primary-600">
              Pick the logistician you supplied and the dates, choose the supply day, then save the invoice
              from that stock. Any past year stays available, so you can print an old invoice again.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/vendor/balances">
              <Button variant="outline" size="sm">
                <Wallet className="h-4 w-4" aria-hidden="true" />
                Balances
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Link to="/vendor/invoices/new">
                <Button size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Make an invoice
                </Button>
              </Link>
            ) : null}
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="surface p-4">
          <label className="block max-w-xs">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
              Year
            </span>
            <select
              className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
              value={year}
              onChange={(event) => setYear(event.target.value)}
            >
              <option value="all">All years</option>
              {years.map((entry) => (
                <option key={entry} value={String(entry)}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-primary-500">
            {loading
              ? 'Loading invoices…'
              : `${invoices.length} invoice(s) · ${formatCurrency(visibleTotal)}`}
          </p>
        </div>

        {!loading && invoices.length === 0 ? (
          <div className="surface px-4 py-12 text-center">
            <p className="text-sm font-semibold text-primary-800">No invoice for this year</p>
            <p className="mt-1 text-xs text-primary-500">
              Make an invoice, or pick All years to see everything you have ever issued.
            </p>
          </div>
        ) : null}

        <div className="space-y-2">
          {invoices.map((invoice) => (
            <div key={invoice.id} className="rounded-2xl border border-sand-200 bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-primary-900">{invoice.invoiceNumber}</p>
                  <p className="truncate text-xs text-primary-600">{invoice.clientName}</p>
                  <p className="mt-0.5 text-[11px] text-primary-500">
                    {formatDate(invoice.invoiceDate)} · {invoice.itemCount} item(s)
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold text-primary-900">{formatCurrency(invoice.totalAmount)}</p>
                  {invoice.balance > 0.005 ? (
                    <p
                      className={`text-[11px] font-semibold ${
                        invoice.isOverdue ? 'text-maroon-600' : 'text-primary-500'
                      }`}
                    >
                      {formatCurrency(invoice.balance)} left
                      {invoice.isOverdue ? ` · ${invoice.daysOverdue} day(s) late` : ''}
                    </p>
                  ) : (
                    <p className="text-[11px] text-primary-500">Paid</p>
                  )}
                  <Link
                    to={`/vendor/invoices/${invoice.id}`}
                    className="mt-1 inline-block text-xs font-semibold text-maroon-600"
                  >
                    Open invoice
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </VendorShell>
  );
}
