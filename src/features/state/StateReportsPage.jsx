import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Download, FileText, Gauge, RefreshCw, Trash2 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const cell = (value) => {
  if (value === null || value === undefined) {
    return '';
  }
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (columns, rows) =>
  [
    columns.map((column) => cell(column.label)).join(','),
    ...rows.map((row) => columns.map((column) => cell(row[column.key])).join(','))
  ].join('\n');

const downloadCsv = (name, csv) => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const Card = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-sand-200 bg-white p-4">
    <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
    <p className="mt-1 text-xs text-primary-500">{hint}</p>
  </div>
);

export default function StateReportsPage() {
  const { hasPermission } = useAuth();
  const canExport = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [catalogue, setCatalogue] = useState(null);
  const [readModel, setReadModel] = useState(null);
  const [lgs, setLgs] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [localGovernmentId, setLocalGovernmentId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedFilters, setSavedFilters] = useState([]);
  const [filterName, setFilterName] = useState('');
  const [filterBusy, setFilterBusy] = useState(false);

  const loadCatalogue = useCallback(async () => {
    const data = await stateAnalyticsService.getReports();
    setCatalogue(data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      loadCatalogue(),
      stateAnalyticsService.getReadModel().catch(() => null),
      stateAnalyticsService.getLgComparison().catch(() => ({ items: [] })),
      stateAnalyticsService.getSavedReportFilters().catch(() => ({ items: [] }))
    ])
      .then(([data, model, comparison, saved]) => {
        if (!active) {
          return;
        }
        setReadModel(model);
        setLgs(comparison.items || []);
        setSavedFilters(saved.items || []);
        const first = data.reports && data.reports.length > 0 ? data.reports[0].key : '';
        setSelectedKey((current) => current || first);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The reports could not be loaded.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadCatalogue]);

  const loadReport = useCallback(async (key, lgId) => {
    if (!key) {
      return;
    }
    setReportLoading(true);
    setError('');
    try {
      const data = await stateAnalyticsService.getReport(key, {
        localGovernmentId: lgId || undefined
      });
      setReport(data);
    } catch (loadError) {
      setError(loadError.message || 'The report could not be read.');
      setReport(null);
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedKey) {
      loadReport(selectedKey, localGovernmentId);
    }
  }, [selectedKey, localGovernmentId, loadReport]);

  const columns = report ? report.columns : [];
  const rows = report ? report.rows : [];
  const definition = useMemo(
    () => (catalogue?.reports || []).find((item) => item.key === selectedKey) || null,
    [catalogue, selectedKey]
  );

  const download = async () => {
    if (!report) {
      return;
    }
    setError('');
    setNotice('');
    downloadCsv(
      `state-${report.key}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(report.columns, report.rows)
    );
    try {
      await stateAnalyticsService.recordReportExport(report.key, {
        localGovernmentId: report.filters.localGovernmentId || null
      });
      const data = await loadCatalogue();
      setCatalogue(data);
      setNotice(`The download is saved in the export list and the audit trail: ${report.rowCount} rows.`);
    } catch (exportError) {
      setError(exportError.message || 'The file left, but the export record could not be saved.');
    }
  };

  const checkSpeed = async () => {
    setError('');
    try {
      setReadModel(await stateAnalyticsService.getReadModel());
    } catch (speedError) {
      setError(speedError.message || 'The read model could not be read.');
    }
  };

  const scopeLabel = (lgId) => {
    if (!lgId) {
      return 'Whole state';
    }
    const match = lgs.find((lg) => lg.localGovernmentId === lgId);
    return match ? match.name : 'One local government';
  };

  const saveFilter = async () => {
    setError('');
    setNotice('');
    setFilterBusy(true);
    try {
      const result = await stateAnalyticsService.saveReportFilter({
        name: filterName.trim(),
        reportKey: selectedKey,
        localGovernmentId: localGovernmentId || null
      });
      setSavedFilters((current) => [result.filter, ...current]);
      setFilterName('');
      setNotice(`The filter "${result.filter.name}" is saved. Use it from the list below.`);
    } catch (saveError) {
      setError(saveError.message || 'The filter could not be saved.');
    } finally {
      setFilterBusy(false);
    }
  };

  const useFilter = (item) => {
    setError('');
    setNotice(`Filter "${item.name}" is in use: ${item.reportName}, ${scopeLabel(item.localGovernmentId)}.`);
    setSelectedKey(item.reportKey);
    setLocalGovernmentId(item.localGovernmentId || '');
    setFilterName(item.name);
  };

  const removeFilter = async (item) => {
    setError('');
    setNotice('');
    setFilterBusy(true);
    try {
      await stateAnalyticsService.removeSavedReportFilter(item.id);
      setSavedFilters((current) => current.filter((entry) => entry.id !== item.id));
      setNotice(`The filter "${item.name}" is removed.`);
    } catch (removeError) {
      setError(removeError.message || 'The filter could not be removed.');
    } finally {
      setFilterBusy(false);
    }
  };

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading reports" />
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Reports</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              Build one statewide report, look at it with the same filters, then download it. Every
              download keeps a record and an audit event.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              loadCatalogue().catch(() => null);
              loadReport(selectedKey, localGovernmentId);
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <Card
            label="Reports"
            value={catalogue?.counts.reports || 0}
            hint="Availability, shortage, use, demand, expiry, excess, advice and quality"
          />
          <Card
            label="Downloads kept"
            value={catalogue?.counts.exports || 0}
            hint="Each one keeps its filters and its person"
          />
          <Card
            label="Last refresh"
            value={
              catalogue?.refresh ? formatDateTime(catalogue.refresh.finishedAt) : 'No refresh yet'
            }
            hint={catalogue?.refresh?.stale ? 'The numbers are old' : 'Inside the freshness limit'}
          />
        </div>

        <div className="rounded-2xl border border-sand-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-leaf-600" aria-hidden="true" />
              <p className="text-sm font-bold text-primary-800">Read model speed</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={checkSpeed}>
              Check again
            </Button>
          </div>
          <p className="mt-2 text-sm text-primary-600">
            {readModel
              ? `The last read took ${readModel.durationMs} ms from the saved numbers of the last refresh. The view holds ${readModel.localGovernments.length} local government row sets.`
              : 'The read model was not read yet.'}
          </p>
          <p className="mt-1 text-[11px] text-primary-400">
            The dashboard reads one indexed view, not the live stock tables. A slow report or
            forecast is saved first.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="font-semibold text-primary-700">Report</span>
            <select
              value={selectedKey}
              onChange={(event) => setSelectedKey(event.target.value)}
              className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
            >
              {(catalogue?.reports || []).map((item) => (
                <option key={item.key} value={item.key}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-primary-700">Scope</span>
            <select
              value={localGovernmentId}
              onChange={(event) => setLocalGovernmentId(event.target.value)}
              className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
            >
              <option value="">Whole state</option>
              {lgs.map((lg) => (
                <option key={lg.localGovernmentId} value={lg.localGovernmentId}>
                  {lg.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <Button type="button" onClick={download} disabled={!report || !canExport || !report.hasData}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download CSV
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-sand-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <BookmarkPlus className="h-4 w-4 text-leaf-600" aria-hidden="true" />
            <p className="text-sm font-bold text-primary-800">Saved filters</p>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-primary-600">
            Keep this report and this scope under a name, then use them again. A saved filter keeps
            no numbers, so the report is read again each time.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block min-w-[220px] flex-1 text-sm">
              <span className="font-semibold text-primary-700">Name</span>
              <input
                value={filterName}
                onChange={(event) => setFilterName(event.target.value)}
                placeholder="Example: Weekly shortages, one local government"
                className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={saveFilter}
              disabled={
                !canExport || !selectedKey || filterBusy || filterName.trim().length < 2
              }
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Save this filter
            </Button>
          </div>
          <ul className="mt-3 divide-y divide-sand-100">
            {savedFilters.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <p className="text-sm font-semibold text-primary-800">{item.name}</p>
                  <p className="text-[11px] text-primary-400">
                    {item.reportName} · {scopeLabel(item.localGovernmentId)} ·{' '}
                    {item.createdByName || '—'} · {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => useFilter(item)}
                  >
                    Use
                  </Button>
                  {canExport ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => removeFilter(item)}
                      disabled={filterBusy}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
            {savedFilters.length === 0 ? (
              <li className="py-4 text-sm text-primary-400">
                No saved filter yet. Choose a report and a scope, give it a name and press Save this
                filter.
              </li>
            ) : null}
          </ul>
        </div>

        {definition ? (
          <p className="text-xs text-primary-500">
            {definition.description} Source: {definition.source}.
          </p>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-leaf-600" aria-hidden="true" />
              <p className="text-sm font-bold text-primary-800">{report ? report.name : 'Report'}</p>
            </div>
            <p className="text-[11px] text-primary-400">
              {report
                ? `${report.rowCount} row${report.rowCount === 1 ? '' : 's'}${
                    report.truncated ? `, the first ${report.shown} shown` : ''
                  }`
                : ''}
              {report?.refresh?.finishedAt
                ? ` · numbers of ${formatDateTime(report.refresh.finishedAt)}`
                : ''}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-4 py-2">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {rows.map((row, index) => (
                  <tr key={`${selectedKey}-${index}`}>
                    {columns.map((column) => (
                      <td key={column.key} className="whitespace-nowrap px-4 py-2 text-primary-700">
                        {row[column.key] === null || row[column.key] === undefined
                          ? '—'
                          : String(row[column.key])}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length || 1}
                      className="px-4 py-8 text-center text-sm text-primary-400"
                    >
                      {reportLoading
                        ? 'Reading the report'
                        : 'No row for this report and scope. Run a refresh first, or choose another scope.'}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
            {(report?.caveats || []).join(' ')}
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
          <div className="border-b border-sand-100 px-4 py-3">
            <p className="text-sm font-bold text-primary-800">Export history</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Report</th>
                  <th className="px-4 py-2">Scope</th>
                  <th className="px-4 py-2">Rows</th>
                  <th className="px-4 py-2">Person</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {(catalogue?.exports || []).map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-primary-500">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-4 py-2">{item.reportName}</td>
                    <td className="px-4 py-2 text-xs">
                      {item.localGovernmentId
                        ? (lgs.find((lg) => lg.localGovernmentId === item.localGovernmentId) || {})
                            .name || 'One local government'
                        : 'Whole state'}
                    </td>
                    <td className="px-4 py-2">{item.rowCount}</td>
                    <td className="px-4 py-2 text-xs">{item.createdByName || '—'}</td>
                  </tr>
                ))}
                {(catalogue?.exports || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-primary-400">
                      No download yet. A download writes one row here and one audit event.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </LgShell>
  );
}
