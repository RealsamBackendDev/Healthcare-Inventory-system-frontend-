import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, FileSearch, RefreshCw, X } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import LgShell from './LgShell.jsx';
import { formatDateTime, formatQuantity } from '../../utils/format.js';
import * as vendorRequestsService from '../../services/vendorRequests.service.js';

const CATEGORIES = [
  { code: 'short', label: 'Short delivery' },
  { code: 'damaged', label: 'Damaged' },
  { code: 'expired', label: 'Expired' },
  { code: 'wrong_item', label: 'Wrong item' },
  { code: 'quality', label: 'Quality' },
  { code: 'price', label: 'Price' },
  { code: 'other', label: 'Other' }
];

const PARTIES = [
  { code: 'vendor', label: 'Vendor' },
  { code: 'courier', label: 'Courier' },
  { code: 'local_government', label: 'LG store' },
  { code: 'unknown', label: 'Not known yet' }
];

const RESOLUTIONS = [
  { code: 'replacement', label: 'Replacement coming' },
  { code: 'credit', label: 'Credit note' },
  { code: 'return', label: 'Return to the vendor' },
  { code: 'short_close', label: 'Close short' },
  { code: 'accepted', label: 'Accepted as it is' }
];

const categoryLabel = (code) => CATEGORIES.find((item) => item.code === code)?.label || code;
const partyLabel = (code) => PARTIES.find((item) => item.code === code)?.label || code;
const resolutionLabel = (code) =>
  RESOLUTIONS.find((item) => item.code === code)?.label || code;

const statusClass = (status) =>
  status === 'resolved'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-amber-200 bg-amber-50 text-amber-700';

const emptyForm = {
  requestId: '',
  category: 'short',
  responsibleParty: 'vendor',
  quantityAffected: '',
  evidenceNote: ''
};

export default function LgDiscrepancyCasesPage() {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ open: 0, resolved: 0 });
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [resolution, setResolution] = useState('replacement');
  const [resolveNote, setResolveNote] = useState('');
  const [busy, setBusy] = useState('');

  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [createError, setCreateError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await vendorRequestsService.listDiscrepancyCases({
        status: filter === 'all' ? 'all' : filter
      });
      setItems(result?.items || []);
      setCounts(result?.counts || { open: 0, resolved: 0 });
    } catch (loadError) {
      setItems([]);
      setError(loadError.message || 'The cases could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    vendorRequestsService
      .listRequests({ pageSize: 50 })
      .then((result) => setRequests(result?.items || []))
      .catch(() => setRequests([]));
  }, []);

  const openDetail = async (caseId) => {
    setDetailLoading(true);
    setFormError('');
    setNotice('');
    try {
      const found = await vendorRequestsService.getDiscrepancyCase(caseId);
      setDetail(found);
      setResolution('replacement');
      setResolveNote('');
    } catch (loadError) {
      setFormError(loadError.message || 'That case could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setFormError('');
  };

  const createCase = async () => {
    setBusy('create');
    setCreateError('');
    setNotice('');
    try {
      const created = await vendorRequestsService.createDiscrepancyCase({
        requestId: form.requestId,
        category: form.category,
        responsibleParty: form.responsibleParty,
        quantityAffected: form.quantityAffected === '' ? 0 : Number(form.quantityAffected),
        evidenceNote: form.evidenceNote.trim() || null
      });
      setForm(emptyForm);
      setShowNew(false);
      setDetail(created);
      setNotice(`Case ${created.caseNumber} is open.`);
      load();
    } catch (saveError) {
      setCreateError(saveError.message || 'The case could not be opened.');
    } finally {
      setBusy('');
    }
  };

  const resolveCase = async () => {
    if (!detail) {
      return;
    }
    setBusy('resolve');
    setFormError('');
    setNotice('');
    try {
      const updated = await vendorRequestsService.resolveDiscrepancyCase(detail.id, {
        resolution,
        note: resolveNote.trim()
      });
      setDetail(updated);
      setResolveNote('');
      setNotice(`Case ${updated.caseNumber} is resolved.`);
      load();
    } catch (saveError) {
      setFormError(saveError.message || 'The case could not be resolved.');
    } finally {
      setBusy('');
    }
  };

  return (
    <LgShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">
              Delivery discrepancy cases
            </h1>
            <p className="mt-1 text-sm text-primary-600">
              A short, damaged or wrong delivery opens a case. The case keeps who is responsible,
              the evidence and how it was settled. Rejected or damaged units open a case by
              themselves when the store receives the goods.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setShowNew((open) => !open)}>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Open a case
            </Button>
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}

        {showNew ? (
          <section className="surface space-y-3 p-4">
            <p className="text-xs font-bold text-primary-900">Open a case by hand</p>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-xs font-semibold text-primary-700">
                Vendor request
                <select
                  value={form.requestId}
                  onChange={(event) => setForm((current) => ({ ...current, requestId: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-2 text-xs"
                >
                  <option value="">Choose a request</option>
                  {requests.map((request) => (
                    <option key={request.id} value={request.id}>
                      {request.reference || request.id}
                      {request.vendorName ? ` · ${request.vendorName}` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-primary-700">
                What is wrong
                <select
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-2 text-xs"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.code} value={category.code}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-primary-700">
                Who is responsible
                <select
                  value={form.responsibleParty}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, responsibleParty: event.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-2 text-xs"
                >
                  {PARTIES.map((party) => (
                    <option key={party.code} value={party.code}>
                      {party.label}
                    </option>
                  ))}
                </select>
              </label>

              <Input
                label="Units affected"
                type="number"
                min="0"
                step="0.01"
                value={form.quantityAffected}
                onChange={(event) =>
                  setForm((current) => ({ ...current, quantityAffected: event.target.value }))
                }
                placeholder="For example: 20"
              />
            </div>

            <label className="block text-xs font-semibold text-primary-700">
              Evidence and note
              <textarea
                value={form.evidenceNote}
                onChange={(event) =>
                  setForm((current) => ({ ...current, evidenceNote: event.target.value }))
                }
                rows={2}
                maxLength={1000}
                placeholder="For example: 2 cartons broken, photo kept at the store"
                className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-2 text-xs"
              />
            </label>

            {createError ? <Alert variant="error">{createError}</Alert> : null}

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={createCase}
                loading={busy === 'create'}
                disabled={!form.requestId}
              >
                Open the case
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowNew(false)}>
                Close
              </Button>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {[
            { code: 'open', label: `Open (${counts.open})` },
            { code: 'resolved', label: `Resolved (${counts.resolved})` },
            { code: 'all', label: 'All' }
          ].map((option) => (
            <button
              key={option.code}
              type="button"
              onClick={() => setFilter(option.code)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                filter === option.code
                  ? 'border-primary-700 bg-primary-700 text-white'
                  : 'border-sand-300 bg-white text-primary-700 hover:bg-primary-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {loading && items.length === 0 ? (
          <p className="text-sm text-primary-500">Loading cases...</p>
        ) : items.length === 0 ? (
          <div className="surface p-4">
            <p className="text-sm text-primary-600">
              No case in this list. A delivery with rejected or damaged units opens one by itself.
            </p>
          </div>
        ) : (
          <div className="surface overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-sand-50 text-[10px] uppercase tracking-wide text-primary-500">
                <tr>
                  <th className="px-3 py-2">Case</th>
                  <th className="px-3 py-2">Request</th>
                  <th className="px-3 py-2">Vendor</th>
                  <th className="px-3 py-2">Drug</th>
                  <th className="px-3 py-2">Problem</th>
                  <th className="px-3 py-2 text-right">Units</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Opened</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-sand-200">
                    <td className="px-3 py-2 font-semibold text-primary-900">{item.caseNumber}</td>
                    <td className="px-3 py-2 text-primary-700">{item.requestReference || '-'}</td>
                    <td className="px-3 py-2 text-primary-700">{item.vendorName || '-'}</td>
                    <td className="px-3 py-2 text-primary-700">{item.drugName || '-'}</td>
                    <td className="px-3 py-2 text-primary-700">{categoryLabel(item.category)}</td>
                    <td className="px-3 py-2 text-right text-primary-700">
                      {formatQuantity(item.quantityAffected)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(
                          item.status
                        )}`}
                      >
                        {item.status === 'resolved' ? 'Resolved' : 'Open'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-primary-700">{formatDateTime(item.openedAt)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => openDetail(item.id)}>
                        <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {detailLoading ? (
          <p className="text-sm text-primary-500">Loading the case...</p>
        ) : null}

        {detail ? (
          <section className="surface space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary-900">
                  {detail.caseNumber} · {categoryLabel(detail.category)}
                </p>
                <p className="text-[11px] text-primary-500">
                  Request {detail.requestReference || '-'} · {detail.vendorName || 'Vendor'}
                  {detail.drugName ? ` · ${detail.drugName}` : ''} ·{' '}
                  {formatQuantity(detail.quantityAffected)} unit(s)
                </p>
                <p className="mt-1 text-[11px] text-primary-500">
                  Responsible: {partyLabel(detail.responsibleParty)} · opened{' '}
                  {formatDateTime(detail.openedAt)}
                  {detail.openedByName ? ` by ${detail.openedByName}` : ''}
                </p>
                {detail.resolvedAt ? (
                  <p className="mt-1 text-[11px] text-emerald-700">
                    Resolved as {resolutionLabel(detail.resolution)} on{' '}
                    {formatDateTime(detail.resolvedAt)}
                    {detail.resolvedByName ? ` by ${detail.resolvedByName}` : ''}
                    {detail.resolutionNote ? `: ${detail.resolutionNote}` : ''}
                  </p>
                ) : null}
              </div>
              <Button variant="outline" size="sm" onClick={closeDetail}>
                <X className="h-4 w-4" aria-hidden="true" />
                Close
              </Button>
            </div>

            {detail.evidenceNote ? (
              <p className="rounded-lg border border-sand-200 bg-sand-50 p-2 text-[11px] text-primary-700">
                Evidence: {detail.evidenceNote}
              </p>
            ) : null}

            {formError ? <Alert variant="error">{formError}</Alert> : null}

            {detail.status === 'open' ? (
              <div className="space-y-2 rounded-xl border border-sand-200 p-3">
                <p className="text-xs font-bold text-primary-900">Settle this case</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block text-xs font-semibold text-primary-700">
                    How it was settled
                    <select
                      value={resolution}
                      onChange={(event) => setResolution(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand-300 px-2 py-2 text-xs"
                    >
                      {RESOLUTIONS.map((option) => (
                        <option key={option.code} value={option.code}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Input
                    label="Note"
                    value={resolveNote}
                    onChange={(event) => setResolveNote(event.target.value)}
                    placeholder="For example: vendor will replace on Friday"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={resolveCase}
                  loading={busy === 'resolve'}
                  disabled={resolveNote.trim().length < 3}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Resolve case
                </Button>
              </div>
            ) : null}

            <div>
              <p className="text-xs font-bold text-primary-900">Case history</p>
              <ul className="mt-2 space-y-2">
                {(detail.events || []).map((event) => (
                  <li key={event.id} className="rounded-lg border border-sand-200 p-2">
                    <p className="text-[11px] font-semibold text-primary-900">
                      {event.action === 'resolved' ? 'Resolved' : 'Opened'}
                      {event.actorName ? ` · ${event.actorName}` : ''} ·{' '}
                      {formatDateTime(event.at)}
                    </p>
                    {event.note ? (
                      <p className="text-[11px] text-primary-600">{event.note}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
      </div>
    </LgShell>
  );
}
