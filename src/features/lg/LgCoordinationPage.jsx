import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Handshake, XCircle } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from './LgShell.jsx';
import { formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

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
  created: 'Request received',
  accepted: 'You accepted',
  declined: 'You declined',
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

export default function LgCoordinationPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [answering, setAnswering] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await stateAnalyticsService.getCoordinationInbox();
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

  const answer = async (item, decision) => {
    if (note.trim().length < 3) {
      setError('Write a short reason first. The state sees it with your answer.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.respondToCoordinationRequest(item.id, {
        decision,
        note: note.trim()
      });
      setData(result);
      setAnswering(null);
      setNote('');
      setNotice(
        decision === 'accepted'
          ? 'Your answer is sent. A transfer still needs the normal LG request and approval.'
          : 'Your answer is sent. The state sees your reason.'
      );
    } catch (saveError) {
      setError(saveError.message || 'The answer could not be sent.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <LoadingScreen message="Loading the state requests" />;
  }

  const counts = data?.counts || {};
  const items = data?.items || [];

  return (
    <LgShell>
      <div>
        <h1 className="text-lg font-bold text-primary-900">State requests</h1>
        <p className="mt-1 text-xs text-primary-500">
          Requests from the state for your local government to review a drug, a shortage or a possible transfer. An
          answer moves no stock. A transfer still needs the normal Phase 2 request and approval.
        </p>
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

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          label="Waiting for your answer"
          value={formatQuantity(counts.open)}
          hint={`${formatQuantity(counts.urgent)} urgent`}
          tone={counts.open > 0 ? 'warn' : 'default'}
        />
        <Card
          label="Past the due date"
          value={formatQuantity(counts.overdue)}
          hint="Answer these first"
          tone={counts.overdue > 0 ? 'warn' : 'default'}
        />
        <Card label="Answered" value={formatQuantity(counts.answered)} hint="Accepted or declined" />
        <Card label="All requests" value={formatQuantity(counts.total)} hint="New and old, with history" />
      </div>

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <section key={item.id} className="rounded-2xl border border-sand-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-800">{item.title}</p>
                <p className="mt-0.5 text-xs text-primary-500">
                  {item.typeLabel} · from the state · sent {formatDateTime(item.createdAt)}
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
              {item.respondedAt
                ? `Answered ${formatDateTime(item.respondedAt)}${item.respondedByName ? ` by ${item.respondedByName}` : ''}`
                : 'No answer yet'}
            </p>

            {item.responseDecision ? (
              <p className="mt-2 rounded-xl border border-sand-200 bg-primary-50/40 px-3 py-2 text-xs text-primary-600">
                You {item.responseDecision} this request. Reason: {item.responseNote}
              </p>
            ) : null}

            {item.status === 'closed' ? (
              <p className="mt-2 text-[11px] text-primary-400">
                Closed {formatDateTime(item.closedAt)}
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
                      {event.actorName ? ` · ${event.actorName}` : ''} · {formatDateTime(event.createdAt)}
                      {event.note ? ` · ${event.note}` : ''}
                    </li>
                  ))
                )}
              </ul>
            </details>

            {item.status === 'open' ? (
              answering === item.id ? (
                <div className="mt-3 rounded-xl border border-primary-200 bg-primary-50/40 p-3">
                  <label className="text-xs font-semibold text-primary-700">
                    Reason for your answer
                    <input
                      type="text"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      maxLength={500}
                      placeholder="For example: we can review the stock this week"
                      className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button type="button" onClick={() => answer(item, 'accepted')} disabled={saving}>
                      {saving ? 'Sending' : 'Accept'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => answer(item, 'declined')}
                      disabled={saving}
                      className="rounded-full border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnswering(null);
                        setNote('');
                      }}
                      className="text-xs font-semibold text-primary-500 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-primary-400">
                    An accepted request is an answer only. To move stock, make a Phase 2 transfer request and complete
                    the normal approval.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAnswering(item.id);
                    setNote('');
                    setError('');
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-full border border-primary-300 bg-white px-3 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Accept or decline
                </button>
              )
            ) : null}
          </section>
        ))}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-sand-200 bg-white px-4 py-10 text-center">
            <Handshake className="mx-auto mb-2 h-6 w-6 text-primary-300" aria-hidden="true" />
            <p className="text-sm font-semibold text-primary-800">No state request yet</p>
            <p className="mt-1 text-xs text-primary-500">
              The state can ask your local government to review a drug, a shortage or a possible transfer.
            </p>
          </div>
        ) : null}
      </div>

      <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-primary-800">What an answer says and does not say</h2>
        <ul className="mt-2 space-y-1 text-xs text-primary-500">
          {(data?.caveats || []).map((caveat) => (
            <li key={caveat} className="flex gap-2">
              <span aria-hidden="true">•</span>
              <span>{caveat}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-primary-400">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          An answer cannot be changed. If the state needs a new check, it sends a new request.
        </p>
      </section>
    </LgShell>
  );
}
