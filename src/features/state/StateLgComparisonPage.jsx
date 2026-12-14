import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const percent = (value) => (value === null || value === undefined ? '-' : `${value}%`);
const days = (value) => (value === null || value === undefined ? '-' : `${value}`);

const toneFor = (value, good, bad) => {
  if (value === null || value === undefined) {
    return 'text-primary-400';
  }
  if (value <= bad) {
    return 'text-rose-600 font-semibold';
  }
  if (value < good) {
    return 'text-amber-600 font-semibold';
  }
  return 'text-primary-800 font-semibold';
};

export default function StateLgComparisonPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    stateAnalyticsService
      .getLgComparison()
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The comparison could not be loaded.');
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
  }, []);

  if (loading) {
    return <LoadingScreen message="Loading the local government comparison" />;
  }

  const items = data?.items || [];
  const stale = Boolean(data?.refresh?.stale);

  return (
    <LgShell>
      <div>
        <h1 className="text-lg font-bold text-primary-900">
          Local government comparison{data?.state?.name ? ` in ${data.state.name}` : ''}
        </h1>
        <p className="mt-1 text-xs text-primary-500">
          Same period and same formula for every local government. A local government with missing reports is marked,
          not ranked as if its data were complete.
        </p>
      </div>

      {error ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      {stale ? (
        <div className="mt-4">
          <Alert tone="warning">
            These numbers are older than {data?.staleAfterHours || 24} hours. Refresh the state numbers before you
            compare.
          </Alert>
        </div>
      ) : null}

      {data ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Last refresh {formatDateTime(data.refresh?.finishedAt)}
          </span>
          <span className="text-primary-400">window {data.windowDays} days</span>
          <span className="text-primary-400">{data.counts.localGovernments} local governments</span>
          <span className="text-primary-400">{data.counts.incompleteReporting} with incomplete reports</span>
          <span className="text-primary-400">{data.counts.belowHalfAvailability} below half availability</span>
        </div>
      ) : null}

      <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Local government</th>
              <th className="px-3 py-3 text-right font-semibold">Centres</th>
              <th className="px-3 py-3 text-right font-semibold">Available</th>
              <th className="px-3 py-3 text-right font-semibold">No stock</th>
              <th className="px-3 py-3 text-right font-semibold">Coverage</th>
              <th className="px-3 py-3 text-right font-semibold">Expiry risk</th>
              <th className="px-3 py-3 text-right font-semibold">Fulfilled</th>
              <th className="px-3 py-3 text-right font-semibold">Reporting</th>
              <th className="px-3 py-3 text-right font-semibold">Open req.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-100">
            {items.map((item) => (
              <tr key={item.localGovernmentId} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-semibold text-primary-800">{item.name}</p>
                  <p className="text-xs text-primary-500">{item.code}</p>
                  {item.incompleteReporting ? (
                    <span className="mt-1 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      Incomplete reports
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-3 text-right text-primary-700">{item.centres}</td>
                <td className={`px-3 py-3 text-right ${toneFor(item.availabilityRate, 80, 50)}`}>
                  {percent(item.availabilityRate)}
                </td>
                <td
                  className={`px-3 py-3 text-right ${
                    item.stockoutLines > 0 ? 'font-semibold text-rose-600' : 'text-primary-700'
                  }`}
                >
                  {formatQuantity(item.stockoutLines)}
                </td>
                <td className="px-3 py-3 text-right text-primary-700">{days(item.coverageDays)}</td>
                <td
                  className={`px-3 py-3 text-right ${
                    item.expiryRiskRate !== null && item.expiryRiskRate >= 20
                      ? 'font-semibold text-amber-600'
                      : 'text-primary-700'
                  }`}
                >
                  {percent(item.expiryRiskRate)}
                </td>
                <td className="px-3 py-3 text-right text-primary-700">{percent(item.fulfilmentRate)}</td>
                <td className={`px-3 py-3 text-right ${toneFor(item.completeness, 80, 60)}`}>
                  {percent(item.completeness)}
                </td>
                <td className="px-3 py-3 text-right text-primary-700">{item.openRequisitions}</td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-xs text-primary-400">
                  No local government has numbers in this refresh yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      {data?.definitions?.length ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white">
          <div className="border-b border-sand-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-primary-800">How each column is measured</h2>
            <p className="mt-0.5 text-xs text-primary-500">Version {data.definitions[0]?.version || 1} of the metric list</p>
          </div>
          <ul className="divide-y divide-sand-100">
            {data.definitions.map((definition) => (
              <li key={definition.key} className="px-4 py-3">
                <p className="text-sm font-medium text-primary-800">{definition.name}</p>
                <p className="mt-0.5 text-xs text-primary-500">{definition.formula}</p>
                {definition.denominator ? (
                  <p className="mt-0.5 text-[11px] text-primary-400">Divided by: {definition.denominator}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </LgShell>
  );
}
