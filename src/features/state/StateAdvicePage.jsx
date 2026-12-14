import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, ShoppingCart, ArrowLeftRight, RefreshCw } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import LoadingScreen from '../../components/common/LoadingScreen.jsx';
import LgShell from '../lg/LgShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatDate, formatDateTime, formatQuantity } from '../../utils/format.js';
import * as stateAnalyticsService from '../../services/stateAnalytics.service.js';

const LEADS = [14, 30, 45, 60];
const REVIEWS = [14, 30, 45];

const CONFIDENCE_STYLES = {
  high: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  medium: 'border-sky-200 bg-sky-50 text-sky-700',
  low: 'border-amber-200 bg-amber-50 text-amber-700',
  none: 'border-rose-200 bg-rose-50 text-rose-700'
};

const STATUS_STYLES = {
  open: 'border-primary-200 bg-primary-50 text-primary-700',
  accepted: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  rejected: 'border-rose-200 bg-rose-50 text-rose-700',
  deferred: 'border-amber-200 bg-amber-50 text-amber-800'
};

const STATUS_TEXT = {
  accepted: 'Accepted',
  rejected: 'Rejected',
  deferred: 'Deferred'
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

const coverText = (value) => (value === null || value === undefined ? 'no use' : `${value} d`);

export default function StateAdvicePage() {
  const { hasPermission } = useAuth();
  const canPlan = hasPermission(PERMISSIONS.STATE_ANALYTICS_REFRESH);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('procurement');
  const [lead, setLead] = useState(30);
  const [review, setReview] = useState(30);
  const [building, setBuilding] = useState(false);
  const [answering, setAnswering] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await stateAnalyticsService.getAdvice();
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
          setError(loadError.message || 'The advice could not be loaded.');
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

  const build = async () => {
    setBuilding(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.generateAdvice({
        leadTimeDays: lead,
        reviewDays: review
      });
      setData(result);
      setAnswering(null);
      setReason('');
      setNotice(
        result.items.length === 0
          ? 'The advice is built. No line needs a purchase or a transfer with these rules.'
          : `The advice is built. ${result.counts.open} line${result.counts.open === 1 ? '' : 's'} wait for an answer.`
      );
    } catch (buildError) {
      setError(buildError.message || 'The advice could not be built.');
    } finally {
      setBuilding(false);
    }
  };

  const answer = async (item, decision) => {
    if (reason.trim().length < 3) {
      setError('Write a short reason first. It is kept with the answer.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await stateAnalyticsService.decideRecommendation(item.id, {
        decision,
        reason: reason.trim()
      });
      setData(result);
      setAnswering(null);
      setReason('');
      setNotice(`The advice is ${decision}. No stock moved.`);
    } catch (saveError) {
      setError(saveError.message || 'The answer could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <LoadingScreen message="Loading the advice" />;
  }

  const counts = data?.counts || {};
  const items = (data?.items || []).filter((item) => item.type === tab);
  const stateName = data?.state?.name || 'the state';

  return (
    <LgShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary-900">Procurement and transfer advice in {stateName}</h1>
          <p className="mt-1 text-xs text-primary-500">
            Suggested purchase quantities and suggested stock transfers between local governments. Advice only: nothing
            moves, and no record changes, until a person takes the normal action.
          </p>
        </div>
        {canPlan ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1 text-primary-600">
              Lead
              <select
                value={lead}
                onChange={(event) => setLead(Number(event.target.value))}
                className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
                aria-label="Lead time in days"
              >
                {LEADS.map((days) => (
                  <option key={days} value={days}>
                    {days} d
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 text-primary-600">
              Review
              <select
                value={review}
                onChange={(event) => setReview(Number(event.target.value))}
                className="rounded-lg border border-sand-200 bg-white px-2 py-1 text-xs text-primary-700"
                aria-label="Review period in days"
              >
                {REVIEWS.map((days) => (
                  <option key={days} value={days}>
                    {days} d
                  </option>
                ))}
              </select>
            </label>
            <Button type="button" onClick={build} disabled={building}>
              <RefreshCw className={`h-4 w-4 ${building ? 'animate-spin' : ''}`} aria-hidden="true" />
              {building ? 'Building' : 'Build advice'}
            </Button>
          </div>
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
        {data?.generatedAt ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sand-200 bg-white px-3 py-1 font-semibold text-primary-700">
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Advice made {formatDateTime(data.generatedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            No advice yet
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
            The state numbers are old. Every confidence is low. Press Refresh numbers on the State overview page, then
            build the advice again.
          </Alert>
        </div>
      ) : null}

      {!data?.hasData ? (
        <section className="mt-6 rounded-2xl border border-sand-200 bg-white p-6 text-center">
          <ClipboardCheck className="mx-auto mb-2 h-6 w-6 text-primary-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-primary-800">There is no advice yet</p>
          <p className="mx-auto mt-1 max-w-lg text-xs text-primary-500">
            Advice reads dispensing, usable stock, expiry dates and confirmed purchase orders of every local government
            in the state. It writes only to its own list.
          </p>
          {canPlan ? (
            <div className="mt-4 flex justify-center">
              <Button type="button" onClick={build} disabled={building}>
                <RefreshCw className={`h-4 w-4 ${building ? 'animate-spin' : ''}`} aria-hidden="true" />
                {building ? 'Building' : 'Build the first advice'}
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-primary-400">Ask the system admin to build the first advice.</p>
          )}
        </section>
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card
              label="Lines to buy"
              value={formatQuantity(counts.procurementLines)}
              hint={`${formatQuantity(counts.procurementUnits)} units suggested`}
            />
            <Card
              label="Suggested transfers"
              value={formatQuantity(counts.redistributionLines)}
              hint={`${formatQuantity(counts.redistributionUnits)} units between local governments`}
            />
            <Card
              label="Open decisions"
              value={formatQuantity(counts.open)}
              hint={`${formatQuantity(counts.answered)} already answered`}
              tone={counts.open > 0 ? 'warn' : 'default'}
            />
            <Card
              label="Low confidence"
              value={formatQuantity(counts.lowConfidence)}
              hint="Little history or old numbers; look at these by hand"
              tone={counts.lowConfidence > 0 ? 'warn' : 'default'}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('procurement')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'procurement'
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              Suggested purchases ({counts.procurementLines})
            </button>
            <button
              type="button"
              onClick={() => setTab('redistribution')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'redistribution'
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-200 bg-white text-primary-600 hover:bg-primary-50'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              Suggested transfers ({counts.redistributionLines})
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {items.map((item) => (
              <section key={item.id} className="rounded-2xl border border-sand-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-primary-800">{item.drugName}</p>
                    <p className="text-xs text-primary-500">
                      {[item.strength, item.dosageForm, item.unitOfMeasure].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        CONFIDENCE_STYLES[item.confidence]
                      }`}
                    >
                      {item.confidence === 'none' ? 'No forecast' : `${item.confidence} confidence`}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_STYLES[item.status]
                      }`}
                    >
                      {STATUS_TEXT[item.status] || (item.expired ? 'Expired' : 'Open')}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p className="text-2xl font-bold text-primary-900">
                    {formatQuantity(item.quantity)} <span className="text-xs font-semibold text-primary-500">units</span>
                  </p>
                  {item.type === 'procurement' ? (
                    <p className="text-xs text-primary-600">
                      Buy for <span className="font-semibold">{item.localGovernmentName}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-primary-600">
                      Move from <span className="font-semibold">{item.donorName}</span> to{' '}
                      <span className="font-semibold">{item.localGovernmentName}</span>
                    </p>
                  )}
                </div>

                {item.type === 'procurement' ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 xl:grid-cols-6">
                    <div>
                      <p className="text-primary-400">Use for lead and review</p>
                      <p className="font-semibold text-primary-800">{formatQuantity(item.forecastQuantity)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Safety stock</p>
                      <p className="font-semibold text-primary-800">{formatQuantity(item.safetyQuantity)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Stock now</p>
                      <p className="font-semibold text-primary-800">{formatQuantity(item.usableQuantity)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Confirmed inbound</p>
                      <p className="font-semibold text-primary-800">{formatQuantity(item.inboundQuantity)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Cover before</p>
                      <p className="font-semibold text-primary-800">{coverText(item.recipientCoverBefore)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Cover after</p>
                      <p className="font-semibold text-primary-800">{coverText(item.recipientCoverAfter)}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <p className="text-primary-400">Receiver cover before</p>
                      <p className="font-semibold text-primary-800">{coverText(item.recipientCoverBefore)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Receiver cover after</p>
                      <p className="font-semibold text-primary-800">{coverText(item.recipientCoverAfter)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Sender cover before</p>
                      <p className="font-semibold text-primary-800">{coverText(item.donorCoverBefore)}</p>
                    </div>
                    <div>
                      <p className="text-primary-400">Sender cover after</p>
                      <p className="font-semibold text-primary-800">{coverText(item.donorCoverAfter)}</p>
                    </div>
                  </div>
                )}

                <p className="mt-3 text-xs text-primary-600">{item.rationale}</p>
                <p className="mt-1 text-[11px] text-primary-400">
                  Advice expires {formatDate(item.expiresAt)} · rule {item.ruleVersion} ·{' '}
                  {item.inputs?.method === 'weighted_average'
                    ? 'weighted 3 month average'
                    : item.inputs?.method === 'simple_average'
                      ? 'simple 90 day average'
                      : 'forecast basis'}{' '}
                  · {item.inputs?.leadTimeDays || 0} days lead time
                </p>

                {item.status !== 'open' ? (
                  <p className="mt-2 rounded-xl border border-sand-200 bg-primary-50/40 px-3 py-2 text-xs text-primary-600">
                    {STATUS_TEXT[item.status] || item.status}
                    {item.decidedByName ? ` by ${item.decidedByName}` : ''}
                    {item.decidedAt ? ` on ${formatDateTime(item.decidedAt)}` : ''}. Reason: {item.decisionReason}
                  </p>
                ) : null}

                {item.status === 'open' && item.expired ? (
                  <p className="mt-2 text-[11px] font-semibold text-amber-700">
                    This line is past its expiry time. Build the advice again for current numbers.
                  </p>
                ) : null}

                {canPlan && item.status === 'open' ? (
                  answering === item.id ? (
                    <div className="mt-3 rounded-xl border border-primary-200 bg-primary-50/40 p-3">
                      <label className="text-xs font-semibold text-primary-700">
                        Reason for the answer
                        <input
                          type="text"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          maxLength={500}
                          placeholder="For example: the store is full and the transfer is agreed"
                          className="mt-1 w-full rounded-lg border border-sand-200 bg-white px-2 py-1.5 text-sm text-primary-800"
                        />
                      </label>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button type="button" onClick={() => answer(item, 'accepted')} disabled={saving}>
                          {saving ? 'Saving' : 'Accept'}
                        </Button>
                        <button
                          type="button"
                          onClick={() => answer(item, 'deferred')}
                          disabled={saving}
                          className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
                        >
                          Defer
                        </button>
                        <button
                          type="button"
                          onClick={() => answer(item, 'rejected')}
                          disabled={saving}
                          className="rounded-full border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnswering(null);
                            setReason('');
                          }}
                          className="text-xs font-semibold text-primary-500 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                      <p className="mt-2 text-[11px] text-primary-400">
                        An accepted line is a decision only. It creates no transfer and no purchase order.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAnswering(item.id);
                        setReason('');
                        setError('');
                      }}
                      className="mt-2 text-xs font-semibold text-primary-600 underline-offset-2 hover:underline"
                    >
                      Accept, reject or defer
                    </button>
                  )
                ) : null}
              </section>
            ))}

            {items.length === 0 ? (
              <div className="rounded-2xl border border-sand-200 bg-white px-4 py-8 text-center text-xs text-primary-400">
                No line in this tab. A local government with enough stock, or with no use history, gets no line here.
              </div>
            ) : null}
          </div>

          <section className="mt-4 rounded-2xl border border-sand-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-primary-800">What this advice says and does not say</h2>
            <ul className="mt-2 space-y-1 text-xs text-primary-500">
              {(data.caveats || []).map((caveat) => (
                <li key={caveat} className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{caveat}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-primary-400">
              A low confidence line needs a person to look at it. A new build replaces the open lines of the last build;
              answered lines stay in the list.
            </p>
          </section>
        </>
      )}
    </LgShell>
  );
}
