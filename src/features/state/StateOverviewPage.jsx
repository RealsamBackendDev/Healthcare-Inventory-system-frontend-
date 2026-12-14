import { useCallback, useEffect, useState } from 'react';
import { Clock3, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const metricValue = (metric) => {
  if (!metric || metric.value === null || metric.value === undefined) {
    return '-';
  }
  if (metric.unit === 'percent') {
    return `${Number(metric.value).toFixed(1)}%`;
  }
  if (metric.unit === 'days') {
    return `${metric.value} days`;
  }
  if (metric.unit === 'units') {
    return formatQuantity(metric.value);
  }
  return formatQuantity(metric.value);
};

const metricNote = (metric) => {
  if (!metric) {
    return '';
  }
  if (metric.denominator !== null && metric.denominator !== undefined && metric.denominator > 0) {
    return `${formatQuantity(metric.numerator)} of ${formatQuantity(metric.denominator)}`;
  }
  return metric.denominatorLabel || '';
};

const Card = ({ metric, label, hint, tone = 'default' }) => {
  const toneClass =
    tone === 'warn'
      ? 'border-amber-200 bg-amber-50/60'
      : tone === 'danger'
        ? 'border-rose-200 bg-rose-50/60'
        : 'border-sand-200 bg-white';
  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-primary-800">{metricValue(metric)}</p>
      <p className="mt-1 text-xs text-primary-500">{metricNote(metric)}</p>
      {hint ? <p className="mt-2 text-[11px] text-primary-400">{hint}</p> : null}
    </div>
  );
};

const PipelineCard = ({ label, value, note, tone = 'default' }) => {
  const toneClass =
    tone === 'warn' ? 'border-amber-200 bg-amber-50/60' : 'border-sand-200 bg-white';
  return (
    <div className={`rounded-xl border p-3 ${toneClass}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
      <p className="mt-1.5 text-xl font-bold text-primary-800">{value}</p>
      {note ? <p className="mt-1 text-[11px] text-primary-500">{note}</p> : null}
    </div>
  );
};

export default function StateOverviewPage() {
  const { hasPermission, session } = useAuth();
  const [overview, setOverview] = useState(null);
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const canRefresh = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await stateAnalyticsService.getOverview();
      setOverview(result);
    } catch (loadError) {
      setOverview(null);
      setError(loadError.message || 'The state numbers could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  // The procurement cards read live Phase 3 rows, so they do not need a state
  // refresh. A failure there must not hide the saved state numbers.
  const loadPipeline = useCallback(async () => {
    try {
      const result = await stateAnalyticsService.getProcurementPipeline();
      setPipeline(result);
    } catch (pipelineError) {
      setPipeline(null);
    }
  }, []);

  useEffect(() => {
    load();
    loadPipeline();
  }, [load, loadPipeline]);

  const runRefresh = async () => {
    setRefreshing(true);
    setError('');
    try {
      const result = await stateAnalyticsService.refresh({});
      setOverview(result);
      await load();
    } catch (refreshError) {
      setError(refreshError.message || 'The refresh could not be completed.');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingScreen message="Loading the state numbers" />;
  }

  const metrics = overview?.metrics || [];
  const byKey = new Map(metrics.map((metric) => [metric.key, metric]));
  const hasData = Boolean(overview?.hasData);
  const stale = Boolean(overview?.refresh?.stale);
  const stateName = overview?.state?.name || session?.activeLocalGovernment?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">State of {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            {overview?.localGovernmentCount || 0} local governments in scope
          </p>
        </div>
        {canRefresh ? (
          <Button type="button" onClick={runRefresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing' : 'Refresh numbers'}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {hasData ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Last refresh {formatDateTime(overview?.refresh?.finishedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            No refresh yet
          </span>
        )}
        {hasData && overview?.refresh?.requestedByName ? (
          <span className="text-primary-400">by {overview.refresh.requestedByName}</span>
        ) : null}
        {hasData && overview?.refresh?.durationMs !== null ? (
          <span className="text-primary-400">took {Math.round((overview?.refresh?.durationMs || 0) / 100) / 10}s</span>
        ) : null}
      </div>

      {stale ? (
        <div className="mt-4">
          <Alert tone="warning">
            These numbers are older than {overview?.staleAfterHours || 24} hours. Press Refresh numbers before you
            use them for a decision.
          </Alert>
        </div>
      ) : null}

      {!hasData ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-primary-800">The state has no numbers yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-primary-500">
            A refresh reads the stock, dispensing, requisition and dispatch records of every local government in the
            state. It does not change any of them.
          </p>
          {canRefresh ? (
            <div className="mt-4 flex justify-center">
              <Button type="button" onClick={runRefresh} disabled={refreshing}>
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                {refreshing ? 'Refreshing' : 'Run the first refresh'}
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-primary-400">Ask the system admin to run the first refresh.</p>
          )}
        </section>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card metric={byKey.get('centres_total')} label="Healthcare centres" />
            <Card metric={byKey.get('availability_rate')} label="Medicine availability" />
            <Card
              metric={byKey.get('stockout_lines')}
              label="Catalogue lines without stock"
              tone={(byKey.get('stockout_lines')?.value || 0) > 0 ? 'warn' : 'default'}
            />
            <Card metric={byKey.get('coverage_days')} label="Days of coverage" />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card metric={byKey.get('usable_quantity')} label="Usable stock" />
            <Card metric={byKey.get('expiry_risk_rate')} label="Expires in 90 days" />
            <Card metric={byKey.get('fulfilment_rate')} label="Demand fulfilled" />
            <Card metric={byKey.get('reporting_completeness')} label="Centres reporting" />
            <Card metric={byKey.get('open_requisitions')} label="Open requisitions" />
          </div>

          <section className="mt-6 rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-primary-800">Local governments that need a look first</h2>
              <p className="mt-0.5 text-xs text-primary-500">
                Ranked by the number of catalogue lines with no usable stock
              </p>
            </div>
            <ul className="divide-y divide-sand-100">
              {(overview?.attention || []).map((item) => (
                <li key={item.localGovernmentId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary-800">{item.name}</p>
                    <p className="text-xs text-primary-500">{item.code}</p>
                  </div>
                  <div className="flex items-center gap-4 text-right text-xs">
                    <div>
                      <p className="font-semibold text-primary-700">{formatQuantity(item.stockoutLines)}</p>
                      <p className="text-primary-400">no stock</p>
                    </div>
                    <div>
                      <p className="font-semibold text-primary-700">
                        {item.availabilityRate === null ? '-' : `${item.availabilityRate}%`}
                      </p>
                      <p className="text-primary-400">available</p>
                    </div>
                    <div>
                      <p className="font-semibold text-primary-700">
                        {item.completeness === null ? '-' : `${item.completeness}%`}
                      </p>
                      <p className="text-primary-400">reporting</p>
                    </div>
                  </div>
                </li>
              ))}
              {(overview?.attention || []).length === 0 ? (
                <li className="px-4 py-6 text-center text-xs text-primary-400">
                  No local government has a line without stock.
                </li>
              ) : null}
            </ul>
          </section>

          <section className="mt-6 rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-primary-800">What each number means</h2>
              <p className="mt-0.5 text-xs text-primary-500">Every figure keeps its formula and its denominator</p>
            </div>
            <ul className="divide-y divide-sand-100">
              {metrics.map((metric) => (
                <li key={metric.key} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-primary-800">{metric.name}</p>
                    <p className="shrink-0 text-sm font-semibold text-primary-700">{metricValue(metric)}</p>
                  </div>
                  <p className="mt-1 text-xs text-primary-500">{metric.formula}</p>
                  {metric.denominatorLabel ? (
                    <p className="mt-0.5 text-[11px] text-primary-400">Divided by: {metric.denominatorLabel}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {pipeline ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white">
          <div className="border-b border-sand-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-primary-800">Procurement pipeline</h2>
            <p className="mt-0.5 text-xs text-primary-500">
              Live from the purchase orders, asks for quotation and supplier cases of the state. This page reads
              them; it buys nothing.
            </p>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <PipelineCard
              label="Open purchase orders"
              value={formatQuantity(pipeline.summary.openOrders)}
              note={
                pipeline.summary.orderValue
                  ? `${formatCurrency(pipeline.summary.orderValue)} ordered`
                  : 'No open order'
              }
            />
            <PipelineCard
              label="Units still to come"
              value={formatQuantity(pipeline.summary.outstandingUnits)}
              note={
                pipeline.summary.receivedRate === null
                  ? 'No units ordered'
                  : `${pipeline.summary.receivedRate}% received`
              }
            />
            <PipelineCard
              label="Late deliveries"
              value={formatQuantity(pipeline.summary.lateOrders)}
              tone={pipeline.summary.lateOrders > 0 ? 'warn' : 'default'}
              note={
                pipeline.summary.lateOrders > 0
                  ? `Oldest is ${pipeline.summary.oldestLateDays} days late`
                  : 'Nothing is late'
              }
            />
            <PipelineCard
              label="Open supplier cases"
              value={formatQuantity(pipeline.summary.openCases)}
              tone={pipeline.summary.openCases > 0 ? 'warn' : 'default'}
              note={
                pipeline.summary.openCases > 0
                  ? `${formatQuantity(pipeline.summary.caseQuantity)} units affected`
                  : 'No open case'
              }
            />
          </div>

          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
            <div className="rounded-xl border border-sand-200 p-3">
              <p className="text-xs font-semibold text-primary-700">Requests that wait for an award</p>
              <p className="mt-1 text-sm text-primary-600">
                {formatQuantity(pipeline.summary.pendingAwardRequests)} request
                {pipeline.summary.pendingAwardRequests === 1 ? '' : 's'} for quotation,{' '}
                {formatQuantity(pipeline.summary.pendingAwardQuantity)} units
              </p>
            </div>
            <div className="rounded-xl border border-sand-200 p-3">
              <p className="text-xs font-semibold text-primary-700">Open orders by status</p>
              <p className="mt-1 text-sm text-primary-600">
                {pipeline.statuses.length === 0
                  ? 'No open order'
                  : pipeline.statuses
                      .map((item) => `${item.label}: ${formatQuantity(item.orders)}`)
                      .join('  |  ')}
              </p>
            </div>
          </div>

          <div className="border-t border-sand-100 px-4 py-3">
            <p className="text-xs font-semibold text-primary-700">Late deliveries</p>
            {pipeline.lateDeliveries.length === 0 ? (
              <p className="mt-1 text-xs text-primary-400">No open order is past its promised date.</p>
            ) : (
              <ul className="mt-2 divide-y divide-sand-100">
                {pipeline.lateDeliveries.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary-800">{item.poNumber}</p>
                      <p className="text-[11px] text-primary-500">
                        {item.localGovernmentName} | {item.statusLabel} | promised{' '}
                        {formatDate(item.promisedDate)}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-semibold text-rose-700">{item.daysLate} days late</p>
                      <p className="text-primary-400">{formatQuantity(item.outstandingUnits)} units to come</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {pipeline.discrepancies.length > 0 ? (
            <div className="border-t border-sand-100 px-4 py-3">
              <p className="text-xs font-semibold text-primary-700">Open supplier cases by category</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {pipeline.discrepancies.map((item) => (
                  <li
                    key={item.category}
                    className="rounded-full border border-sand-200 bg-sand-50 px-3 py-1 text-xs text-primary-600"
                  >
                    {item.category.replace('_', ' ')}: {formatQuantity(item.cases)} case
                    {item.cases === 1 ? '' : 's'}, {formatQuantity(item.quantity)} units
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="border-t border-sand-100 px-4 py-3">
            <p className="text-xs font-semibold text-primary-700">What each procurement number means</p>
            <ul className="mt-2 space-y-2">
              {pipeline.definitions.map((item) => (
                <li key={item.key} className="text-[11px] text-primary-500">
                  <span className="font-semibold text-primary-700">{item.name}.</span> {item.formula}{' '}
                  <span className="text-primary-400">From {item.source}.</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-primary-400">
              These numbers come from the Phase 3 records as they are now. They do not wait for a state refresh.
            </p>
          </div>
        </section>
      ) : null}
    </LgShell>
  );
}
