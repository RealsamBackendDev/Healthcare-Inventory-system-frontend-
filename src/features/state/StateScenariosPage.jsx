import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlaskConical, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const emptyLine = () => ({
  donorLocalGovernmentId: '',
  recipientLocalGovernmentId: '',
  drugKey: '',
  drugName: '',
  strength: '',
  dosageForm: '',
  unitOfMeasure: '',
  quantity: ''
});

const Card = ({ label, value, hint, tone = 'default' }) => {
  const toneClass =
    tone === 'warn' ? 'border-amber-200 bg-amber-50/60' : 'border-sand-200 bg-white';
  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
      <p className="mt-1 text-xs text-primary-500">{hint}</p>
    </div>
  );
};

const coverText = (value) => (value === null || value === undefined ? 'No use' : `${value} days`);

export default function StateScenariosPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [data, setData] = useState(null);
  const [options, setOptions] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [form, setForm] = useState({
    name: '',
    note: '',
    safetyDays: 15,
    targetCoverDays: 30,
    minShelfDays: 30,
    lines: [emptyLine()]
  });

  const loadList = useCallback(async () => {
    const result = await stateAnalyticsService.getScenarios();
    setData(result);
    return result;
  }, []);

  const loadDetail = useCallback(async (scenarioId) => {
    const result = await stateAnalyticsService.getScenario(scenarioId);
    setSelected(result.scenario);
    return result.scenario;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      loadList(),
      stateAnalyticsService.getScenarioOptions().catch(() => null)
    ])
      .then(([list, optionData]) => {
        if (!active) {
          return;
        }
        setOptions(optionData);
        if (list.items.length > 0) {
          loadDetail(list.items[0].id).catch(() => null);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The scenarios could not be loaded.');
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
  }, [loadList, loadDetail]);

  const localGovernments = options?.localGovernments || [];
  const stockLines = options?.items || [];

  const drugChoicesFor = (donorId) =>
    stockLines.filter((line) => line.localGovernmentId === donorId);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const setLine = (position, key, value) =>
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line, index) =>
        index === position ? { ...line, [key]: value } : line
      )
    }));

  const pickDrug = (position, drugKey) => {
    const line = form.lines[position];
    const choice = drugChoicesFor(line.donorLocalGovernmentId).find(
      (item) => item.drugKey === drugKey
    );
    setForm((current) => ({
      ...current,
      lines: current.lines.map((item, index) =>
        index === position
          ? {
              ...item,
              drugKey,
              drugName: choice ? choice.drugName : '',
              strength: choice ? choice.strength || '' : '',
              dosageForm: choice ? choice.dosageForm || '' : '',
              unitOfMeasure: choice ? choice.unitOfMeasure || '' : ''
            }
          : item
      )
    }));
  };

  const addLine = () => setForm((current) => ({ ...current, lines: [...current.lines, emptyLine()] }));

  const removeLine = (position) =>
    setForm((current) => ({
      ...current,
      lines: current.lines.filter((line, index) => index !== position)
    }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        name: form.name,
        note: form.note || undefined,
        assumptions: {
          safetyDays: Number(form.safetyDays),
          targetCoverDays: Number(form.targetCoverDays),
          minShelfDays: Number(form.minShelfDays)
        },
        allocations: form.lines
          .filter((line) => line.donorLocalGovernmentId && line.recipientLocalGovernmentId)
          .map((line) => ({
            donorLocalGovernmentId: line.donorLocalGovernmentId,
            recipientLocalGovernmentId: line.recipientLocalGovernmentId,
            drugName: line.drugName,
            strength: line.strength || null,
            dosageForm: line.dosageForm || null,
            unitOfMeasure: line.unitOfMeasure || null,
            quantity: Number(line.quantity)
          }))
      };
      const result = await stateAnalyticsService.createScenario(payload);
      setSelected(result.scenario);
      setShowForm(false);
      setForm({
        name: '',
        note: '',
        safetyDays: 15,
        targetCoverDays: 30,
        minShelfDays: 30,
        lines: [emptyLine()]
      });
      await loadList();
      setNotice('The scenario is saved. Run it to see the effect.');
    } catch (saveError) {
      setError(saveError.message || 'The scenario could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const run = async () => {
    if (!selected) {
      return;
    }
    setRunning(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.runScenario(selected.id);
      setSelected(result.scenario);
      await loadList();
      setNotice('The scenario ran. The saved result is below.');
    } catch (runError) {
      setError(runError.message || 'The scenario could not run.');
    } finally {
      setRunning(false);
    }
  };

  const openScenario = async (scenarioId) => {
    setError('');
    setNotice('');
    try {
      await loadDetail(scenarioId);
    } catch (loadError) {
      setError(loadError.message || 'That scenario could not be loaded.');
    }
  };

  const summary = selected?.summary || null;
  const totals = useMemo(() => {
    const items = data?.items || [];
    return {
      scenarios: items.length,
      applied: items.reduce((sum, item) => sum + (item.summary?.appliedLines || 0), 0),
      blocked: items.reduce((sum, item) => sum + (item.summary?.blockedLines || 0), 0),
      moved: items.reduce((sum, item) => sum + (item.summary?.movedUnits || 0), 0)
    };
  }, [data]);

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading scenarios" />
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Scenarios</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              Plan stock movements between local governments and compare the state before and
              after. A scenario is a plan only. It moves no stock.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                loadList().catch(() => null);
                stateAnalyticsService
                  .getScenarioOptions()
                  .then(setOptions)
                  .catch(() => null);
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Button type="button" onClick={() => setShowForm((open) => !open)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New scenario
              </Button>
            ) : null}
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card label="Scenarios" value={totals.scenarios} hint="Saved what-if plans" />
          <Card label="Applied lines" value={totals.applied} hint="Lines the rules allow" />
          <Card
            label="Blocked lines"
            value={totals.blocked}
            hint="Lines that break a rule"
            tone={totals.blocked > 0 ? 'warn' : 'default'}
          />
          <Card
            label="Units moved"
            value={formatQuantity(totals.moved)}
            hint="In the saved results, not in stock"
          />
        </div>

        {showForm && canManage ? (
          <form onSubmit={submit} className="space-y-4 rounded-2xl border border-sand-200 bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Name</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) => setField('name', event.target.value)}
                  placeholder="For example: Move paracetamol to LG B"
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  required
                  minLength={3}
                  maxLength={160}
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Note</span>
                <input
                  type="text"
                  value={form.note}
                  onChange={(event) => setField('note', event.target.value)}
                  placeholder="Why this plan"
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  maxLength={1000}
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Safety stock (days)</span>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={form.safetyDays}
                  onChange={(event) => setField('safetyDays', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Target cover (days)</span>
                <input
                  type="number"
                  min="7"
                  max="180"
                  value={form.targetCoverDays}
                  onChange={(event) => setField('targetCoverDays', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Shelf rule (days)</span>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={form.minShelfDays}
                  onChange={(event) => setField('minShelfDays', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-primary-700">Planned movements</p>
              {form.lines.map((line, position) => {
                const choices = drugChoicesFor(line.donorLocalGovernmentId);
                return (
                  <div
                    key={position}
                    className="grid gap-2 rounded-xl border border-sand-200 bg-sand-50/60 p-3 sm:grid-cols-2 lg:grid-cols-5"
                  >
                    <label className="block text-xs">
                      <span className="text-primary-500">From</span>
                      <select
                        value={line.donorLocalGovernmentId}
                        onChange={(event) => {
                          setLine(position, 'donorLocalGovernmentId', event.target.value);
                          setLine(position, 'drugKey', '');
                          setLine(position, 'drugName', '');
                        }}
                        className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-1.5 text-sm"
                        required
                      >
                        <option value="">Choose</option>
                        {localGovernments.map((lg) => (
                          <option key={lg.id} value={lg.id}>
                            {lg.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="text-primary-500">To</span>
                      <select
                        value={line.recipientLocalGovernmentId}
                        onChange={(event) =>
                          setLine(position, 'recipientLocalGovernmentId', event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-1.5 text-sm"
                        required
                      >
                        <option value="">Choose</option>
                        {localGovernments
                          .filter((lg) => lg.id !== line.donorLocalGovernmentId)
                          .map((lg) => (
                            <option key={lg.id} value={lg.id}>
                              {lg.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="text-primary-500">Drug with stock at the donor</span>
                      <select
                        value={line.drugKey}
                        onChange={(event) => pickDrug(position, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-1.5 text-sm"
                        required
                      >
                        <option value="">Choose</option>
                        {choices.map((choice) => (
                          <option key={choice.drugKey} value={choice.drugKey}>
                            {choice.drugName}
                            {choice.strength ? ` ${choice.strength}` : ''} ·{' '}
                            {formatQuantity(choice.quantity)} units
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="text-primary-500">Quantity</span>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={line.quantity}
                        onChange={(event) => setLine(position, 'quantity', event.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-1.5 text-sm"
                        required
                      />
                    </label>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => removeLine(position)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sand-300 px-2 py-1.5 text-xs text-primary-600 hover:bg-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
              <Button type="button" variant="outline" onClick={addLine}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add line
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving' : 'Save scenario'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-100 px-4 py-3">
              <p className="text-sm font-bold text-primary-800">Saved scenarios</p>
            </div>
            <ul className="divide-y divide-sand-100">
              {(data?.items || []).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openScenario(item.id)}
                    className={`w-full px-4 py-3 text-left transition hover:bg-primary-50 ${
                      selected?.id === item.id ? 'bg-primary-50' : ''
                    }`}
                  >
                    <p className="text-sm font-semibold text-primary-800">{item.name}</p>
                    <p className="mt-0.5 text-xs text-primary-500">
                      {item.status === 'run' ? 'Run' : 'Draft'} ·{' '}
                      {item.summary ? `${item.summary.appliedLines} applied lines` : 'Not run yet'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-primary-400">
                      {item.runAt ? formatDateTime(item.runAt) : formatDateTime(item.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
              {(data?.items || []).length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-primary-400">
                  No scenario yet. Make one to compare a plan with the current state.
                </li>
              ) : null}
            </ul>
          </div>

          <div className="space-y-4">
            {selected ? (
              <>
                <div className="rounded-2xl border border-sand-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold text-primary-900">{selected.name}</p>
                      <p className="mt-1 text-xs text-primary-500">
                        {selected.status === 'run'
                          ? `Last run ${formatDateTime(selected.runAt)} by ${selected.runByName || 'a planner'}`
                          : 'Not run yet'}
                        {selected.createdByName ? ` · Made by ${selected.createdByName}` : ''}
                      </p>
                      {selected.note ? (
                        <p className="mt-2 text-sm text-primary-600">{selected.note}</p>
                      ) : null}
                    </div>
                    {canManage ? (
                      <Button type="button" onClick={run} disabled={running}>
                        <Play className="h-4 w-4" aria-hidden="true" />
                        {running ? 'Running' : 'Run scenario'}
                      </Button>
                    ) : null}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-primary-600">
                    <span className="rounded-full border border-sand-200 px-2 py-1">
                      Safety stock {selected.assumptions?.safetyDays ?? 15} days
                    </span>
                    <span className="rounded-full border border-sand-200 px-2 py-1">
                      Target cover {selected.assumptions?.targetCoverDays ?? 30} days
                    </span>
                    <span className="rounded-full border border-sand-200 px-2 py-1">
                      Shelf rule {selected.assumptions?.minShelfDays ?? 30} days
                    </span>
                    <span className="rounded-full border border-sand-200 px-2 py-1">
                      Rule {selected.ruleVersion}
                    </span>
                  </div>
                </div>

                {summary ? (
                  <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
                    <div className="border-b border-sand-100 px-4 py-3">
                      <p className="text-sm font-bold text-primary-800">Before and after</p>
                      <p className="mt-0.5 text-xs text-primary-500">
                        The same drugs across every local government of the state.
                      </p>
                    </div>
                    <table className="min-w-full text-sm">
                      <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                        <tr>
                          <th className="px-4 py-2">Measure</th>
                          <th className="px-4 py-2">Before</th>
                          <th className="px-4 py-2">After</th>
                          <th className="px-4 py-2">Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        <tr>
                          <td className="px-4 py-2">Lines without stock</td>
                          <td className="px-4 py-2">{summary.before.linesWithoutStock}</td>
                          <td className="px-4 py-2">{summary.after.linesWithoutStock}</td>
                          <td className="px-4 py-2">{summary.change.linesWithoutStock}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2">
                            Lines below {summary.assumptions.targetCoverDays} days of cover
                          </td>
                          <td className="px-4 py-2">{summary.before.linesBelowTarget}</td>
                          <td className="px-4 py-2">{summary.after.linesBelowTarget}</td>
                          <td className="px-4 py-2">{summary.change.linesBelowTarget}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2">Units that expire inside 30 days</td>
                          <td className="px-4 py-2">{formatQuantity(summary.before.unitsAtRisk)}</td>
                          <td className="px-4 py-2">{formatQuantity(summary.after.unitsAtRisk)}</td>
                          <td className="px-4 py-2">{formatQuantity(summary.change.unitsAtRisk)}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2">Units moved</td>
                          <td className="px-4 py-2">0</td>
                          <td className="px-4 py-2">{formatQuantity(summary.movedUnits)}</td>
                          <td className="px-4 py-2">{formatQuantity(summary.movedUnits)}</td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
                      {summary.appliedLines} applied lines, {summary.blockedLines} blocked lines,{' '}
                      {summary.drugs} drugs. The baseline is the usable stock and the dispensing of
                      the last 90 days.
                    </p>
                  </div>
                ) : null}

                <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
                  <div className="border-b border-sand-100 px-4 py-3">
                    <p className="text-sm font-bold text-primary-800">Planned movements</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                        <tr>
                          <th className="px-4 py-2">Drug</th>
                          <th className="px-4 py-2">From</th>
                          <th className="px-4 py-2">To</th>
                          <th className="px-4 py-2">Quantity</th>
                          <th className="px-4 py-2">Donor cover</th>
                          <th className="px-4 py-2">Receiver cover</th>
                          <th className="px-4 py-2">Result</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        {(selected.results.length > 0
                          ? selected.results
                          : selected.allocations.map((line) => ({ ...line, applied: null }))
                        ).map((line) => (
                          <tr key={line.id}>
                            <td className="px-4 py-2">
                              <p className="font-medium text-primary-800">{line.drugName}</p>
                              <p className="text-[11px] text-primary-400">
                                {[line.strength, line.dosageForm].filter(Boolean).join(' · ') ||
                                  'No strength or form'}
                              </p>
                            </td>
                            <td className="px-4 py-2">{line.donorLocalGovernmentName}</td>
                            <td className="px-4 py-2">{line.recipientLocalGovernmentName}</td>
                            <td className="px-4 py-2">
                              {formatQuantity(line.plannedQuantity ?? line.quantity)}
                            </td>
                            <td className="px-4 py-2">
                              {line.applied === null
                                ? 'Not run'
                                : `${coverText(line.donorCoverBefore)} → ${coverText(
                                    line.donorCoverAfter
                                  )}`}
                            </td>
                            <td className="px-4 py-2">
                              {line.applied === null
                                ? 'Not run'
                                : `${coverText(line.recipientCoverBefore)} → ${coverText(
                                    line.recipientCoverAfter
                                  )}`}
                            </td>
                            <td className="px-4 py-2">
                              {line.applied === null ? (
                                <span className="text-xs text-primary-400">Not run</span>
                              ) : line.applied ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  Applied
                                </span>
                              ) : (
                                <div className="space-y-1">
                                  <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                    Blocked
                                  </span>
                                  {(line.warnings || []).map((warning) => (
                                    <p key={warning} className="text-[11px] text-rose-600">
                                      {warning}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                        {selected.allocations.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-sm text-primary-400">
                              This scenario has no movement yet.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-sand-300 bg-white p-10 text-center">
                <FlaskConical className="mx-auto h-8 w-8 text-primary-300" aria-hidden="true" />
                <p className="mt-3 text-sm text-primary-500">
                  Choose a scenario on the left, or make a new one.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-sand-200 bg-white p-4">
          <p className="text-sm font-bold text-primary-800">How a scenario works</p>
          <ul className="mt-2 space-y-1 text-xs text-primary-500">
            {(options?.caveats || []).map((caveat) => (
              <li key={caveat}>· {caveat}</li>
            ))}
          </ul>
        </div>
      </div>
    </LgShell>
  );
}
