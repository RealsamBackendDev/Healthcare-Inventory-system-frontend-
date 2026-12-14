import { useCallback, useEffect, useState } from 'react';
import { CalendarRange, RefreshCw, SlidersHorizontal } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const HORIZONS = [30, 60, 90];

const CONFIDENCE_STYLES = {
  high: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  medium: 'border-sky-200 bg-sky-50 text-sky-700',
  low: 'border-amber-200 bg-amber-50 text-amber-700',
  none: 'border-rose-200 bg-rose-50 text-rose-700'
};

const CONFIDENCE_TEXT = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  none: 'No forecast'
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

const rangeText = (line) => {
  if (line.lowerQuantity === null || line.upperQuantity === null) {
    return '—';
  }
  return `${formatQuantity(line.lowerQuantity)} – ${formatQuantity(line.upperQuantity)}`;
};

export default function StateForecastPage() {
  const { hasPermission } = useAuth();
  const canPlan = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [runs, setRuns] = useState([]);
  const [meta, setMeta] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [horizon, setHorizon] = useState(90);
  const [scope, setScope] = useState('state');
  const [running, setRunning] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ quantity: '', rationale: '' });
  const [saving, setSaving] = useState(false);

  const loadRuns = useCallback(async () => {
    const result = await stateAnalyticsService.listForecastRuns();
    setMeta(result);
    const items = result.items || [];
    setRuns(items);
    return items;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadRuns()
      .then(async (items) => {
        if (!active || items.length === 0) {
          return;
        }
        const job = await stateAnalyticsService.getForecastRun(items[0].id);
        if (active) {
          setDetail(job);
          setHorizon(job.run.horizonDays);
          setScope(job.localGovernmentId || 'state');
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The forecast could not be loaded.');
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
  }, [loadRuns]);

  const startForecast = async (targetHorizon) => {
    setRunning(true);
    setError('');
    setNotice('');
    try {
      const job = await stateAnalyticsService.runForecast({ horizonDays: targetHorizon });
      setDetail(job);
      setHorizon(targetHorizon);
      setScope(job.localGovernmentId || 'state');
      await loadRuns();
      setNotice(`A new forecast for ${targetHorizon} days is ready.`);
    } catch (runError) {
      setError(runError.message || 'The forecast could not be run.');
    } finally {
      setRunning(false);
    }
  };

  const openEditor = (line) => {
    setEditing(line);
    setEditForm({
      quantity: line.plannedQuantity === null ? '' : String(line.plannedQuantity),
      rationale: line.override ? line.override.rationale : ''
    });
  };

  const saveOverride = async (event) => {
    event.preventDefault();
    if (!editing) {
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const job = await stateAnalyticsService.saveForecastOverride(detail.run.id, {
        drugKey: editing.drugKey,
        localGovernmentId: editing.localGovernmentId || null,
        adjustedQuantity: editForm.quantity,
        rationale: editForm.rationale
      });
      setDetail(job);
      setEditing(null);
      setNotice('The planning number is saved. The original forecast is still shown next to it.');
    } catch (saveError) {
      setError(saveError.message || 'The planning number could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !detail) {
    return <LoadingScreen message="Loading the forecast" />;
  }

  const stateName = detail?.state?.name || meta?.state?.name || 'the state';
  const counts = detail?.counts || {};
  const lines = detail
    ? scope === 'state'
      ? detail.lines
      : detail.localGovernmentLines.filter((line) => line.localGovernmentId === scope)
    : [];
  const scopeLabel =
    scope === 'state'
      ? 'All local governments'
      : detail?.localGovernments?.find((lg) => lg.id === scope)?.name || 'Local government';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Demand forecast in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Expected dispensing per drug for a planning horizon. It uses dispensing history only and shows its method,
            its range and its confidence.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {HORIZONS.map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setHorizon(choice)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                horizon === choice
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

      {notice ? (
        <div className="mt-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {detail?.run ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
            Forecast made {formatDateTime(detail.run.generatedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            No forecast yet
          </span>
        )}
        {detail?.run?.requestedByName ? (
          <span className="text-primary-400">by {detail.run.requestedByName}</span>
        ) : null}
        {detail?.run ? (
          <span className="text-primary-400">
            {detail.run.methodLabel} · method {detail.run.methodVersion} · horizon {detail.run.horizonDays} days
          </span>
        ) : null}
        {detail?.run ? (
          <select
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
            aria-label="Scope of the forecast lines"
          >
            <option value="state">All local governments</option>
            {(detail.localGovernments || []).map((lg) => (
              <option key={lg.id} value={lg.id}>
                {lg.name}
              </option>
            ))}
          </select>
        ) : null}
        {canPlan ? (
          <Button type="button" onClick={() => startForecast(horizon)} disabled={running}>
            <RefreshCw className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} aria-hidden="true" />
            {running ? 'Running' : `Run forecast for ${horizon} days`}
          </Button>
        ) : null}
      </div>

      {detail?.run?.staleSource ? (
        <div className="mt-4">
          <Alert tone="warning">
            The state numbers were old when this forecast ran. Every confidence is low. Press Refresh numbers on the
            State overview page, then run the forecast again.
          </Alert>
        </div>
      ) : null}

      {!detail ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white p-6 text-center">
          <CalendarRange className="mx-auto mb-2 h-6 w-6 text-primary-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-primary-800">There is no forecast yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-primary-500">
            A forecast reads the dispensing and stock records of every local government in the state. It changes no
            stock and creates no order.
          </p>
          {canPlan ? (
            <div className="mt-4 flex justify-center">
              <Button type="button" onClick={() => startForecast(horizon)} disabled={running}>
                <RefreshCw className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} aria-hidden="true" />
                {running ? 'Running' : `Run the first forecast for ${horizon} days`}
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-primary-400">Ask the system admin to run the first forecast.</p>
          )}
        </section>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card
              label={`Expected units in ${detail.run.horizonDays} days`}
              value={formatQuantity(counts.expectedUnits)}
              hint="Sum of the forecast lines, not a purchase order"
            />
            <Card
              label="Drugs with a forecast"
              value={formatQuantity(counts.drugs - counts.suppressed)}
              hint={`${counts.drugs} drugs in the scope`}
            />
            <Card
              label="Low confidence"
              value={formatQuantity(counts.lowConfidence)}
              hint="Little history or uneven months; review these by hand"
              tone={counts.lowConfidence > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Planner adjustments"
              value={formatQuantity(counts.overrides)}
              hint="Lines where a planner set a different planning number"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-primary-500">
            <p>
              Scope: <span className="font-semibold text-primary-700">{scopeLabel}</span>
              {detail.shown < detail.counts.drugs && scope === 'state'
                ? ` · showing the first ${detail.shown} of ${detail.counts.drugs} drugs`
                : ''}
            </p>
            <p>{runs.length} saved forecast{runs.length === 1 ? '' : 's'}</p>
          </div>

          {editing ? (
            <form
              onSubmit={saveOverride}
              className="mt-4 rounded-2xl border border-primary-200 bg-primary-50/40 p-4"
            >
              <div className="flex items-start gap-2">
                <SlidersHorizontal className="mt-0.5 h-4 w-4 text-primary-500" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-primary-800">
                    Adjust the planning number for {editing.drugName}
                  </p>
                  <p className="mt-0.5 text-xs text-primary-500">
                    The original forecast stays visible. The reason is kept with the number.
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-primary-700">
                  Planned units for {detail.run.horizonDays} days
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editForm.quantity}
                    onChange={(event) => setEditForm({ ...editForm, quantity: event.target.value })}
                    className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                  />
                </label>
                <label className="text-xs font-semibold text-primary-700">
                  Reason
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={500}
                    value={editForm.rationale}
                    onChange={(event) => setEditForm({ ...editForm, rationale: event.target.value })}
                    placeholder="For example: a new clinic opens next month"
                    className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                  />
                </label>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving' : 'Save planning number'}
                </Button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full border border-sand-200 bg-white px-3 py-1 text-xs font-semibold text-primary-600 hover:bg-primary-50"
                >
                  Cancel
                </button>
                <span className="text-xs text-primary-400">
                  Forecast was {formatQuantity(editing.expectedQuantity)} units
                </span>
              </div>
            </form>
          ) : null}

          <section className="mt-4 overflow-x-auto rounded-2xl border border-sand-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-primary-50/60 text-[11px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Drug</th>
                  <th className="px-3 py-3 text-right font-semibold">Forecast</th>
                  <th className="px-3 py-3 text-right font-semibold">Range</th>
                  <th className="px-3 py-3 font-semibold">Confidence</th>
                  <th className="px-3 py-3 font-semibold">Method</th>
                  <th className="px-3 py-3 text-right font-semibold">Stock now</th>
                  <th className="px-3 py-3 text-right font-semibold">Cover</th>
                  <th className="px-3 py-3 text-right font-semibold">Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {lines.map((line) => (
                  <tr key={`${line.localGovernmentId || 'state'}-${line.drugKey}`} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary-800">{line.drugName}</p>
                      <p className="text-xs text-primary-500">
                        {[line.strength, line.dosageForm, line.unitOfMeasure].filter(Boolean).join(' · ')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-primary-400">{line.basis}</p>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-primary-800">
                      {line.expectedQuantity === null ? '—' : formatQuantity(line.expectedQuantity)}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">{rangeText(line)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          CONFIDENCE_STYLES[line.confidence]
                        }`}
                      >
                        {CONFIDENCE_TEXT[line.confidence] || line.confidence}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-primary-600">{line.methodLabel}</td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {formatQuantity(line.usableQuantity)}
                    </td>
                    <td className="px-3 py-3 text-right text-primary-700">
                      {line.stockCoverDays === null ? 'no use' : `${line.stockCoverDays} d`}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <p className="font-semibold text-primary-800">
                        {line.plannedQuantity === null ? '—' : formatQuantity(line.plannedQuantity)}
                      </p>
                      {line.override ? (
                        <p className="text-[10px] font-semibold text-amber-700">
                          adjusted from {formatQuantity(line.override.originalQuantity)}
                        </p>
                      ) : null}
                      {canPlan ? (
                        <button
                          type="button"
                          onClick={() => openEditor(line)}
                          className="mt-1 text-[11px] font-semibold text-primary-600 underline-offset-2 hover:underline"
                        >
                          Adjust
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-primary-400">
                      <CalendarRange className="mx-auto mb-2 h-5 w-5 text-primary-300" aria-hidden="true" />
                      No forecast line in this scope.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </section>

          <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-primary-800">What this forecast says and does not say</h2>
            <ul className="mt-2 space-y-1 text-xs text-primary-500">
              {(detail.caveats || []).map((caveat) => (
                <li key={caveat} className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{caveat}</span>
                </li>
              ))}
              {detail.run.summary ? (
                <li className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{detail.run.summary}</span>
                </li>
              ) : null}
            </ul>
            <p className="mt-3 text-[11px] text-primary-400">
              A low confidence line needs a person to look at it. The range is advice, not a guarantee. This page
              changes no stock and creates no order.
            </p>
          </section>
        </>
      )}
    </LgShell>
  );
}
