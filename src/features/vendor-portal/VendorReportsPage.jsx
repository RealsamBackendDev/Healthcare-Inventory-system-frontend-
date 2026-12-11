import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import * as vendorPortalService from '../../services/vendorPortal.service.js';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';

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

const presets = [
  { label: '30 days', from: () => daysAgo(30) },
  { label: '90 days', from: () => daysAgo(90) },
  { label: 'This year', from: () => `${new Date().getFullYear()}-01-01` }
];

const expiryWindows = [30, 60, 90, 180, 365];

const reportTabs = [
  { value: 'stock', label: 'Stock on hand' },
  { value: 'supplies', label: 'Sent out' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'expiring', label: 'Expiring' },
  { value: 'buyers', label: 'By local government' },
  { value: 'drugs', label: 'By drug' }
];

const monthLabel = (month) => {
  const date = new Date(`${month}-01T00:00:00`);
  return date.toLocaleDateString('en-GB', { month: 'short' });
};

const formatCell = (column, value) => {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (column.format === 'currency') {
    return formatCurrency(Number(value));
  }
  if (column.format === 'quantity') {
    return formatQuantity(Number(value));
  }
  if (column.format === 'date') {
    return formatDate(value);
  }
  return String(value);
};

const csvCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const pieColors = ['#1c6b47', '#b45309', '#9f1239', '#1d4ed8', '#0f766e', '#6d28d9'];

const DonutChart = ({ items, total, emptyLabel }) => {
  if (!items.length || !(total > 0)) {
    return (
      <p className="mt-3 rounded-xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
        {emptyLabel}
      </p>
    );
  }

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 100 100" className="h-40 w-40 shrink-0" role="img" aria-label="Share of value">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#f4f0e8" strokeWidth="16" />
        {items.map((item, index) => {
          const fraction = item.value / total;
          const dash = fraction * circumference;
          const slice = (
            <circle
              key={item.label}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={pieColors[index % pieColors.length]}
              strokeWidth="16"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 50 50)"
            />
          );
          offset += dash;
          return slice;
        })}
      </svg>

      <ul className="w-full min-w-0 space-y-2">
        {items.map((item, index) => {
          const percent = total > 0 ? Math.round((item.value / total) * 1000) / 10 : 0;
          return (
            <li key={item.label} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: pieColors[index % pieColors.length] }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-primary-900">
                {item.label}
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-primary-500">{percent}%</span>
              <span className="w-24 shrink-0 text-right text-[11px] font-bold text-primary-900">
                {formatCurrency(item.value)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default function VendorReportsPage() {
  const [from, setFrom] = useState(daysAgo(90));
  const [to, setTo] = useState(today());
  const [tab, setTab] = useState('stock');
  const [expiryDays, setExpiryDays] = useState(90);
  const [pieMode, setPieMode] = useState('drugs');
  const [overview, setOverview] = useState(null);
  const [report, setReport] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingReport, setLoadingReport] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      setOverview(await vendorPortalService.getReportOverview({ from, to }));
    } catch (loadError) {
      setOverview(null);
      setError(loadError.message || 'The summary could not be loaded.');
    } finally {
      setLoadingOverview(false);
    }
  }, [from, to]);

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const result = await vendorPortalService.getReport(tab, {
        from,
        to,
        days: tab === 'expiring' ? expiryDays : undefined
      });
      setReport(result);
      setError('');
    } catch (loadError) {
      setReport(null);
      setError(loadError.message || 'The report could not be loaded.');
    } finally {
      setLoadingReport(false);
    }
  }, [tab, from, to, expiryDays]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const summary = overview?.summary;
  const tiles = [
    { label: 'Units on hand', value: summary ? formatQuantity(summary.stockUnits) : '—' },
    { label: 'Stock value', value: summary ? formatCurrency(summary.stockValue) : '—' },
    { label: 'Drugs on hand', value: summary ? formatQuantity(summary.drugs) : '—' },
    {
      label: 'Expiring in 90 days',
      value: summary ? `${formatQuantity(summary.expiringBatches)} batch(es)` : '—',
      note: summary?.expiredBatches ? `${summary.expiredBatches} already expired` : ''
    },
    {
      label: 'Sent out in period',
      value: summary ? formatCurrency(summary.dispatchValue) : '—',
      note: summary ? `${formatQuantity(summary.dispatchCount)} dispatch(es)` : ''
    },
    {
      label: 'Invoiced in period',
      value: summary ? formatCurrency(summary.invoiceValue) : '—',
      note: summary ? `${formatQuantity(summary.invoiceCount)} invoice(s)` : ''
    }
  ];

  const monthly = overview?.monthly || [];
  const monthPeak = useMemo(
    () => monthly.reduce((peak, row) => Math.max(peak, Number(row.value || 0)), 0),
    [monthly]
  );

  const pieItems = useMemo(() => {
    if (pieMode === 'buyers') {
      return (overview?.topBuyers || []).map((row) => ({ label: row.name, value: Number(row.value || 0) }));
    }
    return (overview?.topDrugs || []).map((row) => ({ label: row.drugName, value: Number(row.value || 0) }));
  }, [overview, pieMode]);

  const pieTotal = useMemo(
    () => pieItems.reduce((sum, item) => sum + item.value, 0),
    [pieItems]
  );

  const totalsLine = useMemo(() => {
    if (!report?.totals) {
      return [];
    }
    const labels = { quantity: 'Units', value: 'Value', total: 'Total' };
    return Object.entries(report.totals).map(([key, value]) => ({
      label: labels[key] || key,
      text: key === 'quantity' ? formatQuantity(value) : formatCurrency(value)
    }));
  }, [report]);

  const handleDownload = () => {
    if (!report || !report.rows?.length) {
      return;
    }
    const header = report.columns.map((column) => csvCell(column.header)).join(',');
    const lines = report.rows.map((row) =>
      report.columns.map((column) => csvCell(row[column.key])).join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vendor-${tab}-${to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const refresh = () => {
    loadOverview();
    loadReport();
  };

  return (
    <VendorShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon-500">
            Analytics
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-primary-900">
            Reports
          </h1>
          <p className="mt-1 text-sm text-primary-600">
            Your stock, what you sent out and what you invoiced, all in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh} loading={loadingOverview || loadingReport}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleDownload} disabled={!report?.rows?.length}>
            <Download className="h-4 w-4" aria-hidden="true" />
            CSV
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}

      <section className="surface mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap gap-1">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setFrom(preset.from());
                setTo(today());
              }}
              className="rounded-lg border border-sand-300 px-2.5 py-1 text-[11px] font-semibold text-primary-600 transition hover:bg-primary-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input label="From" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <Input label="To" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        <p className="mt-2 text-[11px] text-primary-500">
          The dates cover what you sent out and invoiced. Stock on hand is always as it stands now.
        </p>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl border border-sand-200 bg-white p-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-primary-400">{tile.label}</p>
            <p className="mt-1 text-base font-bold text-primary-900 sm:text-lg">{tile.value}</p>
            {tile.note ? <p className="text-[11px] text-primary-500">{tile.note}</p> : null}
          </div>
        ))}
      </div>

      <section className="surface mt-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-primary-900">Stock sent out</h2>
            <p className="text-[11px] text-primary-500">Value of the last six months</p>
          </div>
          <BarChart3 className="h-4 w-4 text-primary-400" aria-hidden="true" />
        </div>

        {loadingOverview && !overview ? (
          <div className="mt-3 space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-5 animate-pulse rounded bg-sand-200" />
            ))}
          </div>
        ) : monthly.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
            Nothing has been sent out yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {monthly.map((row) => {
              const value = Number(row.value || 0);
              const width = monthPeak > 0 ? Math.max(3, Math.round((value / monthPeak) * 100)) : 0;
              return (
                <div key={row.month} className="flex items-center gap-3">
                  <span className="w-9 shrink-0 text-[11px] font-semibold uppercase text-primary-500">
                    {monthLabel(row.month)}
                  </span>
                  <div className="h-3 min-w-0 flex-1 rounded-full bg-sand-100">
                    <div
                      className="h-3 rounded-full bg-primary-600"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-[11px] font-semibold text-primary-800">
                    {formatCurrency(value)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-primary-900">Value share</h2>
            <p className="text-[11px] text-primary-500">
              Where the value you sent out between these dates went
            </p>
          </div>
          <div className="flex gap-1">
            {[
              { value: 'drugs', label: 'By drug' },
              { value: 'buyers', label: 'By LG' }
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPieMode(option.value)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  pieMode === option.value
                    ? 'border-primary-600 bg-primary-600 text-white'
                    : 'border-sand-300 text-primary-600 hover:bg-primary-50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <DonutChart
          items={pieItems}
          total={pieTotal}
          emptyLabel="Nothing sent out in these dates, so there is nothing to show in the pie."
        />
        {pieTotal > 0 ? (
          <p className="mt-2 text-right text-[11px] text-primary-500">
            Top {pieItems.length} only · total {formatCurrency(pieTotal)}
          </p>
        ) : null}
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="surface p-4">
          <h2 className="text-sm font-bold text-primary-900">Top local governments</h2>
          {overview?.topBuyers?.length ? (
            <ul className="mt-3 space-y-2">
              {overview.topBuyers.map((buyer) => (
                <li key={buyer.name} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-primary-900">{buyer.name}</p>
                    <p className="text-[11px] text-primary-500">
                      {formatQuantity(buyer.dispatches)} dispatch(es) · {formatQuantity(buyer.units)} units
                    </p>
                  </div>
                  <p className="shrink-0 text-xs font-bold text-primary-900">
                    {formatCurrency(buyer.value)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-primary-500">Nothing sent out in these dates.</p>
          )}
        </section>

        <section className="surface p-4">
          <h2 className="text-sm font-bold text-primary-900">Top drugs sent out</h2>
          {overview?.topDrugs?.length ? (
            <ul className="mt-3 space-y-2">
              {overview.topDrugs.map((drug) => (
                <li key={drug.drugName} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-primary-900">{drug.drugName}</p>
                    <p className="text-[11px] text-primary-500">{formatQuantity(drug.units)} units</p>
                  </div>
                  <p className="shrink-0 text-xs font-bold text-primary-900">
                    {formatCurrency(drug.value)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-primary-500">Nothing sent out in these dates.</p>
          )}
        </section>
      </div>

      <section className="mt-4">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {reportTabs.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                tab === item.value
                  ? 'bg-primary-600 text-white'
                  : 'bg-white text-primary-600 ring-1 ring-sand-200 hover:bg-primary-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'expiring' ? (
          <div className="mt-3 max-w-xs">
            <label className="block">
              <span className="field-label">Expiry window</span>
              <select
                className="field"
                value={expiryDays}
                onChange={(event) => setExpiryDays(Number(event.target.value))}
              >
                {expiryWindows.map((days) => (
                  <option key={days} value={days}>
                    Next {days} days
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-primary-900">{report?.title || 'Report'}</h2>
            <p className="text-[11px] text-primary-500">{report?.subtitle || 'Loading…'}</p>
          </div>
          <p className="text-[11px] text-primary-400">
            {report ? `${report.totalRows} row(s)` : ''}
          </p>
        </div>

        {loadingReport && !report ? (
          <div className="surface mt-3 space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-4 animate-pulse rounded bg-sand-200" />
            ))}
          </div>
        ) : null}

        {report && report.rows.length === 0 ? (
          <p className="surface mt-3 px-4 py-10 text-center text-xs text-primary-500">
            No rows for this choice. Widen the dates or pick another report.
          </p>
        ) : null}

        {report && report.rows.length > 0 ? (
          <>
            <ul className="mt-3 space-y-2 sm:hidden">
              {report.rows.map((row, index) => (
                <li key={index} className="rounded-2xl border border-sand-200 bg-white p-3">
                  {report.columns.map((column, columnIndex) => (
                    <div
                      key={column.key}
                      className={
                        columnIndex === 0
                          ? 'flex items-start justify-between gap-2'
                          : 'mt-1 flex items-start justify-between gap-2 text-[11px]'
                      }
                    >
                      {columnIndex === 0 ? (
                        <p className="min-w-0 text-sm font-semibold text-primary-900">
                          {formatCell(column, row[column.key])}
                        </p>
                      ) : (
                        <>
                          <span className="text-primary-500">{column.header}</span>
                          <span className="shrink-0 text-right font-semibold text-primary-800">
                            {formatCell(column, row[column.key])}
                          </span>
                        </>
                      )}
                    </div>
                  ))}
                </li>
              ))}
            </ul>

            <div className="surface mt-3 hidden overflow-x-auto sm:block">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-sand-100 uppercase tracking-wide text-primary-500">
                  <tr>
                    {report.columns.map((column) => (
                      <th
                        key={column.key}
                        scope="col"
                        className={`whitespace-nowrap px-3 py-2 font-semibold ${
                          column.align === 'right' ? 'text-right' : ''
                        }`}
                      >
                        {column.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {report.rows.map((row, index) => (
                    <tr key={index}>
                      {report.columns.map((column) => (
                        <td
                          key={column.key}
                          className={`px-3 py-2 text-primary-700 ${
                            column.align === 'right' ? 'whitespace-nowrap text-right' : ''
                          }`}
                        >
                          {formatCell(column, row[column.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalsLine.length > 0 ? (
              <div className="mt-2 flex flex-wrap justify-end gap-x-4 gap-y-1">
                {totalsLine.map((item) => (
                  <p key={item.label} className="text-xs font-semibold text-primary-900">
                    <span className="font-normal text-primary-500">{item.label}: </span>
                    {item.text}
                  </p>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </section>
    </VendorShell>
  );
}
