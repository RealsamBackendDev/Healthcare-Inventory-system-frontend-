import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Handshake, Plus, RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const TYPES = [
  { value: 'review', label: 'Review' },
  { value: 'redistribution', label: 'Redistribution discussion' },
  { value: 'shortage', label: 'Shortage' },
  { value: 'data_quality', label: 'Data quality' }
];

const URGENCIES = [
  { value: 'routine', label: 'Routine' },
  { value: 'soon', label: 'Soon' },
  { value: 'urgent', label: 'Urgent' }
];

const STATUS_STYLES = {
  open: 'border-primary-200 bg-primary-50 text-primary-700',
  accepted: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  declined: 'border-rose-200 bg-rose-50 text-rose-700',
  closed: 'border-sand-300 bg-sand-100 text-primary-700'
};

const URGENCY_STYLES = {
  routine: 'border-sand-300 bg-white text-primary-600',
  soon: 'border-amber-300 bg-amber-50 text-amber-800',
  urgent: 'border-rose-300 bg-rose-50 text-rose-700'
};

const ACTION_TEXT = {
  created: 'Request sent',
  accepted: 'Accepted by the local government',
  declined: 'Declined by the local government',
  closed: 'Closed by the state'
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

export default function StateCoordinationPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [data, setData] = useState(null);
  const [lgs, setLgs] = useState([]);
  const [accepted, setAccepted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    localGovernmentId: '',
    requestType: 'review',
    urgency: 'routine',
    title: '',
    message: '',
    dueInDays: 7,
    recommendationId: ''
  });
  const [closing, setClosing] = useState(null);
  const [closeNote, setCloseNote] = useState('');

  const load = useCallback(async () => {
    const result = await stateAnalyticsService.getCoordinationRequests();
    setData(result);
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      load(),
      stateAnalyticsService.getLgComparison().catch(() => ({ items: [] })),
      stateAnalyticsService.getAdvice().catch(() => ({ items: [] }))
    ])
      .then(([, comparison, advice]) => {
        if (!active) {
          return;
        }
        setLgs(comparison.items || []);
        setAccepted((advice.items || []).filter((item) => item.status === 'accepted'));
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || 'The requests could not be loaded.');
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

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const pickAdvice = (id) => {
    const line = accepted.find((item) => item.id === id);
    setForm((current) => ({
      ...current,
      recommendationId: id,
      localGovernmentId: line ? line.localGovernmentId : current.localGovernmentId,
      requestType: line && line.type === 'redistribution' ? 'redistribution' : 'review',
      title:
        line && !current.title
          ? `Review ${line.drugName}${line.strength ? ` ${line.strength}` : ''}`
          : current.title
    }));
  };

  const submit = async () => {
    setError('');
    setNotice('');
    if (!form.localGovernmentId) {
      setError('Choose the local government that must answer.');
      return;
    }
    if (form.title.trim().length < 3 || form.message.trim().length < 3) {
      setError('Write a short title and a short message.');
      return;
    }
    setSaving(true);
    try {
      const result = await stateAnalyticsService.createCoordinationRequest({
        localGovernmentId: form.localGovernmentId,
        requestType: form.requestType,
        urgency: form.urgency,
        title: form.title.trim(),
        message: form.message.trim(),
        dueInDays: Number(form.dueInDays) || undefined,
        recommendationId: form.recommendationId || undefined
      });
      setData(result);
      setShowForm(false);
      setForm({
        localGovernmentId: '',
        requestType: 'review',
        urgency: 'routine',
        title: '',
        message: '',
        dueInDays: 7,
        recommendationId: ''
      });
      setNotice('The request is sent. The local government sees it in State requests and answers there.');
    } catch (saveError) {
      setError(saveError.message || 'The request could not be sent.');
    } finally {
      setSaving(false);
    }
  };

  const close = async (item) => {
    if (closeNote.trim().length < 3) {
      setError('Write a short closing note first.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await stateAnalyticsService.closeCoordinationRequest(item.id, {
        note: closeNote.trim()
      });
      setData(result);
      setClosing(null);
      setCloseNote('');
      setNotice('The request is closed. The history keeps every step.');
    } catch (closeError) {
      setError(closeError.message || 'The request could not be closed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <LoadingScreen message="Loading the requests" />;
  }

  const counts = data?.counts || {};
  const items = (data?.items || []).filter(
    (item) => statusFilter === 'all' || item.status === statusFilter
  );
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Coordination requests in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Ask a local government to review a drug, a shortage or a possible transfer. The local government answers in
            its own inbox. A request moves no stock and approves nothing.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            onClick={() => {
              setShowForm((open) => !open);
              setError('');
            }}
          >
            {showForm ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {showForm ? 'Close the form' : 'New request'}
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

      {showForm && canManage ? (
        <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-primary-800">New request</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="text-xs font-semibold text-primary-700">
              Local government
              <select
                value={form.localGovernmentId}
                onChange={(event) => setField('localGovernmentId', event.target.value)}
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              >
                <option value="">Choose one</option>
                {lgs.map((lg) => (
                  <option key={lg.localGovernmentId || lg.id} value={lg.localGovernmentId || lg.id}>
                    {lg.localGovernmentName || lg.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-primary-700">
              Type
              <select
                value={form.requestType}
                onChange={(event) => setField('requestType', event.target.value)}
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              >
                {TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-primary-700">
              Urgency
              <select
                value={form.urgency}
                onChange={(event) => setField('urgency', event.target.value)}
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              >
                {URGENCIES.map((urgency) => (
                  <option key={urgency.value} value={urgency.value}>
                    {urgency.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-primary-700">
              Answer due in
              <select
                value={form.dueInDays}
                onChange={(event) => setField('dueInDays', Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              >
                {[3, 7, 14, 30].map((days) => (
                  <option key={days} value={days}>
                    {days} days
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-primary-700 sm:col-span-2">
              From accepted advice (optional)
              <select
                value={form.recommendationId}
                onChange={(event) => pickAdvice(event.target.value)}
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              >
                <option value="">No advice; a free request</option>
                {accepted.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.drugName} · {line.localGovernmentName} · {formatQuantity(line.quantity)} units ·{' '}
                    {line.type === 'redistribution' ? 'transfer' : 'purchase'}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-primary-700 sm:col-span-2 xl:col-span-3">
              Title
              <input
                type="text"
                value={form.title}
                onChange={(event) => setField('title', event.target.value)}
                maxLength={160}
                placeholder="For example: review the amoxicillin cover"
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              />
            </label>
            <label className="text-xs font-semibold text-primary-700 sm:col-span-2 xl:col-span-3">
              Message
              <textarea
                value={form.message}
                onChange={(event) => setField('message', event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Say what the local government must check or decide. Do not promise a transfer."
                className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" onClick={submit} disabled={saving}>
              {saving ? 'Sending' : 'Send request'}
            </Button>
            <span className="text-[11px] text-primary-400">
              The local government answers. An accepted request still needs a Phase 2 transfer and approval.
            </span>
          </div>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          label="Waiting for an answer"
          value={formatQuantity(counts.open)}
          hint={`${formatQuantity(counts.urgent)} urgent`}
          tone={counts.open > 0 ? 'warn' : 'default'}
        />
        <Card label="Accepted" value={formatQuantity(counts.accepted)} hint="The local government agrees to review" />
        <Card label="Declined" value={formatQuantity(counts.declined)} hint="Read the reason before you close it" />
        <Card
          label="Past the due date"
          value={formatQuantity(counts.overdue)}
          hint="Open requests with no answer on time"
          tone={counts.overdue > 0 ? 'warn' : 'default'}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All' },
          { key: 'open', label: 'Open' },
          { key: 'accepted', label: 'Accepted' },
          { key: 'declined', label: 'Declined' },
          { key: 'closed', label: 'Closed' }
        ].map((filter) => (
          <button
            key={filter.key}
            type="button"
            onClick={() => setStatusFilter(filter.key)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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

      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <section key={item.id} className="rounded-2xl border border-sand-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-800">{item.title}</p>
                <p className="mt-0.5 text-xs text-primary-500">
                  {item.localGovernmentName} · {item.typeLabel} · sent {formatDateTime(item.createdAt)}
                  {item.createdByName ? ` by ${item.createdByName}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    URGENCY_STYLES[item.urgency]
                  }`}
                >
                  {item.urgency}
                </span>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    STATUS_STYLES[item.status]
                  }`}
                >
                  {item.status}
                </span>
                {item.overdue ? (
                  <span className="inline-flex rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                    late
                  </span>
                ) : null}
              </div>
            </div>

            <p className="mt-2 text-xs text-primary-600">{item.message}</p>

            {item.items.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-primary-600">
                {item.items.map((line) => (
                  <li key={line.id} className="rounded-xl border border-sand-200 bg-primary-50/30 px-3 py-2">
                    <span className="font-semibold text-primary-800">{line.drugName || 'Drug line'}</span>
                    {line.strength ? ` · ${line.strength}` : ''}
                    {line.dosageForm ? ` · ${line.dosageForm}` : ''}
                    {line.quantity !== null ? ` · ${formatQuantity(line.quantity)} units` : ''}
                    {line.note ? ` · ${line.note}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="mt-2 text-[11px] text-primary-400">
              {item.dueAt ? `Answer due ${formatDate(item.dueAt)} · ` : ''}
              {item.sourceRecommendationId ? 'Made from accepted advice · ' : ''}
              {item.respondedAt
                ? `Answered ${formatDateTime(item.respondedAt)}${item.respondedByName ? ` by ${item.respondedByName}` : ''}`
                : 'No answer yet'}
            </p>

            {item.responseDecision ? (
              <p className="mt-2 rounded-xl border border-sand-200 bg-primary-50/40 px-3 py-2 text-xs text-primary-600">
                The local government {item.responseDecision} this request. Reason: {item.responseNote}
              </p>
            ) : null}

            {item.status === 'closed' ? (
              <p className="mt-2 text-[11px] text-primary-400">
                Closed {formatDateTime(item.closedAt)}
                {item.closedByName ? ` by ${item.closedByName}` : ''}
                {item.closeNote ? ` · ${item.closeNote}` : ''}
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

            {canManage && item.status !== 'closed' ? (
              closing === item.id ? (
                <div className="mt-3 rounded-xl border border-primary-200 bg-primary-50/40 p-3">
                  <label className="text-xs font-semibold text-primary-700">
                    Closing note
                    <input
                      type="text"
                      value={closeNote}
                      onChange={(event) => setCloseNote(event.target.value)}
                      maxLength={500}
                      placeholder="For example: the local government reviewed the stock"
                      className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button type="button" onClick={() => close(item)} disabled={saving}>
                      {saving ? 'Closing' : 'Close request'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setClosing(null);
                        setCloseNote('');
                      }}
                      className="text-xs font-semibold text-primary-500 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setClosing(item.id);
                    setCloseNote('');
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Close request
                </button>
              )
            ) : null}
          </section>
        ))}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-sand-200 bg-white px-4 py-10 text-center">
            <Handshake className="mx-auto mb-2 h-6 w-6 text-primary-300" aria-hidden="true" />
            <p className="text-sm font-semibold text-primary-800">No request in this view</p>
            <p className="mt-1 text-xs text-primary-500">
              A new request asks one local government to review a drug or a possible transfer. It does not move stock.
            </p>
          </div>
        ) : null}
      </div>

      <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-primary-800">What a request says and does not say</h2>
        <ul className="mt-2 space-y-1 text-xs text-primary-500">
          {(data?.caveats || []).map((caveat) => (
            <li key={caveat} className="flex gap-2">
              <span aria-hidden="true">•</span>
              <span>{caveat}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-primary-400">
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          The local government answers from State requests in its Overview group.
        </p>
      </section>
    </LgShell>
  );
}
