import { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, Package, RefreshCw, Search, TrendingUp } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { formatDateTime } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const fmt = (value) =>
  value === null || value === undefined ? '—' : Number(value).toLocaleString('en-US');

const LEVEL_STYLES = {
  no_stock: 'bg-red-100 text-red-700',
  below_safety: 'bg-amber-100 text-amber-800',
  below_target: 'bg-sand-100 text-primary-600',
  ok: 'bg-leaf-100 text-leaf-800'
};

const LEVEL_LABELS = {
  no_stock: 'No stock',
  below_safety: 'Under 15 days',
  below_target: 'Under 30 days',
  ok: 'Covered'
};

const Card = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-sand-200 bg-white p-4">
    <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
    <p className="mt-1 text-xs text-primary-500">{hint}</p>
  </div>
);

const drugLabel = (drug) =>
  [drug.drugName, drug.strength, drug.dosageForm].filter(Boolean).join(' · ');

export default function StateDrugPage() {
  const [list, setList] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [detail, setDetail] = useState(null);
  const [months, setMonths] = useState(12);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const loadList = useCallback(async (term) => {
    const data = await stateAnalyticsService.getDrugs({ search: term || undefined });
    setList(data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadList('')
      .then((data) => {
        if (!active) {
          return;
        }
        if (data.items.length > 0) {
          setSelectedKey((current) => current || data.items[0].drugKey);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The drug list could not be loaded.');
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
  }, [loadList]);

  useEffect(() => {
    let active = true;
    if (!selectedKey) {
      setDetail(null);
      return () => {
        active = false;
      };
    }
    setDetailLoading(true);
    setError('');
    stateAnalyticsService
      .getDrugDetail(selectedKey, { months })
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The drug could not be read.');
          setDetail(null);
        }
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedKey, months]);

  const find = async () => {
    setError('');
    try {
      const data = await loadList(search.trim());
      if (data.items.length > 0) {
        setSelectedKey(data.items[0].drugKey);
      } else {
        setSelectedKey('');
        setDetail(null);
      }
    } catch (searchError) {
      setError(searchError.message || 'The drug list could not be read.');
    }
  };

  const maxMonth = useMemo(
    () => Math.max(...((detail?.consumption.months || []).map((month) => month.dispensedQuantity)), 1),
    [detail]
  );

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading drugs" />
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Drug detail</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              One drug across the state: stock in each local government, use by month, open demand,
              confirmed inbound, expiry inside 90 days, the last forecast and the open advice.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setError('');
              loadList(search.trim()).catch(() => null);
              if (selectedKey) {
                stateAnalyticsService
                  .getDrugDetail(selectedKey, { months })
                  .then(setDetail)
                  .catch(() => null);
              }
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="rounded-2xl border border-sand-200 bg-white p-4">
          <div className="flex flex-wrap items-end gap-2">
            <label className="block min-w-[240px] flex-1 text-sm">
              <span className="font-semibold text-primary-700">Find a drug by name</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    find();
                  }
                }}
                placeholder="Paracetamol"
                className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
              />
            </label>
            <Button type="button" onClick={find}>
              <Search className="h-4 w-4" aria-hidden="true" />
              Find
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-primary-400">
            {list
              ? `${list.counts.drugs} drug${list.counts.drugs === 1 ? '' : 's'} with usable stock${
                  list.counts.limited ? ', the first 200 shown' : ''
                }`
              : ''}
          </p>
          <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-sand-100">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Drug</th>
                  <th className="px-3 py-2">Usable</th>
                  <th className="px-3 py-2">LGs</th>
                  <th className="px-3 py-2">First expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {(list?.items || []).map((item) => (
                  <tr
                    key={item.drugKey}
                    onClick={() => setSelectedKey(item.drugKey)}
                    className={`cursor-pointer ${
                      item.drugKey === selectedKey ? 'bg-leaf-50' : 'hover:bg-sand-50'
                    }`}
                  >
                    <td className="px-3 py-2">
                      <p className="font-semibold text-primary-700">{item.drugName}</p>
                      <p className="text-[11px] text-primary-400">
                        {[item.strength, item.dosageForm].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-3 py-2">{fmt(item.usableQuantity)}</td>
                    <td className="px-3 py-2">{item.localGovernmentsWithStock}</td>
                    <td className="px-3 py-2 text-xs">
                      {item.earliestExpiry || '—'}
                      {item.daysLeft !== null ? ` (${item.daysLeft} days)` : ''}
                    </td>
                  </tr>
                ))}
                {(list?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-sm text-primary-400">
                      No drug matches. Try another name, or run a state refresh first.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        {detailLoading && !detail ? (
          <LoadingScreen message="Reading the drug" />
        ) : null}

        {detail ? (
          <>
            <div>
              <h3 className="text-lg font-bold text-primary-900">{drugLabel(detail.drug)}</h3>
              <p className="mt-1 text-xs text-primary-500">
                {detail.drug.unitOfMeasure || 'unit'} · {detail.months} month use window ·{' '}
                {detail.totals.localGovernmentsTotal} local governments
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <Card
                label="Usable stock"
                value={fmt(detail.totals.usableQuantity)}
                hint={`${detail.totals.centresWithStock} of ${detail.totals.centresTotal} centres hold it`}
              />
              <Card
                label="Days of cover"
                value={detail.totals.coverageDays === null ? 'No use' : detail.totals.coverageDays}
                hint={`Daily use ${fmt(detail.totals.dailyUse)} from the last 90 days`}
              />
              <Card
                label="Local governments with stock"
                value={`${detail.totals.localGovernmentsWithStock}/${detail.totals.localGovernmentsTotal}`}
                hint={`${detail.totals.localGovernmentsWithoutStock} without stock`}
              />
              <Card
                label="Open demand"
                value={fmt(detail.totals.openDemandQuantity)}
                hint="Units on requests that wait for approval or dispatch"
              />
              <Card
                label="Confirmed inbound"
                value={fmt(detail.totals.inboundQuantity)}
                hint={`${detail.totals.inboundOrders} purchase order${detail.totals.inboundOrders === 1 ? '' : 's'} not received`}
              />
            </div>

            {detail.stockoutLocalGovernments.length > 0 ? (
              <Alert tone="warning">
                No usable stock in: {detail.stockoutLocalGovernments.map((lg) => lg.name).join(', ')}.
              </Alert>
            ) : null}

            <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
              <div className="flex items-center gap-2 border-b border-sand-100 px-4 py-3">
                <Package className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                <p className="text-sm font-bold text-primary-800">Stock and use by local government</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                    <tr>
                      <th className="px-4 py-2">Local government</th>
                      <th className="px-4 py-2">Usable</th>
                      <th className="px-4 py-2">Cover</th>
                      <th className="px-4 py-2">Centres</th>
                      <th className="px-4 py-2">Use 90 days</th>
                      <th className="px-4 py-2">Expires 90 days</th>
                      <th className="px-4 py-2">Open demand</th>
                      <th className="px-4 py-2">Last dispensed</th>
                      <th className="px-4 py-2">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-100">
                    {detail.byLocalGovernment.map((row) => (
                      <tr key={row.localGovernmentId}>
                        <td className="px-4 py-2 font-semibold text-primary-700">{row.name}</td>
                        <td className="px-4 py-2">{fmt(row.usableQuantity)}</td>
                        <td className="px-4 py-2">
                          {row.coverDays === null ? 'No use' : `${row.coverDays} days`}
                        </td>
                        <td className="px-4 py-2 text-xs">
                          {row.centresWithStock}/{row.centresTotal}
                        </td>
                        <td className="px-4 py-2">{fmt(row.dispensedQuantity)}</td>
                        <td className="px-4 py-2">{fmt(row.expiringQuantity)}</td>
                        <td className="px-4 py-2">{fmt(row.openDemandQuantity)}</td>
                        <td className="px-4 py-2 text-xs">
                          {row.lastDispensedAt ? formatDateTime(row.lastDispensedAt) : '—'}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              LEVEL_STYLES[row.level]
                            }`}
                          >
                            {LEVEL_LABELS[row.level]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
                Cover uses the dispensing of the last 90 days. A line with no use has no cover number.
              </p>
            </div>

            <div className="rounded-2xl border border-sand-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                  <p className="text-sm font-bold text-primary-800">Dispensing by month</p>
                </div>
                <div className="flex gap-1">
                  {[6, 12].map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setMonths(option)}
                      className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                        months === option
                          ? 'bg-primary-800 text-white'
                          : 'bg-sand-100 text-primary-600'
                      }`}
                    >
                      {option} months
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 space-y-1">
                {detail.consumption.months.map((month) => (
                  <div key={month.period} className="flex items-center gap-2 text-xs">
                    <span className="w-20 shrink-0 text-primary-500">{month.label}</span>
                    <div className="h-3 flex-1 rounded bg-sand-100">
                      <div
                        className="h-3 rounded bg-leaf-500"
                        style={{ width: `${Math.round((month.dispensedQuantity / maxMonth) * 100)}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right text-primary-600">
                      {fmt(month.dispensedQuantity)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-primary-400">
                Total {fmt(detail.consumption.total)} units, average {fmt(detail.consumption.average)} a
                month. Dispensing only.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-sand-200 bg-white p-4">
                <p className="text-sm font-bold text-primary-800">Last forecast</p>
                {detail.forecast ? (
                  <>
                    <p className="mt-2 text-sm text-primary-600">
                      {fmt(detail.forecast.planningQuantity)} units for the next{' '}
                      {detail.forecast.horizonDays} days. Range {fmt(detail.forecast.lowerQuantity)} to{' '}
                      {fmt(detail.forecast.upperQuantity)}.
                    </p>
                    <p className="mt-1 text-xs text-primary-500">
                      {detail.forecast.methodLabel}. Confidence {detail.forecast.confidence}.
                      {detail.forecast.staleSource ? ' The state numbers were old when it ran.' : ''}
                    </p>
                    <p className="mt-1 text-[11px] text-primary-400">
                      Saved {formatDateTime(detail.forecast.generatedAt)}
                      {detail.forecast.requestedByName
                        ? ` by ${detail.forecast.requestedByName}`
                        : ''}
                      {detail.forecast.adjustedQuantity !== null
                        ? ` · planner number ${fmt(detail.forecast.adjustedQuantity)} by ${detail.forecast.adjustedByName}: ${detail.forecast.adjustmentReason}`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-primary-400">
                    No saved forecast line for this drug. Run a forecast on the Demand forecast page.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-sand-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                  <p className="text-sm font-bold text-primary-800">Open advice and alerts</p>
                </div>
                {detail.advice.length === 0 && detail.alerts.length === 0 ? (
                  <p className="mt-2 text-sm text-primary-400">
                    No open advice line and no open alert for this drug.
                  </p>
                ) : null}
                <ul className="mt-2 space-y-2 text-xs">
                  {detail.advice.map((line) => (
                    <li key={line.id} className="rounded-xl bg-sand-50 px-3 py-2">
                      <p className="font-semibold text-primary-700">
                        {line.type === 'procurement' ? 'Buy' : 'Move'} {fmt(line.quantity)} units
                        {line.type === 'redistribution' && line.donorName
                          ? ` from ${line.donorName}`
                          : ''}{' '}
                        to {line.localGovernmentName}
                      </p>
                      <p className="text-primary-500">
                        Confidence {line.confidence}. Rule {line.ruleVersion}. {line.rationale}
                      </p>
                    </li>
                  ))}
                  {detail.alerts.map((alert) => (
                    <li key={alert.id} className="rounded-xl bg-sand-50 px-3 py-2">
                      <p className="font-semibold text-primary-700">
                        {alert.severity.toUpperCase()} · {alert.categoryLabel} ·{' '}
                        {alert.localGovernmentName}
                      </p>
                      <p className="text-primary-500">{alert.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[11px] text-primary-400">{detail.caveats.join(' ')}</p>
          </>
        ) : !detailLoading ? (
          <div className="rounded-2xl border border-sand-200 bg-white p-8 text-center text-sm text-primary-400">
            Choose a drug in the list to see its statewide detail.
          </div>
        ) : null}
      </div>
    </LgShell>
  );
}
