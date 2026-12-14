import { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const WINDOW_CHOICES = [30, 60, 90];

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

const rateTone = (value) => {
  if (value === null || value === undefined) {
    return 'text-primary-400';
  }
  if (value < 50) {
    return 'font-semibold text-rose-600';
  }
  if (value < 80) {
    return 'font-semibold text-amber-600';
  }
  return 'font-semibold text-primary-800';
};

const Card = ({ label, value, hint, tone = 'default' }) => {
  const toneClass =
    tone === 'danger'
      ? 'border-rose-200 bg-rose-50/60'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50/60'
        : 'border-sand-200 bg-white';
  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
      <p className="mt-1 text-xs text-primary-500">{hint}</p>
    </div>
  );
};

export default function StateFulfilmentPage() {
  const [windowDays, setWindowDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    stateAnalyticsService
      .getFulfilment({ windowDays })
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'Demand and fulfilment could not be loaded.');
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
  }, [windowDays]);

  if (loading && !data) {
    return <LoadingScreen message="Loading demand and fulfilment" />;
  }

  const totals = data?.totals || {};
  const openDemand = data?.openDemand || { requests: 0, requestedQuantity: 0 };
  const rows = data?.byLocalGovernment || [];
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Demand and fulfilment in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Approved requisitions are compared with the units dispatched for the same requisitions. Units that were
            never dispatched are shown as outstanding.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {WINDOW_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setWindowDays(choice)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                windowDays === choice
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
              }`}
            >
              {choice} days
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <StateRefreshStamp
        refresh={data?.refresh}
        stale={data?.stale}
        staleAfterHours={data?.staleAfterHours}
        note={`${windowDays} day window`}
      />

      {!data?.hasData ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-primary-800">There are no numbers to show yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-primary-500">
            Go to State overview and press Refresh numbers. This page reads the same refresh and changes no stock.
          </p>
        </section>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card
              label="Demand fulfilled"
              value={percent(totals.fulfilmentRate)}
              hint={`${formatQuantity(totals.dispatchedQuantity)} of ${formatQuantity(totals.requestedQuantity)} units`}
              tone={totals.fulfilmentRate !== null && totals.fulfilmentRate < 50 ? 'danger' : 'default'}
            />
            <Card label="Approved requisitions" value={formatQuantity(totals.requisitions)} hint="In this window" />
            <Card label="Units requested" value={formatQuantity(totals.requestedQuantity)} hint="On approved requisitions" />
            <Card label="Units dispatched" value={formatQuantity(totals.dispatchedQuantity)} hint="Against the same requisitions" />
            <Card
              label="Units outstanding"
              value={formatQuantity(totals.outstandingQuantity)}
              hint="Requested units with no dispatch"
              tone={totals.outstandingQuantity > 0 ? 'warn' : 'default'}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-sand-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary-500" aria-hidden="true" />
                <p className="text-sm font-semibold text-primary-800">Open demand</p>
              </div>
              <p className="mt-2 text-2xl font-bold text-primary-800">{formatQuantity(openDemand.requestedQuantity)}</p>
              <p className="mt-1 text-xs text-primary-500">
                Units asked for on {formatQuantity(openDemand.requests)} requisitions that wait for approval or
                dispatch. Open demand is not limited to the window.
              </p>
            </div>
            <div className="rounded-2xl border border-sand-200 bg-white p-4">
              <p className="text-sm font-semibold text-primary-800">Closed with units outstanding</p>
              <p className="mt-2 text-2xl font-bold text-primary-800">{formatQuantity(totals.shortClosed)}</p>
              <p className="mt-1 text-xs text-primary-500">
                Approved requisitions that were closed while some approved units had no dispatch.
              </p>
            </div>
          </div>

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-primary-800">Fulfilment per local government</h2>
              <p className="mt-0.5 text-xs text-primary-500">Lowest fulfilment first</p>
            </div>
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Local government</th>
                  <th className="px-3 py-3 text-right font-semibold">Requisitions</th>
                  <th className="px-3 py-3 text-right font-semibold">Requested</th>
                  <th className="px-3 py-3 text-right font-semibold">Dispatched</th>
                  <th className="px-3 py-3 text-right font-semibold">Outstanding</th>
                  <th className="px-3 py-3 text-right font-semibold">Fulfilled</th>
                  <th className="px-3 py-3 text-right font-semibold">Closed short</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {rows.map((item) => (
                  <tr key={item.localGovernmentId}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{item.name}</p>
                      <p className="text-xs text-primary-500">{item.code}</p>
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.requisitions)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.requestedQuantity)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.dispatchedQuantity)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.outstandingQuantity)}</td>
                    <td className={`px-3 py-3 text-right ${rateTone(item.fulfilmentRate)}`}>
                      {percent(item.fulfilmentRate)}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.shortClosed)}</td>
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-primary-400">
                      No approved requisition falls in this window.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <p className="mt-3 text-[11px] text-primary-400">
            Fulfilled is dispatched units divided by requested units on the same approved or closed requisitions. A local
            government with no approved requisition in the window shows a dash, not zero.
          </p>
        </>
      )}
    </LgShell>
  );
}
