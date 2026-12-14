import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import StateRefreshStamp from './StateRefreshStamp.jsx';
import { formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const SEVERITY_STYLES = {
  critical: 'border-rose-200 bg-rose-50 text-rose-700',
  high: 'border-amber-200 bg-amber-50 text-amber-700',
  medium: 'border-sand-200 bg-sand-50 text-primary-600'
};

const SEVERITY_LABELS = {
  critical: 'No centre has stock',
  high: 'Half of the centres or more',
  medium: 'Some centres'
};

const severityRank = (item, filter) => filter === 'all' || item.severity === filter;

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

export default function StateShortagesPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState('');
  const [severity, setSeverity] = useState('all');
  const [localGovernmentId, setLocalGovernmentId] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    stateAnalyticsService
      .getShortages()
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The stockout list could not be loaded.');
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
      const result = await stateAnalyticsService.getShortages();
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'The stockout list could not be loaded.');
    } finally {
      setReloading(false);
    }
  };

  const items = data?.items || [];

  const localGovernments = useMemo(() => {
    const map = new Map();
    items.forEach((item) => map.set(item.localGovernmentId, item.localGovernmentName));
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  const visible = items.filter((item) => {
    if (!severityRank(item, severity)) {
      return false;
    }
    if (localGovernmentId !== 'all' && item.localGovernmentId !== localGovernmentId) {
      return false;
    }
    if (search.trim() && !item.drugName.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  if (loading) {
    return <LoadingScreen message="Loading the stockout list" />;
  }

  const counts = data?.counts || {};
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Stockouts in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            A drug is out of stock when no centre of a local government has usable stock, but the drug is still on the
            centre catalogue. Open requisitions for the same drug are shown as waiting units.
          </p>
        </div>
        <Button type="button" onClick={reload} disabled={reloading}>
          <RefreshCw className={`h-4 w-4 ${reloading ? 'animate-spin' : ''}`} aria-hidden="true" />
          {reloading ? 'Loading' : 'Reload'}
        </Button>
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
              label="Drugs out of stock"
              value={formatQuantity(counts.drugs)}
              hint={`${counts.drugs === 1 ? 'drug' : 'drugs'} in ${counts.localGovernments} local ${
                counts.localGovernments === 1 ? 'government' : 'governments'
              }`}
              tone={counts.drugs > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Local government and drug lines"
              value={formatQuantity(counts.lines)}
              hint="Each line is one drug in one local government"
            />
            <Card
              label="Critical lines"
              value={formatQuantity(counts.critical)}
              hint="No centre in the local government has stock"
              tone={counts.critical > 0 ? 'danger' : 'default'}
            />
            <Card
              label="Units waiting"
              value={formatQuantity(counts.waitingUnits)}
              hint="Units on open requisitions for these drugs"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {['all', 'critical', 'high', 'medium'].map((value) => (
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
            <select
              value={localGovernmentId}
              onChange={(event) => setLocalGovernmentId(event.target.value)}
              className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
              aria-label="Filter by local government"
            >
              <option value="all">All local governments</option>
              {localGovernments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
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
                  <th className="px-3 py-3 text-right font-semibold">Centres without stock</th>
                  <th className="px-3 py-3 text-right font-semibold">Stock left</th>
                  <th className="px-3 py-3 text-right font-semibold">Units waiting</th>
                  <th className="px-3 py-3 font-semibold">Level</th>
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
                    <td className="px-3 py-3 text-right font-semibold text-rose-600">
                      {item.centresWithoutStock} of {item.centresTotal}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{formatQuantity(item.availableQuantity)}</td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {item.waitingQuantity > 0 ? formatQuantity(item.waitingQuantity) : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        title={SEVERITY_LABELS[item.severity]}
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
                      <AlertTriangle className="mx-auto mb-2 h-5 w-5 text-primary-300" aria-hidden="true" />
                      No drug matches this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <p className="mt-3 text-[11px] text-primary-400">
            Level: critical means no centre has stock. High means half of the centres or more have no stock. Medium means
            fewer than half of the centres have no stock.
          </p>
        </>
      )}
    </LgShell>
  );
}
