import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw, Wallet } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as facilityAccountsService from '../../services/facilityAccounts.service.js';

const lateChip = (invoice) =>
  invoice.isOverdue
    ? { label: `${invoice.daysOverdue} day(s) late`, className: 'bg-maroon-50 text-maroon-600 border-maroon-100' }
    : { label: 'Not due yet', className: 'bg-sand-100 text-primary-700 border-sand-200' };

export default function FacilityAccountPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openInvoice, setOpenInvoice] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await facilityAccountsService.getMyAccount();
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'Your account could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleInvoice = async (invoice) => {
    if (openInvoice === invoice.id) {
      setOpenInvoice('');
      setDetail(null);
      return;
    }
    setOpenInvoice(invoice.id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const result = await facilityAccountsService.getMyInvoice(invoice.id);
      setDetail(result);
    } catch (detailError) {
      setError(detailError.message || 'That charge could not be opened.');
    } finally {
      setDetailLoading(false);
    }
  };

  const summary = data?.summary;
  const invoices = data?.invoices || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary-900">My account</h1>
          <p className="mt-1 text-sm text-primary-600">
            What this facility owes the local government for stock received from the LG store. Every
            delivery we confirm is charged at cost, and the LG office records payments.
          </p>
        </div>
        <div className="no-print">
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {loading && !data ? (
        <p className="py-10 text-center text-sm text-primary-500">Loading your account…</p>
      ) : null}

      {summary ? (
        <>
          <div className="surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Total owed
                </p>
                <p className="mt-1 text-2xl font-bold text-primary-900">
                  {formatCurrency(summary.totalOutstanding)}
                </p>
                <p className="mt-1 text-[11px] text-primary-500">
                  {summary.invoiceCount} charge(s) · as at {formatDate(data.asOf)}
                </p>
              </div>
              <span className="rounded-xl border border-leaf-200 bg-leaf-50 p-2 text-primary-700">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-sand-200 p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary-500">
                  Overdue
                </p>
                <p className="mt-1 text-sm font-bold text-maroon-600">{formatCurrency(summary.overdue)}</p>
                <p className="text-[10px] text-primary-500">
                  {summary.oldestDaysOverdue > 0 ? `oldest ${summary.oldestDaysOverdue} day(s)` : 'nothing late'}
                </p>
              </div>
              <div className="rounded-xl border border-sand-200 p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary-500">
                  Not due yet
                </p>
                <p className="mt-1 text-sm font-bold text-primary-900">{formatCurrency(summary.notDue)}</p>
                <p className="text-[10px] text-primary-500">{data.termDays} day term</p>
              </div>
            </div>
          </div>

          {invoices.length === 0 ? (
            <div className="surface p-6 text-center text-sm text-primary-500">
              Nothing has been charged to this facility yet.
            </div>
          ) : null}

          <div className="surface overflow-hidden">
            <div className="border-b border-sand-100 px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wide text-primary-600">
                Deliveries charged
              </p>
            </div>
            <div className="divide-y divide-sand-100">
              {invoices.map((invoice) => {
                const chip = lateChip(invoice);
                const isOpen = openInvoice === invoice.id;
                return (
                  <div key={invoice.id}>
                    <button
                      type="button"
                      onClick={() => toggleInvoice(invoice)}
                      className="flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-primary-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-primary-800">
                          {invoice.invoiceNumber}
                        </p>
                        <p className="text-[11px] text-primary-500">
                          {formatDate(invoice.issuedOn)} · due {formatDate(invoice.dueDate)} ·{' '}
                          {invoice.itemCount} item(s)
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-primary-900">
                          {formatCurrency(invoice.totalAmount)}
                        </p>
                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${chip.className}`}
                        >
                          {chip.label}
                        </span>
                      </div>
                      <span className="mt-1 shrink-0 text-primary-400">
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {isOpen ? (
                      <div className="border-t border-sand-100 bg-sand-50 px-3 py-2">
                        {detailLoading ? (
                          <p className="py-2 text-center text-[11px] text-primary-500">
                            Loading the items…
                          </p>
                        ) : null}
                        {detail && detail.id === invoice.id ? (
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="text-primary-500">
                                <th className="py-1 font-semibold">Drug</th>
                                <th className="py-1 font-semibold">Batch</th>
                                <th className="py-1 text-right font-semibold">Qty</th>
                                <th className="py-1 text-right font-semibold">Value</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.items.map((item) => (
                                <tr key={item.id} className="border-t border-sand-200">
                                  <td className="py-1 text-primary-800">
                                    {item.drugName}
                                    {item.unitOfMeasure ? ` (${item.unitOfMeasure})` : ''}
                                  </td>
                                  <td className="py-1 text-primary-600">{item.batchNumber}</td>
                                  <td className="py-1 text-right text-primary-700">
                                    {formatQuantity(item.quantity)}
                                  </td>
                                  <td className="py-1 text-right font-semibold text-primary-900">
                                    {formatCurrency(item.lineTotal)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
