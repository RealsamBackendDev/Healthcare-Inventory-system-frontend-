import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileText, Printer } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const isoOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

const today = () => isoOf(new Date());

const daysAgo = (count) => {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return isoOf(date);
};

let lineSeed = 0;

export default function VendorInvoiceNewPage() {
  const [searchParams] = useSearchParams();
  const prefillLocalGovernmentId = searchParams.get('localGovernmentId') || '';
  const prefillDate = searchParams.get('date') || '';
  const prefilled = useRef(false);

  const [localGovernments, setLocalGovernments] = useState([]);
  const [filter, setFilter] = useState('');
  const [localGovernmentId, setLocalGovernmentId] = useState('');
  const [fromDate, setFromDate] = useState(daysAgo(30));
  const [toDate, setToDate] = useState(today());
  const [days, setDays] = useState([]);
  const [report, setReport] = useState(null);
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({
    invoiceDate: today(),
    notes: ''
  });
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingDays, setLoadingDays] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issued, setIssued] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    vendorPortalService
      .listLogisticians()
      .then((result) => {
        if (active) {
          setLocalGovernments(result?.items || []);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The list of local governments could not be loaded.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingOptions(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleLocalGovernments = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) {
      return localGovernments;
    }
    return localGovernments.filter((entry) => entry.name.toLowerCase().includes(needle));
  }, [localGovernments, filter]);

  const loadDay = useCallback(
    async (day, lgId) => {
      const chosenLocalGovernmentId = lgId || localGovernmentId;
      setError('');
      setIssued(null);
      setLoadingReport(true);
      try {
        const result = await vendorPortalService.getSupplyReport({
          localGovernmentId: chosenLocalGovernmentId,
          date: day.date
        });
        setReport(result);
        setItems(
          (result?.items || []).map((item) => ({
            ...item,
            key: `line-${Date.now()}-${lineSeed++}`
          }))
        );
        setForm((current) => ({ ...current, invoiceDate: day.date }));
        if (!result?.items?.length) {
          setNotice('Nothing was supplied on that day. Pick another day from the list.');
        } else if (result?.existingInvoice) {
          setNotice(
            `${result.existingInvoice.invoiceNumber} is already raised for that day. Printing only gives you a copy.`
          );
        } else {
          setNotice(`Supply report for ${formatDate(day.date)} loaded. Check the table below, then print the invoice.`);
        }
      } catch (loadError) {
        setReport(null);
        setItems([]);
        setError(loadError.message || 'The supplies for that day could not be loaded.');
      } finally {
        setLoadingReport(false);
      }
    },
    [localGovernmentId]
  );

  const findSupplies = useCallback(
    async (givenLocalGovernmentId, givenFrom, givenTo) => {
      const chosenLocalGovernmentId = givenLocalGovernmentId || localGovernmentId;
      const start = givenFrom || fromDate;
      const end = givenTo || toDate;

      setError('');
      setNotice('');
      setDays([]);
      setReport(null);
      setItems([]);
      setIssued(null);

      if (!chosenLocalGovernmentId) {
        setError('Pick the local government you supplied first.');
        return;
      }
      if (!start || !end) {
        setError('Pick the dates you want to search.');
        return;
      }
      if (start > end) {
        setError('The first date is after the second date. Swap them and search again.');
        return;
      }

      setLoadingDays(true);
      try {
        const result = await vendorPortalService.listSupplyDays({
          localGovernmentId: chosenLocalGovernmentId,
          from: start,
          to: end
        });
        const found = result?.items || [];
        setDays(found);
        if (found.length === 0) {
          setNotice('Nothing was supplied to that local government between those dates.');
        } else if (found.length === 1) {
          await loadDay(found[0], chosenLocalGovernmentId);
        } else {
          setNotice(`${found.length} supply days found. Pick the day you want to invoice.`);
        }
      } catch (searchError) {
        setError(searchError.message || 'The supplies could not be searched.');
      } finally {
        setLoadingDays(false);
      }
    },
    [localGovernmentId, fromDate, toDate, loadDay]
  );

  useEffect(() => {
    if (loadingOptions || prefilled.current || !prefillLocalGovernmentId) {
      return;
    }
    prefilled.current = true;
    const day = prefillDate || today();
    setLocalGovernmentId(prefillLocalGovernmentId);
    setFromDate(day);
    setToDate(day);
    findSupplies(prefillLocalGovernmentId, day, day);
  }, [loadingOptions, prefillLocalGovernmentId, prefillDate, findSupplies]);

  const total = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
        0
      ),
    [items]
  );

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [items]
  );

  const printInvoice = () => {
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const invoiceNumber = issued?.invoiceNumber || report?.existingInvoice?.invoiceNumber || '';

  const handlePrintInvoice = async (event) => {
    event.preventDefault();
    setError('');

    if (!report) {
      setError('Pick a supply day from the list first, then the invoice is built from it.');
      return;
    }
    if (items.length === 0) {
      setError('There is nothing on this invoice. Pick another supply day.');
      return;
    }
    if (issued || report.existingInvoice) {
      printInvoice();
      return;
    }

    setSaving(true);
    try {
      const result = await vendorPortalService.createSupplyInvoice({
        localGovernmentId: report.localGovernment.id,
        supplyDate: report.supplyDate,
        clientName: report.localGovernment.name,
        invoiceDate: form.invoiceDate || report.supplyDate,
        notes: form.notes.trim() || null,
        items: items.map((item) => ({
          vendorStockId: item.vendorStockId || null,
          drugName: item.drugName,
          strength: item.strength || null,
          dosageForm: item.dosageForm || null,
          unitOfMeasure: item.unitOfMeasure || null,
          batchNumber: item.batchNumber || null,
          expiryDate: item.expiryDate ? String(item.expiryDate).slice(0, 10) : null,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice)
        }))
      });
      setIssued(result.invoice);
      setNotice(`${result.invoice.invoiceNumber} is ready. Use Print / Download to keep a copy.`);
      printInvoice();
    } catch (saveError) {
      const firstDetail = Array.isArray(saveError.details) ? saveError.details[0] : null;
      const detail = firstDetail?.message ? ` (${firstDetail.message})` : '';
      setError(`${saveError.message || 'The invoice could not be saved.'}${detail}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <VendorShell>
      <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <Link
              to="/vendor/invoices"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 hover:text-primary-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              All invoices
            </Link>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-primary-900">Make an invoice</h1>
            <p className="mt-1 text-sm text-primary-600">
              Pick the logistician and the dates you supplied. Every day with stock shows up, you pick
              the one to invoice, and its invoice table opens right below.
            </p>
          </div>
        </div>

        <div className="print:hidden">
          {error ? <Alert tone="error">{error}</Alert> : null}
          {notice ? <Alert tone="info">{notice}</Alert> : null}
        </div>

        <section className="surface p-4 sm:p-5 print:hidden">
          <h2 className="text-sm font-bold text-primary-900">Who you supplied</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                Find local government
              </span>
              <Input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Type a name to shorten the list"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                Local government supplied
              </span>
              <select
                className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                value={localGovernmentId}
                onChange={(event) => {
                  setLocalGovernmentId(event.target.value);
                  setDays([]);
                  setReport(null);
                  setItems([]);
                  setNotice('');
                }}
                disabled={loadingOptions}
              >
                <option value="">
                  {loadingOptions ? 'Loading local governments…' : 'Choose the local government'}
                </option>
                {visibleLocalGovernments.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Supplied from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
            />
            <Input
              label="Supplied up to"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
            />
            <div className="flex items-end sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => findSupplies()}
                loading={loadingDays || loadingReport}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Search supplies
              </Button>
            </div>
            <Input
              label="Invoice date"
              name="invoiceDate"
              type="date"
              value={form.invoiceDate}
              onChange={(event) =>
                setForm((current) => ({ ...current, invoiceDate: event.target.value }))
              }
              hint="A past date is allowed"
            />
            <Input
              label="Notes on the invoice"
              name="notes"
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              placeholder="Optional, for example payment terms"
            />
          </div>
        </section>

        {days.length > 0 ? (
          <section className="surface p-4 sm:p-5 print:hidden">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-primary-900">Supplies found</h2>
              <span className="text-xs text-primary-500">{days.length} day(s)</span>
            </div>
            <div className="mt-3 space-y-2">
              {days.map((day) => {
                const active = report?.supplyDate === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => loadDay(day)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      active ? 'border-maroon-300 bg-maroon-50/50' : 'border-sand-200 hover:bg-sand-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-primary-900">{formatDate(day.date)}</p>
                        <p className="text-xs text-primary-600">
                          {formatQuantity(day.totalQuantity)} units · {day.itemCount} line(s)
                        </p>
                        <p className="text-[11px] text-primary-500">
                          {day.invoiceNumber
                            ? `Invoice ${day.invoiceNumber} already raised`
                            : 'No invoice yet'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-primary-900">
                          {formatCurrency(day.totalValue)}
                        </p>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-maroon-600">
                          {active ? 'Open' : 'Pick'}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {!report ? (
          <section className="surface p-4 sm:p-5 print:hidden">
            <h2 className="text-sm font-bold text-primary-900">Invoice</h2>
            <p className="mt-3 rounded-2xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
              Search the dates above and pick a supply day. The invoice table opens here.
            </p>
          </section>
        ) : null}

        {report ? (
          <article
            className="rounded-2xl border border-sand-200 bg-white p-4 sm:p-6 print:block"
          >
            <header className="flex flex-col gap-3 border-b border-sand-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-base font-bold tracking-tight text-primary-900">
                  {report.localGovernment.name}
                </p>
                <p className="text-xs text-primary-600">
                  {report.localGovernment.code ? `${report.localGovernment.code} · ` : ''}
                  Local government
                </p>
                <p className="mt-1 text-xs text-primary-500">
                  Stock supplied on {formatDate(report.supplyDate)}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-bold uppercase tracking-[0.14em] text-maroon-600">
                  Supply invoice
                </p>
                <p className="mt-1 text-sm font-semibold text-primary-900">
                  {invoiceNumber || 'Number is issued when you print'}
                </p>
                <p className="text-xs text-primary-500">
                  Invoice date {formatDate(form.invoiceDate || report.supplyDate)}
                </p>
              </div>
            </header>

            {items.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
                No drug on this invoice. Pick another supply day.
              </p>
            ) : null}

            <ul className="mt-4 space-y-2 sm:hidden">
              {items.map((item) => (
                <li key={item.key} className="rounded-xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">{item.drugName}</p>
                      <p className="text-[11px] text-primary-600">
                        {[item.strength, item.dosageForm].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                    <p className="shrink-0 text-right text-sm font-bold text-primary-900">
                      {formatCurrency(item.lineTotal)}
                    </p>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div className="min-w-0">
                      <dt className="font-semibold uppercase tracking-wide text-primary-500">Batch</dt>
                      <dd className="truncate text-primary-700">{item.batchNumber || '—'}</dd>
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
                        Unit price
                      </dt>
                      <dd className="text-primary-700">{formatCurrency(item.unitPrice)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="mt-4 hidden overflow-x-auto sm:block print:block print:overflow-visible">
              <table className="min-w-full text-left text-xs">
                <thead className="border-y border-sand-200 bg-sand-50 uppercase tracking-wide text-primary-500">
                  <tr>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Drug
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Strength
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Dosage form
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Batch
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Expiry
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">
                      Qty
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">
                      Unit price
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">
                      Line total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {items.map((item) => (
                    <tr key={item.key}>
                      <td className="px-2 py-2 font-semibold text-primary-900">{item.drugName}</td>
                      <td className="px-2 py-2 text-primary-700">{item.strength || '—'}</td>
                      <td className="px-2 py-2 text-primary-700">{item.dosageForm || '—'}</td>
                      <td className="px-2 py-2 text-primary-700">{item.batchNumber || '—'}</td>
                      <td className="whitespace-nowrap px-2 py-2 text-primary-700">
                        {formatDate(item.expiryDate)}
                      </td>
                      <td className="px-2 py-2 text-right text-primary-700">
                        {formatQuantity(item.quantity)}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap text-primary-700">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap font-semibold text-primary-900">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col items-end gap-1 border-t border-sand-200 pt-3">
              <p className="text-sm font-bold text-primary-900">
                Invoice total: {formatCurrency(total)}
              </p>
              <p className="text-[11px] text-primary-500">
                {formatQuantity(totalQuantity)} units on this invoice
              </p>
            </div>

            {form.notes.trim() ? (
              <div className="mt-3 rounded-xl bg-sand-50 px-3 py-2 text-xs text-primary-700">
                <p className="font-semibold uppercase tracking-wide text-primary-500">Notes</p>
                <p className="mt-1 whitespace-pre-line">{form.notes}</p>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2 print:hidden">
              <Button
                type="button"
                onClick={handlePrintInvoice}
                loading={saving}
                disabled={items.length === 0}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print / Download invoice
              </Button>
            </div>
          </article>
        ) : null}
      </form>
    </VendorShell>
  );
}
