import { useEffect, useMemo, useState } from 'react';
import { Boxes } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatDate, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const TARGET_CHOICES = [60, 90, 120];

const LEVEL_STYLES = {
  slow: 'border-amber-200 bg-amber-50 text-amber-700',
  excess: 'border-sky-200 bg-sky-50 text-sky-700'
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

export default function StateExcessPage() {
  const [targetDays, setTargetDays] = useState(90);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    stateAnalyticsService
      .getExcessStock({ targetDays })
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'Excess stock could not be loaded.');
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
  }, [targetDays]);

  const items = data?.items || [];

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (level !== 'all' && item.level !== level) {
          return false;
        }
        if (search.trim() && !item.drugName.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
        return true;
      }),
    [items, level, search]
  );

  if (loading && !data) {
    return <LoadingScreen message="Loading excess stock" />;
  }

  const counts = data?.counts || {};
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Excess and slow-moving stock in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Usable stock per drug and local government that covers more than the target, or that had no dispensing in
            the window. A shelf life flag shows lines that may expire before use.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {TARGET_CHOICES.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setTargetDays(choice)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                targetDays === choice
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
              }`}
            >
              {choice} day target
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
        note={`use rate from the last ${data?.windowDays || 90} days`}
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
              label="Lines above target"
              value={formatQuantity(counts.lines)}
              hint="Each line is one drug in one local government"
              tone={counts.lines > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Slow moving"
              value={formatQuantity(counts.slow)}
              hint="Stock on hand with no dispensing in the window"
              tone={counts.slow > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Units above target"
              value={formatQuantity(counts.unitsAboveTarget)}
              hint={`More than ${targetDays} days of cover`}
            />
            <Card
              label="With shelf life risk"
              value={formatQuantity(counts.withShelfLifeRisk)}
              hint="Stock that may expire before it is used"
              tone={counts.withShelfLifeRisk > 0 ? 'danger' : 'default'}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {['all', 'slow', 'excess'].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setLevel(value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                  level === value
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
                }`}
              >
                {value === 'all' ? 'All lines' : value === 'slow' ? 'Slow moving' : 'Above target'}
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
                  <th className="px-3 py-3 text-right font-semibold">On hand</th>
                  <th className="px-3 py-3 text-right font-semibold">Daily use</th>
                  <th className="px-3 py-3 text-right font-semibold">Cover</th>
                  <th className="px-3 py-3 text-right font-semibold">Above target</th>
                  <th className="px-3 py-3 font-semibold">First expiry</th>
                  <th className="px-3 py-3 text-right font-semibold">Days left</th>
                  <th className="px-3 py-3 font-semibold">Line</th>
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
                    <td className="px-3 py-3 text-right font-semibold text-primary-800">
                      {formatQuantity(item.quantity)}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.dailyUse > 0 ? formatQuantity(item.dailyUse) : 'none'}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.coverDays === null ? 'no use' : `${item.coverDays} d`}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.aboveTarget)}</td>
                    <td className="px-3 py-3 text-primary-700">{formatDate(item.earliestExpiry)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.daysLeft === null ? '—' : item.daysLeft}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          LEVEL_STYLES[item.level]
                        }`}
                      >
                        {item.level === 'slow' ? 'slow' : 'above target'}
                      </span>
                      {item.shelfLifeRisk ? (
                        <span className="ml-1 inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          shelf life
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-xs text-primary-400">
                      <Boxes className="mx-auto mb-2 h-5 w-5 text-primary-300" aria-hidden="true" />
                      No line matches this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <p className="mt-3 text-[11px] text-primary-400">
            Daily use is the dispensed quantity in the last 90 days divided by 90. Cover is the stock on hand divided by
            the daily use. A slow-moving line has no dispensing in 90 days. Stock above the target cover is stock that
            is more than {targetDays} days of use. This page is advice only; it moves no stock.
          </p>
        </>
      )}
    </LgShell>
  );
}
