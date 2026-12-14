import { useEffect, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatDate, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const HORIZON_CHOICES = [30, 60, 90, 180];

const RISK_STYLES = {
  high: 'border-rose-200 bg-rose-50 text-rose-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low: 'border-sand-200 bg-sand-50 text-primary-600'
};

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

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

export default function StateExpiryPage() {
  const [horizonDays, setHorizonDays] = useState(90);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [risk, setRisk] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    stateAnalyticsService
      .getExpiryRisk({ horizonDays })
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'Expiry risk could not be loaded.');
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
  }, [horizonDays]);

  const items = data?.items || [];

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (risk !== 'all' && item.risk !== risk) {
          return false;
        }
        if (search.trim() && !item.drugName.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
        return true;
      }),
    [items, risk, search]
  );

  if (loading && !data) {
    return <LoadingScreen message="Loading expiry risk" />;
  }

  const counts = data?.counts || {};
  const wastage = data?.wastage || {};
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Expiry and wastage risk in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Usable stock with an expiry date inside the horizon, grouped by drug and local government. Quarantined,
            blocked and already expired batches are not counted as usable stock.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {HORIZON_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setHorizonDays(choice)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                horizonDays === choice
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
        note={`use rate from the last ${data?.useWindowDays || 90} days`}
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
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card
              label={`Units expiring in ${horizonDays} days`}
              value={formatQuantity(counts.quantityAtRisk)}
              hint={`${formatQuantity(counts.lines)} drug and local government ${
                counts.lines === 1 ? 'line' : 'lines'
              }`}
              tone={counts.quantityAtRisk > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Likely wastage"
              value={formatQuantity(counts.likelyWastage)}
              hint="Units the local government cannot use before the first expiry date"
              tone={counts.likelyWastage > 0 ? 'danger' : 'default'}
            />
            <Card
              label="High risk lines"
              value={formatQuantity(counts.high)}
              hint={`${formatQuantity(counts.noRecentUse)} of them had no dispensing in 90 days`}
            />
            <Card
              label={`Wastage rate, ${wastage.windowDays || 90} days`}
              value={percent(wastage.wastageRate)}
              hint={`${formatQuantity(wastage.writtenOffUnits)} written off of ${formatQuantity(
                wastage.dispensedUnits
              )} dispensed`}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {['all', 'high', 'medium', 'low'].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRisk(value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                  risk === value
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
                }`}
              >
                {value === 'all' ? 'All risk levels' : value}
              </button>
            ))}
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a drug"
              className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
              aria-label="Find a drug"
            />
          </div>

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Drug</th>
                  <th className="px-3 py-3 font-semibold">Local government</th>
                  <th className="px-3 py-3 text-right font-semibold">Batches</th>
                  <th className="px-3 py-3 text-right font-semibold">Expiring units</th>
                  <th className="px-3 py-3 font-semibold">First expiry</th>
                  <th className="px-3 py-3 text-right font-semibold">Days left</th>
                  <th className="px-3 py-3 text-right font-semibold">Daily use</th>
                  <th className="px-3 py-3 text-right font-semibold">Likely wastage</th>
                  <th className="px-3 py-3 font-semibold">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {visible.map((item) => (
                  <tr
                    key={`${item.localGovernmentId}-${item.drugName}-${item.strength || ''}-${item.dosageForm || ''}`}
                    className="align-top"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{item.drugName}</p>
                      <p className="text-xs text-primary-500">
                        {[item.strength, item.dosageForm, item.unitOfMeasure].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-primary-700">{item.localGovernmentName}</p>
                      <p className="text-xs text-primary-400">{item.localGovernmentCode}</p>
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.batches)}</td>
                    <td className="px-3 py-3 text-right font-semibold text-primary-800">
                      {formatQuantity(item.quantityAtRisk)}
                    </td>
                    <td className="px-3 py-3 text-primary-700">{formatDate(item.earliestExpiry)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.daysLeft === null ? '—' : item.daysLeft}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.dailyUse > 0 ? formatQuantity(item.dailyUse) : 'none'}
                    </td>
                    <td className="px-3 py-3 text-right text-rose-600">{formatQuantity(item.likelyWastage)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          RISK_STYLES[item.risk]
                        }`}
                      >
                        {item.risk}
                      </span>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-xs text-primary-400">
                      <CalendarClock className="mx-auto mb-2 h-5 w-5 text-primary-300" aria-hidden="true" />
                      No stock expires in this horizon with this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <p className="mt-3 text-[11px] text-primary-400">
            Daily use is the dispensed quantity in the last 90 days divided by 90. Likely wastage is the expiring
            quantity that is more than the local government can use before the first expiry date. High risk means some
            stock will expire, or the drug had no dispensing in 90 days.
          </p>
        </>
      )}
    </LgShell>
  );
}
