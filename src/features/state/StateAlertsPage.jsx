import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  RefreshCw,
  UserPlus
} from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const STATUS_FILTERS = [
  { key: 'open', label: 'Open' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'snoozed', label: 'Snoozed' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' }
];

const SEVERITY_STYLES = {
  critical: 'border-rose-300 bg-rose-100 text-rose-800',
  high: 'border-amber-300 bg-amber-100 text-amber-900',
  medium: 'border-sky-300 bg-sky-100 text-sky-800',
  low: 'border-sand-300 bg-sand-100 text-primary-700'
};

const STATUS_STYLES = {
  open: 'border-primary-200 bg-primary-50 text-primary-700',
  acknowledged: 'border-sky-200 bg-sky-50 text-sky-700',
  snoozed: 'border-amber-200 bg-amber-50 text-amber-800',
  resolved: 'border-emerald-200 bg-emerald-50 text-emerald-700'
};

const ACTION_TEXT = {
  created: 'Created by scan',
  reopened: 'Opened again',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  snoozed: 'Snoozed',
  escalated: 'Escalated',
  resolved: 'Resolved',
  auto_resolved: 'Closed by scan'
};

const RESOLUTION_CODES = [
  { value: 'resolved', label: 'The condition is handled' },
  { value: 'action_taken', label: 'An action removed the cause' },
  { value: 'false_alarm', label: 'This was a false alarm' }
];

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

const coverText = (value) => (value === null || value === undefined ? 'no cover data' : `${value} days`);

export default function StateAlertsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scanning, setScanning] = useState(false);
  const [statusFilter, setStatusFilter] = useState('open');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [action, setAction] = useState(null);
  const [note, setNote] = useState('');
  const [assignee, setAssignee] = useState('');
  const [snoozeDays, setSnoozeDays] = useState(7);
  const [resolutionCode, setResolutionCode] = useState('resolved');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await stateAnalyticsService.getAlerts();
    setData(result);
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    load()
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The alerts could not be loaded.');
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

  const scan = async () => {
    setScanning(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.scanAlerts();
      setData(result);
      setAction(null);
      setNotice(
        result.scan
          ? `The scan is done. ${result.scan.created} new, ${result.scan.reopened} opened again and ${result.scan.cleared} closed because the condition is gone.`
          : 'The scan is done.'
      );
    } catch (scanError) {
      setError(scanError.message || 'The scan could not run.');
    } finally {
      setScanning(false);
    }
  };

  const send = async (item, mode) => {
    setError('');
    setNotice('');
    if (mode !== 'acknowledge' && note.trim().length < 3) {
      setError('Write a short note first. It is kept in the alert history.');
      return;
    }
    if (mode === 'assign' && assignee.trim().length < 2) {
      setError('Write the name of the person who owns this alert.');
      return;
    }
    setSaving(true);
    try {
      let result;
      if (mode === 'acknowledge') {
        result = await stateAnalyticsService.acknowledgeAlert(item.id, {
          note: note.trim() || undefined
        });
      } else if (mode === 'assign') {
        result = await stateAnalyticsService.assignAlert(item.id, {
          assigneeName: assignee.trim(),
          note: note.trim()
        });
      } else if (mode === 'snooze') {
        result = await stateAnalyticsService.snoozeAlert(item.id, {
          days: Number(snoozeDays),
          reason: note.trim()
        });
      } else if (mode === 'escalate') {
        result = await stateAnalyticsService.escalateAlert(item.id, { reason: note.trim() });
      } else {
        result = await stateAnalyticsService.resolveAlert(item.id, {
          resolutionCode,
          note: note.trim()
        });
      }
      setData(result);
      setAction(null);
      setNote('');
      setAssignee('');
      const label = {
        acknowledge: 'acknowledged',
        assign: 'assigned',
        snooze: 'snoozed',
        escalate: 'escalated',
        resolve: 'resolved'
      }[mode];
      setNotice(`The alert is ${label}. The history keeps the person, the time and the note.`);
    } catch (sendError) {
      setError(sendError.message || 'The action could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const items = data?.items || [];
  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && item.category !== categoryFilter) {
          return false;
        }
        if (severityFilter !== 'all' && item.severity !== severityFilter) {
          return false;
        }
        return true;
      }),
    [items, statusFilter, categoryFilter, severityFilter]
  );

  if (loading && !data) {
    return <LoadingScreen message="Loading the alerts" />;
  }

  const counts = data?.counts || {};
  const stateName = data?.state?.name || 'the state';
  const newestSeen = items.reduce(
    (latest, item) =>
      !latest || new Date(item.lastSeenAt).getTime() > new Date(latest).getTime()
        ? item.lastSeenAt
        : latest,
    null
  );

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Alerts in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Stockouts, low cover, expiry risk, excess stock and old numbers. A scan reads the state data and writes only
            this list. It moves no stock and changes no other record.
          </p>
        </div>
        {canManage ? (
          <Button type="button" onClick={scan} disabled={scanning}>
            <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} aria-hidden="true" />
            {scanning ? 'Scanning' : 'Scan now'}
          </Button>
        ) : null}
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
        {newestSeen ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            Newest signal {formatDateTime(newestSeen)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            No alert yet
          </span>
        )}
        {data?.refresh ? (
          <span className="text-primary-400">
            Last number refresh {formatDateTime(data.refresh.finishedAt)}
            {data.stale ? ' · stale' : ''}
          </span>
        ) : (
          <span className="text-primary-400">No number refresh yet</span>
        )}
        <span className="text-primary-400">rule {data?.ruleVersion || 'v1'}</span>
      </div>

      {data?.stale ? (
        <div className="mt-4">
          <Alert tone="warning">
            The state numbers are old. The scan still works, but a stale data alert is added and every confidence is low.
            Press Refresh numbers on the State overview page.
          </Alert>
        </div>
      ) : null}

      {!data?.hasData ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white p-6 text-center">
          <Bell className="mx-auto mb-2 h-6 w-6 text-primary-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-primary-800">There is no alert yet</p>
          <p className="mx-auto mt-1 max-w-lg text-xs text-primary-500">
            A scan looks at stock, dispensing, expiry dates and the time of the last state refresh. A clean state gets
            no alert.
          </p>
          {canManage ? (
            <div className="mt-4 flex justify-center">
              <Button type="button" onClick={scan} disabled={scanning}>
                <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} aria-hidden="true" />
                {scanning ? 'Scanning' : 'Run the first scan'}
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-primary-400">Ask the system admin to run the first scan.</p>
          )}
        </section>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card
              label="Open alerts"
              value={formatQuantity(counts.open)}
              hint={`${formatQuantity(counts.acknowledged)} acknowledged, ${formatQuantity(
                counts.snoozed
              )} snoozed`}
              tone={counts.open > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Critical"
              value={formatQuantity(counts.critical)}
              hint={`${formatQuantity(counts.high)} high severity in the live list`}
              tone={counts.critical > 0 ? 'warn' : 'default'}
            />
            <Card
              label="No owner"
              value={formatQuantity(counts.unassigned)}
              hint="Live alerts with no person assigned"
              tone={counts.unassigned > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Resolved"
              value={formatQuantity(counts.resolved)}
              hint={
                counts.deliveryFailures > 0
                  ? `${counts.deliveryFailures} alerts with a failed delivery`
                  : 'History is kept after a condition is gone'
              }
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setStatusFilter(filter.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === filter.key
                    ? 'border-primary-700 bg-primary-700 text-white'
                    : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
                }`}
              >
                {filter.label}
                {filter.key !== 'all' ? ` (${counts[filter.key] || 0})` : ` (${counts.total || 0})`}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1 text-primary-600">
              Category
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
              >
                <option value="all">All categories</option>
                {(data.byCategory || []).map((category) => (
                  <option key={category.key} value={category.key}>
                    {category.label} ({category.open})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 text-primary-600">
              Severity
              <select
                value={severityFilter}
                onChange={(event) => setSeverityFilter(event.target.value)}
                className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
              >
                <option value="all">All severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <span className="text-primary-400">
              {visible.length} of {items.length} alerts shown
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {visible.map((item) => (
              <section key={item.id} className="rounded-2xl border border-sand-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-primary-800">{item.title}</p>
                    <p className="mt-0.5 text-xs text-primary-500">
                      {item.categoryLabel}
                      {item.localGovernmentName ? ` · ${item.localGovernmentName}` : ''}
                      {item.strength ? ` · ${item.strength}` : ''}
                      {item.dosageForm ? ` · ${item.dosageForm}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        SEVERITY_STYLES[item.severity]
                      }`}
                    >
                      {item.severity}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_STYLES[item.status]
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.escalationCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        {item.escalationCount}
                      </span>
                    ) : null}
                  </div>
                </div>

                <p className="mt-2 text-xs text-primary-600">{item.detail}</p>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-primary-400">Quantity</p>
                    <p className="font-semibold text-primary-800">
                      {item.quantity === null ? 'state wide' : `${formatQuantity(item.quantity)} units`}
                    </p>
                  </div>
                  <div>
                    <p className="text-primary-400">Cover or days left</p>
                    <p className="font-semibold text-primary-800">{coverText(item.coverDays)}</p>
                  </div>
                  <div>
                    <p className="text-primary-400">Owner</p>
                    <p className="font-semibold text-primary-800">{item.assigneeName || 'No owner'}</p>
                  </div>
                  <div>
                    <p className="text-primary-400">Seen</p>
                    <p className="font-semibold text-primary-800">
                      {item.timesSeen} scan{item.timesSeen === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-primary-400">
                  First seen {formatDateTime(item.firstSeenAt)} · last seen {formatDateTime(item.lastSeenAt)} · rule{' '}
                  {item.ruleVersion}
                  {item.snoozedUntil && item.status === 'snoozed'
                    ? ` · snoozed until ${formatDateTime(item.snoozedUntil)}${
                        item.snoozeEnded ? ' (the time has passed; scan again)' : ''
                      }`
                    : ''}
                </p>
                {item.status === 'resolved' ? (
                  <p className="mt-2 rounded-xl border border-sand-200 bg-primary-50/40 px-3 py-2 text-xs text-primary-600">
                    Resolved{item.resolvedByName ? ` by ${item.resolvedByName}` : ''}
                    {item.resolvedAt ? ` on ${formatDateTime(item.resolvedAt)}` : ''} ·{' '}
                    {item.resolutionCode === 'condition_cleared'
                      ? 'The condition was not found in a later scan'
                      : item.resolutionCode}
                    {item.resolutionNote ? `: ${item.resolutionNote}` : ''}
                  </p>
                ) : null}

                {item.delivery.failures > 0 ? (
                  <p className="mt-2 text-[11px] font-semibold text-rose-700">
                    {item.delivery.failures} delivery attempt{item.delivery.failures === 1 ? '' : 's'} failed. Open the
                    alert centre to see it.
                  </p>
                ) : null}

                <details className="mt-3 rounded-xl border border-sand-200 bg-primary-50/30 px-3 py-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-primary-600">
                    History ({item.events.length})
                  </summary>
                  <ul className="mt-2 space-y-1 text-[11px] text-primary-500">
                    {item.events.length === 0 ? (
                      <li>No history yet.</li>
                    ) : (
                      item.events.map((event) => (
                        <li key={event.id}>
                          <span className="font-semibold text-primary-700">
                            {ACTION_TEXT[event.action] || event.action}
                          </span>
                          {event.actorName ? ` by ${event.actorName}` : ''} · {formatDateTime(event.createdAt)}
                          {event.note ? ` · ${event.note}` : ''}
                        </li>
                      ))
                    )}
                  </ul>
                </details>

                {canManage && item.status !== 'resolved' ? (
                  action && action.id === item.id ? (
                    <div className="mt-3 rounded-xl border border-primary-200 bg-primary-50/40 p-3">
                      {action.mode === 'assign' ? (
                        <label className="block text-xs font-semibold text-primary-700">
                          Person who owns this alert
                          <input
                            type="text"
                            value={assignee}
                            onChange={(event) => setAssignee(event.target.value)}
                            maxLength={120}
                            placeholder="For example: the state planner"
                            className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                          />
                        </label>
                      ) : null}
                      {action.mode === 'snooze' ? (
                        <label className="block text-xs font-semibold text-primary-700">
                          Snooze for
                          <select
                            value={snoozeDays}
                            onChange={(event) => setSnoozeDays(Number(event.target.value))}
                            className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                          >
                            {[1, 3, 7, 14, 30].map((days) => (
                              <option key={days} value={days}>
                                {days} day{days === 1 ? '' : 's'}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {action.mode === 'resolve' ? (
                        <label className="block text-xs font-semibold text-primary-700">
                          Resolution
                          <select
                            value={resolutionCode}
                            onChange={(event) => setResolutionCode(event.target.value)}
                            className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                          >
                            {RESOLUTION_CODES.map((code) => (
                              <option key={code.value} value={code.value}>
                                {code.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      <label className="mt-2 block text-xs font-semibold text-primary-700">
                        {action.mode === 'snooze' || action.mode === 'escalate' ? 'Reason' : 'Note'}
                        {action.mode === 'acknowledge' ? ' (optional)' : ''}
                        <input
                          type="text"
                          value={note}
                          onChange={(event) => setNote(event.target.value)}
                          maxLength={500}
                          placeholder="For example: the state planner is checking the stock"
                          className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                        />
                      </label>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          onClick={() => send(item, action.mode)}
                          disabled={saving}
                        >
                          {saving ? 'Saving' : 'Save'}
                        </Button>
                        <button
                          type="button"
                          onClick={() => {
                            setAction(null);
                            setNote('');
                            setAssignee('');
                          }}
                          className="text-xs font-semibold text-primary-500 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                      <p className="mt-2 text-[11px] text-primary-400">
                        The alert action is a note in this list only. It moves no stock and changes no record outside
                        the alert centre.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      {item.status === 'open' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAction({ id: item.id, mode: 'acknowledge' });
                            setNote('');
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-primary-300 bg-white px-3 py-1 font-semibold text-primary-700 hover:bg-primary-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Acknowledge
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setAction({ id: item.id, mode: 'assign' });
                          setNote('');
                          setAssignee('');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-sand-300 bg-white px-3 py-1 font-semibold text-primary-700 hover:bg-primary-50"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAction({ id: item.id, mode: 'snooze' });
                          setNote('');
                          setSnoozeDays(7);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Snooze
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAction({ id: item.id, mode: 'escalate' });
                          setNote('');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-white px-3 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        Escalate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAction({ id: item.id, mode: 'resolve' });
                          setNote('');
                          setResolutionCode('resolved');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 font-semibold text-emerald-700 hover:bg-emerald-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Resolve
                      </button>
                    </div>
                  )
                ) : null}
              </section>
            ))}

            {visible.length === 0 ? (
              <div className="rounded-2xl border border-sand-200 bg-white px-4 py-8 text-center text-xs text-primary-400">
                No alert matches these filters.
              </div>
            ) : null}
          </div>

          <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-primary-800">What this list says and does not say</h2>
            <ul className="mt-2 space-y-1 text-xs text-primary-500">
              {(data.caveats || []).map((caveat) => (
                <li key={caveat} className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{caveat}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-primary-400">
              Escalate moves the severity one step up: low to medium, medium to high, high to critical. A snoozed alert
              opens again when its time ends and the next scan still finds the condition.
            </p>
          </section>
        </>
      )}

      {!canManage ? (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-primary-400">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Your account can see the alerts. A person with the state refresh right can scan and answer them.
        </p>
      ) : null}
    </LgShell>
  );
}
