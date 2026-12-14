import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const SEVERITY_STYLES = {
  high: 'border-rose-200 bg-rose-50 text-rose-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low: 'border-sand-200 bg-sand-50 text-primary-600'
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

export default function StateDataQualityPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState('');
  const [check, setCheck] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    stateAnalyticsService
      .getDataQuality()
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The data quality list could not be loaded.');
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

  const reload = async () => {
    setReloading(true);
    setError('');
    try {
      const result = await stateAnalyticsService.getDataQuality();
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'The data quality list could not be loaded.');
    } finally {
      setReloading(false);
    }
  };

  const items = data?.items || [];

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (check !== 'all' && item.check !== check) {
          return false;
        }
        if (severity !== 'all' && item.severity !== severity) {
          return false;
        }
        if (search.trim()) {
          const text = `${item.drugName || ''} ${item.centreName || ''} ${item.localGovernmentName || ''}`.toLowerCase();
          if (!text.includes(search.trim().toLowerCase())) {
            return false;
          }
        }
        return true;
      }),
    [items, check, severity, search]
  );

  if (loading) {
    return <LoadingScreen message="Checking the data" />;
  }

  const counts = data?.counts || {};
  const checks = data?.checks || [];
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Data quality in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Records that break a rule: no expiry date, expired stock still marked usable, stock with no ledger entry,
            one batch number with two expiry dates, an incomplete drug record, or a centre with no recent movement.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={reloading}
          className="rounded-xl border border-sand-200 bg-white px-3 py-2 text-xs font-semibold text-primary-700 transition hover:bg-primary-50 disabled:opacity-60"
        >
          {reloading ? 'Checking' : 'Check again'}
        </button>
      </div>

      {error ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <StateRefreshStamp refresh={data?.refresh} stale={data?.stale} staleAfterHours={data?.staleAfterHours} />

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
              label="Issues found"
              value={formatQuantity(counts.total)}
              hint={`${formatQuantity(counts.checksWithIssues)} of ${checks.length} checks failed`}
              tone={counts.total > 0 ? 'warn' : 'default'}
            />
            <Card
              label="High severity"
              value={formatQuantity(counts.high)}
              hint="Stock that cannot be planned or traced"
              tone={counts.high > 0 ? 'danger' : 'default'}
            />
            <Card label="Medium severity" value={formatQuantity(counts.medium)} hint="Records to complete or review" />
            <Card
              label="Local governments"
              value={formatQuantity(counts.localGovernments)}
              hint="With at least one issue"
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {checks.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setCheck(check === item.key ? 'all' : item.key)}
                className={`rounded-2xl border p-3 text-left transition ${
                  check === item.key
                    ? 'border-primary-700 bg-primary-50/70'
                    : 'border-sand-200 bg-white hover:bg-primary-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-primary-800">{item.label}</p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      item.count > 0 ? SEVERITY_STYLES[item.severity] : 'border-sand-200 bg-sand-50 text-primary-400'
                    }`}
                  >
                    {formatQuantity(item.count)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-primary-500">{item.hint}</p>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {['all', 'high', 'medium'].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setSeverity(value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                  severity === value
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
                }`}
              >
                {value === 'all' ? 'All levels' : value}
              </button>
            ))}
            {check !== 'all' ? (
              <button
                type="button"
                onClick={() => setCheck('all')}
                className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700"
              >
                Clear check filter
              </button>
            ) : null}
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a drug, centre or local government"
              className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
              aria-label="Find a record"
            />
          </div>

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Issue</th>
                  <th className="px-3 py-3 font-semibold">Where</th>
                  <th className="px-3 py-3 font-semibold">Drug</th>
                  <th className="px-3 py-3 font-semibold">Detail</th>
                  <th className="px-3 py-3 text-right font-semibold">Quantity</th>
                  <th className="px-3 py-3 font-semibold">Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {visible.map((item, position) => (
                  <tr key={`${item.check}-${item.localGovernmentId}-${item.centreName}-${position}`} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{item.checkLabel}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-primary-700">{item.centreName}</p>
                      <p className="text-xs text-primary-400">
                        {item.localGovernmentName} · {item.localGovernmentCode}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-primary-700">{item.drugName || '—'}</td>
                    <td className="px-3 py-3 text-xs text-primary-500">{item.detail}</td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.quantity === null ? '—' : formatQuantity(item.quantity)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          SEVERITY_STYLES[item.severity]
                        }`}
                      >
                        {item.severity}
                      </span>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-primary-400">
                      <ShieldAlert className="mx-auto mb-2 h-5 w-5 text-primary-300" aria-hidden="true" />
                      No issue matches this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <p className="mt-3 text-[11px] text-primary-400">
            {data?.total > data?.shown
              ? `Showing the first ${formatQuantity(data.shown)} of ${formatQuantity(data.total)} issues.`
              : 'All issues are shown.'}{' '}
            This list is advice only. It points at the record to fix; it does not change stock or any record.
          </p>
        </>
      )}
    </LgShell>
  );
}
