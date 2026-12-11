import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Archive, PackageCheck, Printer, RefreshCw, Truck, Undo2 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const REASONS = [
  { code: 'damaged', label: 'Damaged' },
  { code: 'expired', label: 'Expired' },
  { code: 'over_supply', label: 'Over supply' },
  { code: 'recall', label: 'Recall' },
  { code: 'wrong_item', label: 'Wrong item' },
  { code: 'other', label: 'Other' }
];

const reasonLabel = (code) => REASONS.find((reason) => reason.code === code)?.label || 'Other';

const reasonFromText = (text) => {
  const value = String(text || '').toLowerCase();
  if (value.includes('expire')) return 'expired';
  if (value.includes('over')) return 'over_supply';
  if (value.includes('recall')) return 'recall';
  if (value.includes('wrong')) return 'wrong_item';
  if (value.includes('damag')) return 'damaged';
  return 'other';
};

const codeOf = (item) => item.reasonCode || reasonFromText(item.reason);

const expiryDays = (value) => {
  if (!value) {
    return null;
  }
  const parts = String(value).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((expiry.getTime() - today.getTime()) / 86400000);
};

export default function VendorReturnsPage() {
  const [returns, setReturns] = useState([]);
  const [totals, setTotals] = useState(null);
  const [reasonFilter, setReasonFilter] = useState('all');
  const [panel, setPanel] = useState(null);
  const [form, setForm] = useState({ note: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noteBusy, setNoteBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorPortalService.listReturns();
      setReturns(result?.items || []);
      setTotals(result?.totals || null);
    } catch (loadError) {
      setReturns([]);
      setError(loadError.message || 'Your returns could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reasonCounts = useMemo(
    () =>
      returns.reduce((counts, item) => {
        const code = codeOf(item);
        counts[code] = (counts[code] || 0) + 1;
        return counts;
      }, {}),
    [returns]
  );

  const filtered = useMemo(
    () => (reasonFilter === 'all' ? returns : returns.filter((item) => codeOf(item) === reasonFilter)),
    [returns, reasonFilter]
  );
  const pending = useMemo(() => filtered.filter((item) => item.status === 'in_transit'), [filtered]);
  const isolated = useMemo(() => filtered.filter((item) => item.status === 'isolated'), [filtered]);
  const closed = useMemo(
    () => filtered.filter((item) => item.status !== 'in_transit' && item.status !== 'isolated'),
    [filtered]
  );

  const openPanel = (item) => {
    setPanel(item.id);
    setForm({ note: '' });
    setError('');
    setNotice('');
  };

  const closePanel = () => {
    setPanel(null);
    setForm({ note: '' });
  };

  const resolve = async (item, outcome) => {
    setError('');
    setNotice('');
    if (outcome === 'write_off') {
      const confirmed = window.confirm(
        `Write off ${formatQuantity(item.quantity)} units of ${item.drugName} batch ${item.batchNumber}?\n\nThis stock is destroyed and can never be supplied.`
      );
      if (!confirmed) {
        return;
      }
    }
    if (outcome === 'isolate') {
      const confirmed = window.confirm(
        `Isolate ${formatQuantity(item.quantity)} units of ${item.drugName} batch ${item.batchNumber}?\n\nIt stays recorded at the vendor and cannot be supplied until you write it off.`
      );
      if (!confirmed) {
        return;
      }
    }

    setBusy(true);
    try {
      const result = await vendorPortalService.receiveReturn(item.id, {
        outcome,
        note: form.note.trim() || null
      });
      const messages = {
        restocked: `${item.drugName} batch ${item.batchNumber} is back in your stock${result.vendorDrugName ? ` as ${result.vendorDrugName}` : ''}.`,
        isolated: `${item.drugName} batch ${item.batchNumber} is isolated at the vendor.`,
        written_off: `${item.drugName} batch ${item.batchNumber} is written off.`
      };
      setNotice(messages[result.status] || 'That return is closed.');
      closePanel();
      await load();
    } catch (resolveError) {
      setError(resolveError.message || 'That return could not be closed.');
    } finally {
      setBusy(false);
    }
  };

  const sendBack = async (item) => {
    setError('');
    setNotice('');
    const confirmed = window.confirm(
      `Send ${formatQuantity(item.quantity)} units of ${item.drugName} batch ${item.batchNumber} back to ${item.localGovernmentName || 'the sender'}?\n\nIt leaves your shelf and goes back into the local government store.`
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    try {
      const result = await vendorPortalService.sendReturnBack(item.id, {
        note: form.note.trim() || null
      });
      setNotice(
        `${item.drugName} batch ${item.batchNumber} is on its way back to ${result.destinationName || item.localGovernmentName || 'the sender'}.` +
          ' Print the delivery note from the closed return below.'
      );
      closePanel();
      await load();
    } catch (sendError) {
      setError(sendError.message || 'That return could not be sent back.');
    } finally {
      setBusy(false);
    }
  };

  const downloadNote = async (item) => {
    setNoteBusy(item.id);
    setError('');
    setNotice('');
    try {
      const blob = await vendorPortalService.downloadReturnNote(item.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `delivery-note-${String(item.id).slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError.message || 'The delivery note could not be printed.');
    } finally {
      setNoteBusy('');
    }
  };

  const renderDetails = (item) => {
    const days = item.daysToExpiry ?? expiryDays(item.expiryDate);
    const hasCost = item.unitCost !== null && item.unitCost !== undefined;
    const lineTotal = hasCost ? Number(item.quantity) * Number(item.unitCost) : null;
    const isolated = item.status === 'isolated';

    return (
      <div className="mt-3 space-y-3 rounded-xl border border-sand-200 bg-sand-50/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-primary-600">This return</p>
          <button type="button" className="text-[11px] font-semibold text-primary-500" onClick={closePanel}>
            Cancel
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-sand-200 bg-white">
          <table className="w-full min-w-[360px] text-left text-[11px]">
            <thead>
              <tr className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <th className="px-2 py-1.5 font-semibold">Drug</th>
                <th className="px-2 py-1.5 font-semibold">Batch</th>
                <th className="px-2 py-1.5 font-semibold">Expiry</th>
                <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                <th className="px-2 py-1.5 text-right font-semibold">Price</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-sand-200">
                <td className="px-2 py-2 align-top">
                  <span className="block font-semibold text-primary-900">{item.drugName}</span>
                  {[item.strength, item.unitOfMeasure].filter(Boolean).length ? (
                    <span className="block text-[10px] text-primary-500">
                      {[item.strength, item.unitOfMeasure].filter(Boolean).join(' · ')}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 align-top text-primary-700">{item.batchNumber}</td>
                <td className="px-2 py-2 align-top text-primary-700">
                  <span className="block">{formatDate(item.expiryDate)}</span>
                  {days !== null && days !== undefined ? (
                    <span className="block text-[10px] text-primary-500">
                      {days < 0 ? `expired ${Math.abs(days)} day(s) ago` : `${days} day(s) left`}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 align-top text-right font-semibold text-primary-900">
                  {formatQuantity(item.quantity)}
                </td>
                <td className="px-2 py-2 align-top text-right text-primary-700">
                  {hasCost ? formatCurrency(Number(item.unitCost)) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-primary-500">
          {lineTotal !== null
            ? `${formatQuantity(item.quantity)} units × ${formatCurrency(Number(item.unitCost))} = ${formatCurrency(lineTotal)} at cost · `
            : ''}
          From {item.localGovernmentName || 'a local government'}
          {item.vendorRequestReference ? ` · delivery ${item.vendorRequestReference}` : ''}
          {item.sentByName ? ` · sent by ${item.sentByName}` : ''}
          {item.sentAt ? ` on ${formatDate(item.sentAt)}` : ''}.
        </p>

        <Input
          label="Note"
          value={form.note}
          onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
          placeholder="Optional: what you found"
        />

        <div className="flex flex-wrap gap-2">
          {isolated || item.expired ? null : (
            <Button size="sm" onClick={() => resolve(item, 'restock')} loading={busy}>
              <PackageCheck className="h-4 w-4" aria-hidden="true" />
              Back to my stock
            </Button>
          )}
          {isolated ? null : (
            <Button size="sm" variant="outline" onClick={() => resolve(item, 'isolate')} loading={busy}>
              <Archive className="h-4 w-4" aria-hidden="true" />
              Isolate
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => sendBack(item)} loading={busy}>
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            Send back
          </Button>
          <Button size="sm" variant="outline" onClick={() => resolve(item, 'write_off')} loading={busy}>
            Write off
          </Button>
          <Button size="sm" variant="ghost" onClick={closePanel}>
            Close
          </Button>
        </div>

        <p className="text-[11px] text-primary-500">
          {isolated
            ? 'This stock is held aside and cannot be supplied. Send it back if the local government should decide what happens to it.'
            : item.expired
              ? 'Expired stock cannot go back into your stock. Isolate it, send it back or write it off.'
              : 'Only this line changes. The other returns stay on the way until you deal with them.'}
        </p>
      </div>
    );
  };

  const renderCard = (item) => {
    const days = item.daysToExpiry ?? expiryDays(item.expiryDate);
    const pendingItem = item.status === 'in_transit';
    const actionable = pendingItem || item.status === 'isolated';
    const open = panel === item.id;

    const summary = (
      <>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-primary-900">{item.drugName}</p>
            <p className="text-[11px] text-primary-500">
              {[item.strength, item.unitOfMeasure].filter(Boolean).join(' · ') || 'No strength recorded'}
            </p>
            <p className="mt-1 text-xs text-primary-600">
              {formatQuantity(item.quantity)} units
              {item.unitCost !== null && item.unitCost !== undefined
                ? ` · ${formatCurrency(Number(item.quantity) * Number(item.unitCost))} at cost`
                : ''}
            </p>
            <p className="text-xs text-primary-600">
              From {item.localGovernmentName || 'a local government'}
              {item.localGovernmentCode ? ` (${item.localGovernmentCode})` : ''}
            </p>
            {item.note ? <p className="mt-1 text-[11px] text-primary-500">{item.note}</p> : null}
            {item.sentAt ? (
              <p className="mt-1 text-[11px] text-primary-400">
                Sent by {item.sentByName || 'the logistician'} on {formatDate(item.sentAt)}
              </p>
            ) : null}
          </div>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
              pendingItem
                ? 'border-maroon-200 bg-maroon-50 text-maroon-600'
                : item.status === 'isolated'
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-leaf-200 bg-leaf-50 text-primary-700'
            }`}
          >
            {pendingItem ? 'On the way' : item.status === 'isolated' ? 'Isolated' : item.resolution || 'Closed'}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-semibold text-primary-700">
            {reasonLabel(codeOf(item))}
          </span>
          {item.status === 'isolated' ? (
            <span className="text-[10px] text-primary-400">Held aside, not for supply</span>
          ) : null}
        </div>
      </>
    );

    return (
      <li key={item.id} className="rounded-2xl border border-sand-200 bg-white p-4">
        {actionable && !open ? (
          <button type="button" onClick={() => openPanel(item)} className="block w-full text-left">
            {summary}
            <span className="mt-3 block rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-[11px] font-semibold text-primary-700">
              Tap to open this batch and decide what happens to it
            </span>
          </button>
        ) : (
          summary
        )}

        {actionable ? (
          open ? renderDetails(item) : null
        ) : (
          <div className="mt-3 space-y-2">
            <p className="text-[11px] text-primary-500">
              {item.resolution || 'Signed in'}
              {item.resolvedByName ? ` by ${item.resolvedByName}` : ''}
              {item.resolvedAt ? ` on ${formatDate(item.resolvedAt)}` : ''}
            </p>
            {item.canPrintNote ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadNote(item)}
                loading={noteBusy === item.id}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Delivery note
              </Button>
            ) : null}
          </div>
        )}
      </li>
    );
  };

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Returns</h1>
            <p className="mt-1 text-sm text-primary-600">
              Stock a local government sends back to you. Put good stock back into your shelf, isolate
              stock you cannot sell yet, write off what can never be used, or send it back to them.
            </p>
            <p className="mt-1 text-[11px] text-primary-500">
              Tap any return to see its batch, then put it back in your stock, isolate it, send it back or
              write it off. Only that line changes, the others stay on the way until you deal with them.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">On the way</dt>
            <dd className="text-lg font-bold text-primary-900">
              {totals ? formatQuantity(totals.inTransit) : '—'}
            </dd>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Units coming</dt>
            <dd className="text-lg font-bold text-primary-900">
              {totals ? formatQuantity(totals.unitsInTransit) : '—'}
            </dd>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Isolated</dt>
            <dd className="text-lg font-bold text-primary-900">
              {totals ? formatQuantity(totals.isolated) : '—'}
            </dd>
          </div>
          <div className="rounded-2xl border border-sand-200 bg-white px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">Closed</dt>
            <dd className="text-lg font-bold text-primary-900">
              {totals ? formatQuantity(totals.received) : '—'}
            </dd>
          </div>
        </dl>

        {returns.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setReasonFilter('all')}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                reasonFilter === 'all'
                  ? 'border-primary-700 bg-primary-800 text-white'
                  : 'border-sand-200 bg-white text-primary-600'
              }`}
            >
              All {returns.length}
            </button>
            {REASONS.filter((reason) => reasonCounts[reason.code]).map((reason) => (
              <button
                key={reason.code}
                type="button"
                onClick={() => setReasonFilter(reason.code)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  reasonFilter === reason.code
                    ? 'border-primary-700 bg-primary-800 text-white'
                    : 'border-sand-200 bg-white text-primary-600'
                }`}
              >
                {reason.label} {reasonCounts[reason.code]}
              </button>
            ))}
          </div>
        ) : null}

        {loading && returns.length === 0 ? (
          <p className="surface px-4 py-12 text-center text-sm text-primary-500">Loading your returns…</p>
        ) : null}

        {!loading && returns.length === 0 ? (
          <div className="surface px-4 py-14 text-center">
            <Undo2 className="mx-auto h-6 w-6 text-primary-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-primary-800">No stock has come back yet</p>
            <p className="mt-1 text-xs text-primary-500">
              When a local government sends stock back to you, it will appear here for you to sign in.
            </p>
          </div>
        ) : null}

        {pending.length > 0 ? (
          <section>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-maroon-600" aria-hidden="true" />
              <h2 className="text-sm font-bold text-primary-900">Waiting to be received</h2>
            </div>
            <ul className="mt-3 space-y-3">{pending.map(renderCard)}</ul>
          </section>
        ) : null}

        {isolated.length > 0 ? (
          <section>
            <div className="flex items-center gap-2">
              <Archive className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h2 className="text-sm font-bold text-primary-900">Isolated</h2>
            </div>
            <ul className="mt-3 space-y-3">{isolated.map(renderCard)}</ul>
          </section>
        ) : null}

        {closed.length > 0 ? (
          <section>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary-400" aria-hidden="true" />
              <h2 className="text-sm font-bold text-primary-900">Closed</h2>
            </div>
            <ul className="mt-3 space-y-3">{closed.map(renderCard)}</ul>
          </section>
        ) : null}
      </div>
    </VendorShell>
  );
}
