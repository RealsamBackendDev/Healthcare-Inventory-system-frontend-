import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, RefreshCw, Truck } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import { listReturnsInTransit, receiveReturn } from '../../services/damage.service.js';
import { formatDate, formatQuantity } from '../../utils/format.js';

const SummaryTile = ({ label, value, hint, tone = 'primary' }) => (
  <div className="surface flex flex-col items-start gap-1 px-4 py-3">
    <span className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
      {label}
    </span>
    <span
      className={`text-xl font-bold ${tone === 'maroon' ? 'text-maroon-600' : 'text-primary-900'}`}
    >
      {value}
    </span>
    {hint ? <span className="text-[11px] text-primary-400">{hint}</span> : null}
  </div>
);

export default function FacilityReturnsPage() {
  const [returns, setReturns] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [receiveFor, setReceiveFor] = useState('');
  const [receiveNotes, setReceiveNotes] = useState({});
  const [receiveBusy, setReceiveBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const inTransit = await listReturnsInTransit();
      setReturns(inTransit);
    } catch (loadError) {
      setError(loadError.message || 'The stock on its way could not be loaded.');
      setReturns(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inTransit = returns?.items || [];

  const signIn = async (item, outcome) => {
    setError('');
    setNotice('');
    const note = (receiveNotes[item.batchId] || '').trim();
    if (note.length < 3) {
      setError('Add a short note before you sign this stock in.');
      return;
    }

    setReceiveBusy(`${item.batchId}:${outcome}`);
    try {
      await receiveReturn(item.batchId, { outcome, note });
      setNotice(
        `${formatQuantity(item.quantity)} ${item.unitOfMeasure || 'unit(s)'} of ${item.drugName} ` +
          (outcome === 'restock' ? 'added to your stock.' : 'sent on to the LG store.')
      );
      setReceiveFor('');
      setReceiveNotes((current) => {
        const next = { ...current };
        delete next[item.batchId];
        return next;
      });
      await load();
    } catch (signInError) {
      setError(signInError.message || 'That stock could not be signed in.');
    } finally {
      setReceiveBusy('');
    }
  };

  const tiles = useMemo(
    () => [
      {
        label: 'On its way to you',
        value: returns ? `${formatQuantity(returns.totalQuantity)} units` : '—',
        hint: returns ? `${inTransit.length} lot(s)` : 'Loading'
      },
      {
        label: 'Expired on arrival',
        value: returns ? returns.expiredCount : '—',
        hint: 'Send it on to the LG store',
        tone: returns && returns.expiredCount > 0 ? 'maroon' : 'primary'
      }
    ],
    [returns, inTransit.length]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon-500">
            Stock coming in
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary-900">
            Receive returns
          </h1>
          <p className="mt-1 text-sm text-primary-600">
            Returns travelling to this centre. Sign each one in when it arrives and add it back to
            your stock. Only the vendor or an administrator can write stock off, so anything
            expired is sent on to the LG store.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} loading={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </header>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-2 sm:grid-cols-2">
        {tiles.map((tile) => (
          <SummaryTile
            key={tile.label}
            label={tile.label}
            value={tile.value}
            hint={tile.hint}
            tone={tile.tone}
          />
        ))}
      </div>

      <Card padded={false}>
        <div className="flex items-center gap-2 border-b border-sand-200 px-4 py-3 sm:px-5">
          <Truck className="h-4 w-4 text-primary-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-primary-900">On its way to you</p>
            <p className="mt-0.5 text-[11px] text-primary-500">
              Returns on their way to this centre. Sign each one in when it arrives.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-sand-100">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="px-4 py-4 sm:px-5">
                <div className="h-4 w-1/2 animate-pulse rounded bg-sand-200" />
              </div>
            ))}
          </div>
        ) : null}

        {!loading && inTransit.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center sm:px-5">
            <PackageCheck className="h-6 w-6 text-leaf-400" aria-hidden="true" />
            <p className="text-sm font-semibold text-primary-800">Nothing is on its way</p>
            <p className="max-w-sm text-xs text-primary-500">
              When a centre or the LG sends stock back to you, it shows up here for signing in.
            </p>
          </div>
        ) : null}

        {!loading && inTransit.length > 0 ? (
          <ul className="divide-y divide-sand-100">
            {inTransit.map((item) => {
              const open = receiveFor === item.batchId;
              return (
                <li key={item.batchId} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-primary-900">
                        {item.drugName}
                      </p>
                      <p className="truncate text-xs text-primary-500">
                        {item.batchNumber} · {formatQuantity(item.quantity)} {item.unitOfMeasure}
                      </p>
                      <p className="mt-1 text-[11px] text-primary-600">
                        from {item.fromCentreName}
                        {item.returnedAt ? ` · sent ${formatDate(item.returnedAt)}` : ''}
                      </p>
                      {item.note ? (
                        <p className="mt-0.5 text-[11px] text-primary-500">{item.note}</p>
                      ) : null}
                    </div>
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                      {item.expired ? 'Expired' : 'In transit'}
                    </span>
                  </div>

                  {open ? (
                    <div className="mt-2 space-y-2 rounded-xl border border-sand-200 bg-sand-50 p-3">
                      <Input
                        label="Note"
                        value={receiveNotes[item.batchId] || ''}
                        placeholder="What you found when it arrived"
                        onChange={(event) =>
                          setReceiveNotes((current) => ({
                            ...current,
                            [item.batchId]: event.target.value
                          }))
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        {item.expired ? null : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => signIn(item, 'restock')}
                            loading={receiveBusy === `${item.batchId}:restock`}
                          >
                            Add to my stock
                          </Button>
                        )}
                        {item.expired ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => signIn(item, 'forward')}
                            loading={receiveBusy === `${item.batchId}:forward`}
                          >
                            Send it on to the LG store
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setReceiveFor('')}
                        >
                          Cancel
                        </Button>
                      </div>
                      {item.expired ? (
                        <p className="text-[11px] text-maroon-600">
                          This stock expired on the way, so it cannot go into your stock. Send it on
                          to the LG store.
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => setReceiveFor(item.batchId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-primary-200 px-2.5 py-1 text-[11px] font-semibold text-primary-700 transition hover:bg-primary-50"
                      >
                        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Sign it in
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </Card>

      <p className="px-1 text-xs text-primary-500">
        Sending stock back to the LG?{' '}
        <Link to="/returns" className="font-semibold text-primary-700 underline">
          Start it on Returns
        </Link>
        .
      </p>
    </div>
  );
}
