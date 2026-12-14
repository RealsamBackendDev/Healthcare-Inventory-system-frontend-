import { useEffect, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const MONTH_CHOICES = [3, 6, 12];

const Card = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-sand-200 bg-white p-4">
    <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
    <p className="mt-1 text-xs text-primary-500">{hint}</p>
  </div>
);

export default function StateConsumptionPage() {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    stateAnalyticsService
      .getConsumption({ months })
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The consumption trend could not be loaded.');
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
  }, [months]);

  if (loading && !data) {
    return <LoadingScreen message="Loading the consumption trend" />;
  }

  const monthly = data?.monthly || [];
  const topDrugs = data?.topDrugs || [];
  const byLocalGovernment = data?.byLocalGovernment || [];
  const peak = monthly.reduce((max, item) => Math.max(max, item.dispensedQuantity), 0);
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Consumption in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Only dispensing at healthcare centres is counted. Transfers and LG warehouse dispatches are not counted as
            consumption.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {MONTH_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setMonths(choice)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                months === choice
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
              }`}
            >
              {choice} months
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
        note={`${months} month window`}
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
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Card
              label="Units dispensed"
              value={formatQuantity(data.totalDispensed)}
              hint={`In the last ${months} months`}
            />
            <Card
              label="Average per month"
              value={formatQuantity(data.averagePerMonth)}
              hint="Units dispensed divided by the months in the window"
            />
            <Card
              label="Local governments"
              value={formatQuantity(byLocalGovernment.filter((item) => item.dispensedQuantity > 0).length)}
              hint={`Of ${byLocalGovernment.length} in the state`}
            />
          </div>

          <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-primary-800">Units dispensed each month</h2>
            </div>
            <div className="mt-4 flex h-32 items-end gap-2">
              {monthly.map((item) => {
                const height = peak > 0 ? Math.max((item.dispensedQuantity / peak) * 100, 2) : 2;
                return (
                  <div key={item.key} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-semibold text-primary-600">
                      {formatQuantity(item.dispensedQuantity)}
                    </span>
                    <div
                      className="w-full rounded-t-lg bg-primary-500/80"
                      style={{ height: `${height}%` }}
                      title={`${item.label}: ${formatQuantity(item.dispensedQuantity)} units`}
                    />
                    <span className="text-[10px] text-primary-400">{item.label}</span>
                  </div>
                );
              })}
            </div>
            {peak === 0 ? (
              <p className="mt-3 text-center text-xs text-primary-400">No dispensing was recorded in this window.</p>
            ) : null}
            <p className="mt-3 text-[11px] text-primary-400">
              The current month is not complete yet, so its bar is usually lower.
            </p>
          </section>

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-primary-800">Top drugs by units dispensed</h2>
              <p className="mt-0.5 text-xs text-primary-500">Each row is one drug across the whole state</p>
            </div>
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Drug</th>
                  {monthly.map((item) => (
                    <th key={item.key} className="px-3 py-3 text-right font-semibold">
                      {item.label}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right font-semibold">Total</th>
                  <th className="px-3 py-3 text-right font-semibold">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {topDrugs.map((drug) => (
                  <tr key={`${drug.name}-${drug.strength || ''}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{drug.name}</p>
                      <p className="text-xs text-primary-500">
                        {[drug.strength, drug.unitOfMeasure].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    {drug.values.map((value, position) => (
                      <td key={monthly[position]?.key || position} className="px-3 py-3 text-right text-primary-700">
                        {formatQuantity(value)}
                      </td>
                    ))}
                    <td className="px-3 py-3 text-right font-semibold text-primary-800">
                      {formatQuantity(drug.total)}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-500">{drug.share === null ? '—' : `${drug.share}%`}</td>
                  </tr>
                ))}
                {topDrugs.length === 0 ? (
                  <tr>
                    <td colSpan={monthly.length + 3} className="px-4 py-8 text-center text-xs text-primary-400">
                      No dispensing was recorded in this window.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-primary-800">Units dispensed per local government</h2>
            </div>
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Local government</th>
                  <th className="px-3 py-3 text-right font-semibold">Units dispensed</th>
                  <th className="px-3 py-3 font-semibold">Share of the state</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {byLocalGovernment.map((item) => (
                  <tr key={item.localGovernmentId}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{item.name}</p>
                      <p className="text-xs text-primary-500">{item.code}</p>
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.dispensedQuantity)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-32 rounded-full bg-sand-100">
                          <div
                            className="h-2 rounded-full bg-leaf-500"
                            style={{ width: `${Math.min(item.share || 0, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-primary-500">{item.share === null ? '—' : `${item.share}%`}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </LgShell>
  );
}
