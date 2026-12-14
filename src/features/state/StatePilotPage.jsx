import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDateTime } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const STATUS_STYLES = {
  passed: 'bg-leaf-100 text-leaf-800',
  failed: 'bg-red-100 text-red-700',
  pending: 'bg-sand-100 text-primary-600',
  off: 'bg-red-100 text-red-700',
  pilot: 'bg-amber-100 text-amber-800',
  live: 'bg-leaf-100 text-leaf-800'
};

const Badge = ({ status, label }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
      STATUS_STYLES[status] || STATUS_STYLES.pending
    }`}
  >
    {label}
  </span>
);

const Card = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-sand-200 bg-white p-4">
    <p className="text-[11px] uppercase tracking-[0.14em] text-primary-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-primary-800">{value}</p>
    <p className="mt-1 text-xs text-primary-500">{hint}</p>
  </div>
);

export default function StatePilotPage() {
  const { hasPermission } = useAuth();
  const canGovern = hasPermission(PERMISSIONS.STATE_ANALYTICS_GOVERN);

  const [readiness, setReadiness] = useState(null);
  const [access, setAccess] = useState(null);
  const [quality, setQuality] = useState(null);
  const [monitoring, setMonitoring] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [busyArea, setBusyArea] = useState('');

  const load = useCallback(async () => {
    const [readinessData, accessData, qualityData, monitoringData] = await Promise.all([
      stateAnalyticsService.getPilotReadiness(),
      stateAnalyticsService.getPilotAccess(),
      stateAnalyticsService.getPilotDataQuality(),
      stateAnalyticsService.getPilotMonitoring()
    ]);
    setReadiness(readinessData);
    setAccess(accessData);
    setQuality(qualityData);
    setMonitoring(monitoringData);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    load()
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The pilot page could not be loaded.');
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

  const control = readiness?.control;

  const reload = async () => {
    setError('');
    setNotice('');
    await load();
  };

  const saveCheck = async (area) => {
    const draft = drafts[area] || {};
    if (!draft.note || draft.note.trim().length < 3) {
      setError('Write a short note before you save a review.');
      return;
    }
    setBusyArea(area);
    setError('');
    setNotice('');
    try {
      const data = await stateAnalyticsService.savePilotCheck({
        area,
        status: draft.status || 'pending',
        note: draft.note,
        evidence: draft.evidence || null
      });
      setReadiness(data);
      setDrafts((current) => ({ ...current, [area]: {} }));
      setNotice('The review is saved with its note, its evidence and your name.');
    } catch (saveError) {
      setError(saveError.message || 'The review could not be saved.');
    } finally {
      setBusyArea('');
    }
  };

  const changeStatus = async (status) => {
    if (statusNote.trim().length < 3) {
      setError('Write a short note before you change the pilot status.');
      return;
    }
    setStatusBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await stateAnalyticsService.setPilotStatus({ status, note: statusNote });
      setReadiness(data.readiness);
      setStatusNote('');
      setNotice('The pilot status is saved and written to the audit trail.');
    } catch (statusError) {
      setError(statusError.message || 'The pilot status could not be saved.');
    } finally {
      setStatusBusy(false);
    }
  };

  const people = access?.items || [];
  const rules = quality?.byRule || [];
  const monitoringData = monitoring || readiness?.monitoring || null;
  const ready = readiness?.ready;
  const summary = useMemo(() => {
    if (!readiness) {
      return '';
    }
    if (ready) {
      return 'All five areas passed. The pilot can start.';
    }
    return `${readiness.counts.passed} of ${readiness.counts.areas} areas passed.`;
  }, [readiness, ready]);

  if (loading) {
    return (
      <LgShell>
        <LoadingScreen message="Loading the pilot page" />
      </LgShell>
    );
  }

  return (
    <LgShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-primary-900">Pilot readiness</h2>
            <p className="mt-1 max-w-3xl text-sm text-primary-500">
              The state pilot starts only after five reviews pass: access, data quality, training,
              monitoring and rollback. The switch stops every write to the state layer, and the last
              good numbers stay on screen.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={reload}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <div className="grid gap-3 sm:grid-cols-4">
          <Card
            label="Pilot status"
            value={<Badge status={control?.status} label={control?.statusLabel || 'Pilot'} />}
            hint={
              control?.updatedByName
                ? `${control.updatedByName}, ${formatDateTime(control.updatedAt)}`
                : 'The default is pilot'
            }
          />
          <Card label="Reviews passed" value={`${readiness?.counts.passed || 0}/5`} hint={summary} />
          <Card
            label="People with a state right"
            value={access?.counts.people || 0}
            hint={`${access?.counts.refreshRights || 0} hold the refresh right`}
          />
          <Card
            label="Open alerts"
            value={monitoringData?.alerts.open || 0}
            hint={`${monitoringData?.alerts.openBySeverity.critical || 0} critical`}
          />
        </div>

        <div className="rounded-2xl border border-sand-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-leaf-600" aria-hidden="true" />
              <p className="text-sm font-bold text-primary-800">Pilot switch and rollback</p>
            </div>
            <Badge status={control?.status} label={control?.statusLabel || 'Pilot'} />
          </div>
          <p className="mt-2 text-sm text-primary-600">
            Switched off stops every write: refresh, forecast, advice, alert scan, scenario,
            threshold, export and coordination answer. Reads keep the last completed refresh. Go live
            is a note only; it changes no number.
          </p>
          {control?.note ? (
            <p className="mt-1 text-xs text-primary-500">Last note: {control.note}</p>
          ) : null}
          {canGovern ? (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="block min-w-[240px] flex-1 text-sm">
                <span className="font-semibold text-primary-700">Note for the change</span>
                <input
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  placeholder="Why the pilot changes, and who agreed"
                  className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                />
              </label>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => changeStatus('pilot')}
                disabled={statusBusy}
              >
                Pilot on
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => changeStatus('live')}
                disabled={statusBusy}
              >
                Go live
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => changeStatus('off')}
                disabled={statusBusy}
              >
                Switch off
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-xs text-primary-400">
              The state settings right is needed to change the switch and to sign off a review.
            </p>
          )}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-bold text-primary-800">The five reviews</p>
          {(readiness?.areas || []).map((area) => {
            const draft = drafts[area.key] || {};
            return (
              <div key={area.key} className="rounded-2xl border border-sand-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <ClipboardCheck className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                      <p className="text-sm font-bold text-primary-800">{area.name}</p>
                      <Badge status={area.status} label={area.statusLabel} />
                    </div>
                    <p className="mt-1 max-w-3xl text-xs text-primary-500">{area.description}</p>
                  </div>
                  <p className="text-[11px] text-primary-400">
                    {area.checkedByName
                      ? `${area.checkedByName}, ${formatDateTime(area.checkedAt)}`
                      : 'No sign-off yet'}
                  </p>
                </div>

                <ul className="mt-2 space-y-1 text-xs text-primary-600">
                  {(area.facts || []).map((fact) => (
                    <li key={fact}>• {fact}</li>
                  ))}
                </ul>

                {area.note ? (
                  <p className="mt-2 rounded-xl bg-sand-50 px-3 py-2 text-xs text-primary-600">
                    Note: {area.note}
                    {area.evidence ? ` Evidence: ${area.evidence}` : ''}
                  </p>
                ) : null}

                {canGovern ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-[140px_1fr_1fr_auto] sm:items-end">
                    <label className="block text-xs">
                      <span className="font-semibold text-primary-600">Result</span>
                      <select
                        value={draft.status || area.status}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [area.key]: { ...current[area.key], status: event.target.value }
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-sand-300 px-2 py-2 text-sm"
                      >
                        <option value="pending">Not reviewed</option>
                        <option value="passed">Passed</option>
                        <option value="failed">Failed</option>
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-primary-600">Note</span>
                      <input
                        value={draft.note || ''}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [area.key]: { ...current[area.key], note: event.target.value }
                          }))
                        }
                        placeholder="What was checked, and by whom"
                        className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-primary-600">Evidence (optional)</span>
                      <input
                        value={draft.evidence || ''}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [area.key]: { ...current[area.key], evidence: event.target.value }
                          }))
                        }
                        placeholder="Training date, file or meeting"
                        className="mt-1 w-full rounded-xl border border-sand-300 px-3 py-2 text-sm"
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => saveCheck(area.key)}
                      disabled={busyArea === area.key}
                    >
                      Save
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {(readiness?.blockers || []).length > 0 ? (
          <Alert tone="warning">
            Before sign-off: {readiness.blockers.join(' ')}
          </Alert>
        ) : null}

        {monitoringData ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-sand-200 bg-white p-4">
              <p className="text-sm font-bold text-primary-800">Refresh health</p>
              <p className="mt-2 text-sm text-primary-600">
                {monitoringData.runs.total} runs in the last {monitoringData.windowDays} days.{' '}
                {monitoringData.runs.failed} failed, {monitoringData.runs.completed} completed.
              </p>
              <p className="mt-1 text-xs text-primary-500">
                Average time {monitoringData.runs.averageDurationMs} ms. Last good refresh:{' '}
                {monitoringData.refresh ? formatDateTime(monitoringData.refresh.finishedAt) : 'none'}
                {monitoringData.stale ? ' (old)' : ''}.
              </p>
            </div>
            <div className="rounded-2xl border border-sand-200 bg-white p-4">
              <p className="text-sm font-bold text-primary-800">Data quality by rule</p>
              <table className="mt-2 min-w-full text-xs">
                <tbody className="divide-y divide-sand-100">
                  {rules.map((rule) => (
                    <tr key={rule.key}>
                      <td className="py-1 pr-2 text-primary-600">{rule.label}</td>
                      <td className="py-1 text-right font-semibold text-primary-800">
                        {rule.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-primary-400">
                {quality?.counts.total || 0} issues in total, {quality?.counts.high || 0} high.
              </p>
            </div>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
          <div className="flex items-center gap-2 border-b border-sand-100 px-4 py-3">
            <Users className="h-4 w-4 text-leaf-600" aria-hidden="true" />
            <p className="text-sm font-bold text-primary-800">Who holds a state right</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-sand-50 text-left text-xs uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-4 py-2">Person</th>
                  <th className="px-4 py-2">Role</th>
                  <th className="px-4 py-2">Local government</th>
                  <th className="px-4 py-2">Rights</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {people.map((person) => (
                  <tr key={person.userId}>
                    <td className="px-4 py-2">
                      <p className="font-semibold text-primary-700">{person.fullName}</p>
                      <p className="text-[11px] text-primary-400">{person.email}</p>
                    </td>
                    <td className="px-4 py-2 text-xs text-primary-600">{person.roleName}</td>
                    <td className="px-4 py-2 text-xs text-primary-600">
                      {person.localGovernmentName}
                    </td>
                    <td className="px-4 py-2 text-xs text-primary-600">
                      {person.permissions
                        .map((code) => code.replace('state_analytics.', ''))
                        .join(', ')}
                    </td>
                  </tr>
                ))}
                {people.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-primary-400">
                      No active member of this state holds a state right yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="border-t border-sand-100 px-4 py-2 text-[11px] text-primary-400">
            {(access?.caveats || []).join(' ')}
          </p>
        </div>

        <p className="text-[11px] text-primary-400">
          {(readiness?.caveats || []).join(' ')}
        </p>
      </div>
    </LgShell>
  );
}
