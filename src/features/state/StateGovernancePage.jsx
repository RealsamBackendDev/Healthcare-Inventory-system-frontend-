import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, Scale, ScrollText } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const ACTION_LABELS = {
  'threshold.created': 'Threshold change asked',
  'threshold.approved': 'Threshold approved',
  'refresh.completed': 'State numbers refreshed',
  'forecast.run': 'Forecast run',
  'advice.built': 'Advice built',
  'advice.decided': 'Advice answered',
  'alerts.scanned': 'Alert scan',
  'alert.acknowledged': 'Alert acknowledged',
  'alert.assigned': 'Alert assigned',
  'alert.snoozed': 'Alert snoozed',
  'alert.escalated': 'Alert escalated',
  'alert.resolved': 'Alert resolved',
  'coordination.created': 'Coordination request sent',
  'coordination.answered': 'Coordination request answered',
  'coordination.closed': 'Coordination request closed',
  'scenario.created': 'Scenario saved',
  'scenario.run': 'Scenario run',
  'report.exported': 'Report downloaded',
  'drilldown.local_government': 'Local government detail opened',
  'drilldown.centre': 'Centre detail opened',
  'pilot.check_saved': 'Pilot review saved',
  'pilot.status_changed': 'Pilot status changed'
};

const STATUS_STYLES = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  retired: 'border-sand-300 bg-sand-100 text-primary-600'
};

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

export default function StateGovernancePage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);
  const canApprove = hasPermission(PERMISSIONS.STATE_ANALYTICS_GOVERN);

  const [thresholds, setThresholds] = useState(null);
  const [audit, setAudit] = useState(null);
  const [lgs, setLgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [auditFilter, setAuditFilter] = useState('');
  const [form, setForm] = useState({
    thresholdKey: 'coverage_days_min',
    value: '',
    localGovernmentId: '',
    drugCategory: '',
    note: ''
  });

  const load = useCallback(async () => {
    const [thresholdData, auditData] = await Promise.all([
      stateAnalyticsService.getThresholds(),
      stateAnalyticsService.getAuditEvents()
    ]);
    setThresholds(thresholdData);
    setAudit(auditData);
    return thresholdData;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      load(),
      stateAnalyticsService.getLgComparison().catch(() => ({ items: [] }))
    ])
      .then(([, comparison]) => {
        if (active) {
          setLgs(comparison.items || []);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The governance pages could not be loaded.');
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
  }, [load]);

  const definitions = thresholds?.definitions || [];
  const chosen = definitions.find((item) => item.key === form.thresholdKey);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.createThreshold({
        thresholdKey: form.thresholdKey,
        value: Number(form.value),
        localGovernmentId: form.localGovernmentId || null,
        drugCategory: form.drugCategory || null,
        note: form.note || null
      });
      setThresholds(result);
      setShowForm(false);
      setForm({
        thresholdKey: 'coverage_days_min',
        value: '',
        localGovernmentId: '',
        drugCategory: '',
        note: ''
      });
      await stateAnalyticsService.getAuditEvents().then(setAudit);
      setNotice('The change is saved and waits for approval.');
    } catch (saveError) {
      setError(saveError.message || 'The threshold could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (thresholdId) => {
    setApproving(thresholdId);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.approveThreshold(thresholdId);
      setThresholds(result);
      await stateAnalyticsService.getAuditEvents().then(setAudit);
      setNotice('The threshold is approved and now in use.');
    } catch (approveError) {
      setError(approveError.message || 'The threshold could not be approved.');
    } finally {
      setApproving('');
    }
  };

  const pending = (thresholds?.items || []).filter((item) => item.status === 'pending');
  const others = (thresholds?.items || []).filter((item) => item.status !== 'pending');
  const events = useMemo(() => {
    const items = audit?.items || [];
    if (!auditFilter) {
      return items;
    }
    const needle = auditFilter.toLowerCase();
    return items.filter(
      (item) =>
        item.action.toLowerCase().includes(needle) ||
        String(item.detail || '').toLowerCase().includes(needle) ||
        String(item.actorName || '').toLowerCase().includes(needle)
    );
  }, [audit, auditFilter]);

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading governance" />
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Governance</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              Set the thresholds that the state rules use, and read who did what. A change waits
              for approval before it takes effect.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                load().catch(() => null);
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canManage ? (
              <Button type="button" onClick={() => setShowForm((open) => !open)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Change a threshold
              </Button>
            ) : null}
          </div>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <Card
            label="Approved now"
            value={thresholds?.counts.approved || 0}
            hint="Values in use for this state"
          />
          <Card
            label="Waiting for approval"
            value={pending.length}
            hint="Changes that are not in use yet"
            tone={pending.length > 0 ? 'warn' : 'default'}
          />
          <Card
            label="Audit events"
            value={audit?.counts.total || 0}
            hint="The last 200 actions of this state"
          />
        </div>

        {showForm && canManage ? (
          <form
            onSubmit={submit}
            className="space-y-4 rounded-2xl border border-sand-200 bg-white p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Threshold</span>
                <select
                  value={form.thresholdKey}
                  onChange={(event) => setField('thresholdKey', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                >
                  {definitions.map((definition) => (
                    <option key={definition.key} value={definition.key}>
                      {definition.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">
                  Value{chosen ? ` (${chosen.unit})` : ''}
                </span>
                <input
                  type="number"
                  min={chosen ? chosen.min : 0}
                  max={chosen ? chosen.max : 100000}
                  value={form.value}
                  onChange={(event) => setField('value', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  required
                />
                {chosen ? (
                  <span className="mt-1 block text-[11px] text-primary-400">
                    Allowed from {chosen.min} to {chosen.max} {chosen.unit}. The default is{' '}
                    {chosen.fallback} {chosen.unit}.
                  </span>
                ) : null}
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Scope</span>
                <select
                  value={form.localGovernmentId}
                  onChange={(event) => setField('localGovernmentId', event.target.value)}
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                >
                  <option value="">Whole state</option>
                  {lgs.map((lg) => (
                    <option key={lg.localGovernmentId} value={lg.localGovernmentId}>
                      {lg.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-primary-700">Drug category (optional)</span>
                <input
                  type="text"
                  value={form.drugCategory}
                  onChange={(event) => setField('drugCategory', event.target.value)}
                  placeholder="For example: essential"
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  maxLength={80}
                />
              </label>
              <label className="block text-sm sm:col-span-2">
                <span className="font-semibold text-primary-700">Why this change</span>
                <input
                  type="text"
                  value={form.note}
                  onChange={(event) => setField('note', event.target.value)}
                  placeholder="The reason for the new value"
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                  maxLength={500}
                />
              </label>
            </div>
            <p className="text-xs text-primary-400">
              The change is saved as waiting. A person with the state settings right approves it,
              and then it is in use.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving' : 'Save for approval'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {pending.length > 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
            <p className="text-sm font-bold text-amber-900">Waiting for approval</p>
            <ul className="mt-3 space-y-2">
              {pending.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-primary-800">
                      {item.label}: {item.value} {item.unit}
                    </p>
                    <p className="text-[11px] text-primary-500">
                      {item.localGovernmentName || 'Whole state'}
                      {item.drugCategory ? ` · ${item.drugCategory}` : ''} · asked by{' '}
                      {item.createdByName || 'a planner'} on {formatDateTime(item.createdAt)}
                    </p>
                    {item.note ? (
                      <p className="text-[11px] text-primary-400">{item.note}</p>
                    ) : null}
                  </div>
                  {canApprove ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => approve(item.id)}
                      disabled={approving === item.id}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {approving === item.id ? 'Approving' : 'Approve'}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
          <div className="flex items-center gap-2 border-b border-sand-100 px-4 py-3">
            <Scale className="h-4 w-4 text-leaf-600" aria-hidden="true" />
            <p className="text-sm font-bold text-primary-800">Thresholds in use</p>
          </div>
          <table className="min-w-full text-sm">
            <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
              <tr>
                <th className="px-4 py-2">Rule</th>
                <th className="px-4 py-2">Value</th>
                <th className="px-4 py-2">Scope</th>
                <th className="px-4 py-2">Version</th>
                <th className="px-4 py-2">Approved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-100">
              {(thresholds?.effective || []).map((item) => (
                <tr key={item.key}>
                  <td className="px-4 py-2 font-medium text-primary-800">{item.label}</td>
                  <td className="px-4 py-2">
                    {item.value} {item.unit}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        item.source === 'approved'
                          ? STATUS_STYLES.approved
                          : STATUS_STYLES.retired
                      }`}
                    >
                      {item.source === 'approved' ? 'Approved' : 'Default'}
                    </span>
                  </td>
                  <td className="px-4 py-2">{item.version || '—'}</td>
                  <td className="px-4 py-2">
                    {item.source === 'approved' ? 'In use' : 'Not set by the state'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
            A value set for one local government or one category can be different from the state
            value. The list below keeps every change with its dates.
          </p>
        </div>

        {others.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
            <div className="border-b border-sand-100 px-4 py-3">
              <p className="text-sm font-bold text-primary-800">Threshold history</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                  <tr>
                    <th className="px-4 py-2">Rule</th>
                    <th className="px-4 py-2">Value</th>
                    <th className="px-4 py-2">Scope</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">From</th>
                    <th className="px-4 py-2">To</th>
                    <th className="px-4 py-2">Person</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {others.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2">{item.label}</td>
                      <td className="px-4 py-2">
                        {item.value} {item.unit}
                      </td>
                      <td className="px-4 py-2">
                        {item.localGovernmentName || 'Whole state'}
                        {item.drugCategory ? ` · ${item.drugCategory}` : ''}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            STATUS_STYLES[item.status] || STATUS_STYLES.retired
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-2">{item.effectiveFrom}</td>
                      <td className="px-4 py-2">{item.effectiveTo || 'Open'}</td>
                      <td className="px-4 py-2 text-xs">
                        <p>{item.createdByName || '—'}</p>
                        <p className="text-primary-400">
                          {item.approvedByName ? `Approved by ${item.approvedByName}` : 'Not approved'}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-leaf-600" aria-hidden="true" />
              <p className="text-sm font-bold text-primary-800">Audit trail</p>
            </div>
            <input
              type="search"
              value={auditFilter}
              onChange={(event) => setAuditFilter(event.target.value)}
              placeholder="Filter by action, person or detail"
              className="w-full max-w-xs rounded-xl border border-sand-300 px-3 py-1.5 text-xs sm:w-64"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Who</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {events.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-primary-500">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-4 py-2 text-xs">{item.actorName || '—'}</td>
                    <td className="px-4 py-2">
                      <p className="text-xs font-semibold text-primary-700">
                        {ACTION_LABELS[item.action] || item.action}
                      </p>
                      <p className="text-[11px] text-primary-400">{item.entityType}</p>
                    </td>
                    <td className="px-4 py-2 text-xs text-primary-600">{item.detail || '—'}</td>
                  </tr>
                ))}
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-primary-400">
                      No event yet. A state action writes one here.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
            {(audit?.caveats || []).join(' ')}
          </p>
        </div>
      </div>
    </LgShell>
  );
}
