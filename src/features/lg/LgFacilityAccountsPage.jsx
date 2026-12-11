import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, FileText, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LgShell from './LgShell.jsx';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as facilityAccountsService from '../../services/facilityAccounts.service.js';

const lateChip = (invoice) =>
  invoice.isOverdue
    ? { label: `${invoice.daysOverdue} day(s) late`, className: 'bg-maroon-50 text-maroon-600 border-maroon-100' }
    : { label: 'Not due yet', className: 'bg-sand-100 text-primary-700 border-sand-200' };

export default function LgFacilityAccountsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openCentre, setOpenCentre] = useState('');
  const [openInvoice, setOpenInvoice] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statementCentre, setStatementCentre] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await facilityAccountsService.getBalances();
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'Facility balances could not be loaded.');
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
      const result = await facilityAccountsService.getInvoice(invoice.id);
      setDetail(result);
    } catch (detailError) {
      setError(detailError.message || 'That charge could not be opened.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatement = async (centre) => {
    setStatementCentre(centre.centreId);
    setError('');
    try {
      const blob = await facilityAccountsService.getStatement(centre.centreId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `facility-account-${centre.code || centre.name}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (statementError) {
      setError(statementError.message || 'The statement could not be printed.');
    } finally {
      setStatementCentre('');
    }
  };

  const summary = data?.summary;
  const buckets = data?.buckets || [];
  const centres = data?.centres || [];

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Facility accounts</h1>
            <p className="mt-1 text-sm text-primary-600">
              What each healthcare centre owes the local government for stock it has received. A charge
              is raised automatically, at cost, when a facility confirms a delivery.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        {loading && !data ? (
          <p className="py-10 text-center text-sm text-primary-500">Loading facility balances…</p>
        ) : null}

        {summary ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Owed to LG
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">
                  {formatCurrency(summary.totalOutstanding)}
                </p>
                <p className="text-[11px] text-primary-500">{summary.invoiceCount} charge(s)</p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Overdue
                </p>
                <p className="mt-1 text-lg font-bold text-maroon-600">{formatCurrency(summary.overdue)}</p>
                <p className="text-[11px] text-primary-500">
                  {summary.oldestDaysOverdue > 0 ? `oldest ${summary.oldestDaysOverdue} day(s)` : 'nothing late'}
                </p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Not due yet
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">{formatCurrency(summary.notDue)}</p>
                <p className="text-[11px] text-primary-500">{data.termDays} day term</p>
              </div>
              <div className="surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Facilities owing
                </p>
                <p className="mt-1 text-lg font-bold text-primary-900">{summary.centreCount}</p>
                <p className="text-[11px] text-primary-500">as at {formatDate(data.asOf)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {buckets.map((bucket) => (
                <div key={bucket.key} className="surface p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-primary-500">
                    {bucket.label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-primary-900">{formatCurrency(bucket.amount)}</p>
                </div>
              ))}
            </div>

            {centres.length === 0 ? (
              <div className="surface p-6 text-center text-sm text-primary-500">
                No facility has been charged yet. Charges appear as soon as a centre confirms a delivery.
              </div>
            ) : null}

            <div className="space-y-2">
              {centres.map((centre) => {
                const isOpen = openCentre === centre.centreId;
                return (
                  <div key={centre.centreId} className="surface overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenCentre(isOpen ? '' : centre.centreId)}
                      className="flex w-full items-start justify-between gap-3 p-3 text-left transition hover:bg-primary-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-primary-900">{centre.name}</p>
                        <p className="text-[11px] text-primary-500">
                          {centre.code ? `${centre.code} · ` : ''}
                          {centre.invoiceCount} charge(s)
                          {centre.lastIssuedOn ? ` · last ${formatDate(centre.lastIssuedOn)}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-primary-900">{formatCurrency(centre.outstanding)}</p>
                        {centre.overdue > 0 ? (
                          <p className="text-[11px] font-semibold text-maroon-600">
                            {formatCurrency(centre.overdue)} late
                          </p>
                        ) : (
                          <p className="text-[11px] text-primary-500">nothing late</p>
                        )}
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
                      <div className="border-t border-sand-100 px-3 pb-3">
                        <div className="flex justify-end pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleStatement(centre)}
                            loading={statementCentre === centre.centreId}
                          >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            Statement PDF
                          </Button>
                        </div>

                        <div className="mt-2 divide-y divide-sand-100">
                          {centre.invoices.map((invoice) => {
                            const chip = lateChip(invoice);
                            const isInvoiceOpen = openInvoice === invoice.id;
                            return (
                              <div key={invoice.id}>
                                <button
                                  type="button"
                                  onClick={() => toggleInvoice(invoice)}
                                  className="flex w-full items-start justify-between gap-2 py-2 text-left"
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
                                </button>

                                {isInvoiceOpen ? (
                                  <div className="mb-2 rounded-xl border border-sand-100 bg-sand-50 p-2">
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
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </LgShell>
  );
}
