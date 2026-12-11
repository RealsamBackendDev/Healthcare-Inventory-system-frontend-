import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  PackageCheck,
  PackageX,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import {
  listDamagedStock,
  recordDamageDisposition,
  sendReturn
} from '../../services/damage.service.js';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import {
  formatDate,
  formatDateTime,
  formatQuantity,
  titleCase
} from '../../utils/format.js';

const returnReasons = [
  { value: 'damaged', label: 'Damaged or broken' },
  { value: 'expired', label: 'Expired' },
  { value: 'near_expiry', label: 'Near expiry' },
  { value: 'recalled', label: 'Recalled by the maker' },
  { value: 'wrong_item', label: 'Wrong item or strength' },
  { value: 'excess', label: 'More than we need' },
  { value: 'other', label: 'Another reason' }
];

const legacyDecisions = [
  { value: 'returned', label: 'Send to the LG store' },
  { value: 'restocked', label: 'Back into usable stock' }
];

const reasonLabel = (value) =>
  returnReasons.find((reason) => reason.value === value)?.label || 'Return';

const today = () => new Date().toISOString().slice(0, 10);

const emptyLine = {
  quantity: '',
  reason: 'damaged',
  detail: ''
};

const emptyLegacyForm = {
  disposition: 'returned',
  quantity: '',
  agreedWithName: '',
  note: ''
};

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

export default function DamagePage() {
  const { hasPermission } = useAuth();
  const canRecord = hasPermission(PERMISSIONS.ADJUSTMENTS_CREATE);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [destination, setDestination] = useState('lg');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [pickedId, setPickedId] = useState('');
  const [lineForm, setLineForm] = useState(emptyLine);
  const [lines, setLines] = useState([]);
  const [startError, setStartError] = useState('');
  const [startSaving, setStartSaving] = useState(false);

  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(emptyLegacyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const stock = await listDamagedStock();
      setData(stock);
    } catch (loadError) {
      setError(loadError.message || 'The returns could not be loaded.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items || [];
  const history = data?.recentDispositions || [];
  const availableBatches = data?.availableBatches || [];
  const destinations =
    data?.destinations && data.destinations.length
      ? data.destinations
      : [{ type: 'lg', value: 'lg', id: null, name: 'LG store', hint: '' }];

  const chosenDestination =
    destinations.find((option) => option.value === destination) || destinations[0];
  const goingToCentre = chosenDestination?.type === 'centre';

  const pickedBatch = useMemo(
    () => availableBatches.find((batch) => batch.batchId === pickedId) || null,
    [availableBatches, pickedId]
  );

  const searchTerm = search.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (searchTerm.length < 2) {
      return [];
    }
    const words = searchTerm.split(/\s+/).filter(Boolean);
    return availableBatches
      .filter((batch) => {
        const haystack = [batch.drugName, batch.batchNumber, batch.drugCode]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return words.some((word) => haystack.includes(word));
      })
      .slice(0, 8);
  }, [availableBatches, searchTerm]);

  const expiredInStore = availableBatches.filter(
    (batch) => batch.expiryDate && batch.expiryDate < today()
  ).length;

  const sentBackCount = history.filter((record) => record.disposition === 'returned').length;

  const lineQuantity = Number(lineForm.quantity);
  const pickedExpired = Boolean(pickedBatch && pickedBatch.expiryDate && pickedBatch.expiryDate < today());
  const quantityTooBig =
    pickedBatch && Number.isFinite(lineQuantity) && lineQuantity > pickedBatch.quantity;

  const resetLine = () => {
    setPickedId('');
    setSearch('');
    setLineForm(emptyLine);
    setSearchOpen(false);
  };

  const addLine = () => {
    setStartError('');
    if (!pickedBatch) {
      setStartError('Search for the drug and pick the batch it is coming from.');
      return;
    }
    if (goingToCentre && pickedExpired) {
      setStartError(
        'Expired stock can only go back to the LG store, not to another centre.'
      );
      return;
    }
    if (!Number.isFinite(lineQuantity) || lineQuantity <= 0) {
      setStartError('Enter how many units are going back.');
      return;
    }
    if (lineQuantity > pickedBatch.quantity) {
      setStartError(
        `That batch only holds ${formatQuantity(pickedBatch.quantity)} ${pickedBatch.unitOfMeasure}.`
      );
      return;
    }

    const detail = lineForm.detail.trim();
    if (lineForm.reason === 'other' && detail.length < 3) {
      setStartError('Say briefly why the stock is going back.');
      return;
    }

    setLines((current) => {
      const existing = current.find((line) => line.batchId === pickedBatch.batchId);
      if (existing) {
        return current.map((line) =>
          line.batchId === pickedBatch.batchId
            ? {
                ...line,
                quantity: Math.min(pickedBatch.quantity, Number(line.quantity) + lineQuantity),
                reason: lineForm.reason,
                reasonLabel: reasonLabel(lineForm.reason),
                detail
              }
            : line
        );
      }
      return [
        ...current,
        {
          batchId: pickedBatch.batchId,
          drugName: pickedBatch.drugName,
          batchNumber: pickedBatch.batchNumber,
          unitOfMeasure: pickedBatch.unitOfMeasure,
          expiryDate: pickedBatch.expiryDate,
          available: pickedBatch.quantity,
          quantity: lineQuantity,
          reason: lineForm.reason,
          reasonLabel: reasonLabel(lineForm.reason),
          detail
        }
      ];
    });
    resetLine();
  };

  const removeLine = (batchId) => {
    setLines((current) => current.filter((line) => line.batchId !== batchId));
  };

  const submitReturn = async (event) => {
    event.preventDefault();
    setStartError('');

    if (!lines.length) {
      setStartError('Add at least one drug to this return.');
      return;
    }

    setStartSaving(true);
    try {
      const result = await sendReturn({
        destinationType: chosenDestination.type,
        healthcareCentreId: chosenDestination.type === 'centre' ? chosenDestination.id : null,
        lines: lines.map((line) => ({
          batchId: line.batchId,
          quantity: Number(line.quantity),
          reason: line.reason,
          detail: line.detail || undefined
        }))
      });

      setNotice(
        `${formatQuantity(result.totalQuantity)} unit(s) across ${result.lines.length} drug(s) sent to ` +
          `${result.destinationName}. It is on its way and has to be signed in when it arrives.`
      );
      setLines([]);
      resetLine();
      await load();
    } catch (saveError) {
      setStartError(saveError.message || 'The return could not be sent.');
    } finally {
      setStartSaving(false);
    }
  };

  const selected = useMemo(
    () => items.find((item) => item.batchId === selectedId) || null,
    [items, selectedId]
  );

  const openDecision = (item) => {
    setSelectedId(item.batchId);
    setForm({
      ...emptyLegacyForm,
      disposition: 'returned',
      quantity: String(item.quantity)
    });
    setFormError('');
    setNotice('');
  };

  const submitDecision = async (event) => {
    event.preventDefault();
    if (!selected) {
      return;
    }

    const quantity = Number(form.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFormError('Enter the quantity being decided.');
      return;
    }
    if (quantity > selected.quantity) {
      setFormError(`Only ${formatQuantity(selected.quantity)} is held for return.`);
      return;
    }
    if (form.agreedWithName.trim().length < 2) {
      setFormError('Enter the name of the person who agreed to this.');
      return;
    }
    if (form.note.trim().length < 3) {
      setFormError('Add a short note explaining the decision.');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const result = await recordDamageDisposition(selected.batchId, {
        disposition: form.disposition,
        quantity,
        agreedWithName: form.agreedWithName.trim(),
        note: form.note.trim()
      });
      setNotice(
        `${formatQuantity(result.quantity)} ${result.unitOfMeasure} of ${result.drugName} ` +
          (result.disposition === 'restocked'
            ? 'is back in usable stock.'
            : `is on its way to ${result.returnToName}.`)
      );
      setSelectedId(null);
      setForm(emptyLegacyForm);
      await load();
    } catch (saveError) {
      setFormError(saveError.message || 'The decision could not be recorded.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-maroon-500">
            Stock going back
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary-900">Returns</h1>
          <p className="mt-1 text-sm text-primary-600">
            Send stock to the LG store or to another centre, whatever the reason - damaged,
            expired, near expiry, recalled, wrong item or more than you need. Add every drug going
            back, then send it in one go.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} loading={loading}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Reload
        </Button>
      </header>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-2 sm:grid-cols-3">
        <SummaryTile
          label="Sent back"
          value={data ? sentBackCount : '—'}
          hint="Returns in the recent list"
        />
        <SummaryTile
          label="Drugs in store"
          value={data ? `${availableBatches.length} lot(s)` : '—'}
          hint="Batches with stock on hand"
        />
        <SummaryTile
          label="Expired"
          value={data ? expiredInStore : '—'}
          hint="Can only go back to the LG store"
          tone={data && expiredInStore > 0 ? 'maroon' : 'primary'}
        />
      </div>

      {canRecord ? (
        <Card padded={false} className="overflow-visible">
          <div className="border-b border-sand-200 px-4 py-3 sm:px-5">
            <p className="text-sm font-semibold text-primary-900">Send a return</p>
            <p className="mt-0.5 text-[11px] text-primary-500">
              Choose where it is going, then add each drug and why it is going back.
            </p>
          </div>

          <form onSubmit={submitReturn} className="space-y-3 px-4 py-3 sm:px-5">
            <div>
              <label className="field-label" htmlFor="return-destination">
                Where is it going
              </label>
              <select
                id="return-destination"
                className="field"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
              >
                {destinations.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.name}
                  </option>
                ))}
              </select>
              {chosenDestination?.hint ? (
                <p className="mt-1 text-[11px] text-primary-400">{chosenDestination.hint}</p>
              ) : null}
            </div>

            <div className="relative">
              <label className="field-label" htmlFor="return-drug">
                Drug and batch
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-300"
                  aria-hidden="true"
                />
                <input
                  id="return-drug"
                  className="field pl-9"
                  value={search}
                  placeholder="Type a drug name or batch number"
                  autoComplete="off"
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPickedId('');
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                />
              </div>

              {searchOpen && searchTerm.length >= 2 ? (
                <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-sand-200 bg-white shadow-lg">
                  {searchResults.length === 0 ? (
                    <li className="px-3 py-2 text-xs text-primary-500">
                      No batch in this store matches that name.
                    </li>
                  ) : null}
                  {searchResults.map((batch) => (
                    <li key={batch.batchId} className="border-b border-sand-100 last:border-0">
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          setPickedId(batch.batchId);
                          setSearch(batch.drugName);
                          setSearchOpen(false);
                          setLineForm((current) => ({ ...current, quantity: '' }));
                        }}
                        className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left transition hover:bg-sand-50"
                      >
                        <span className="text-xs font-semibold text-primary-900">
                          {batch.drugName}
                        </span>
                        <span className="text-[11px] text-primary-500">
                          Batch {batch.batchNumber} · {formatQuantity(batch.quantity)}{' '}
                          {batch.unitOfMeasure} · expires {formatDate(batch.expiryDate)}
                          {batch.expiryDate && batch.expiryDate < today() ? ' · expired' : ''}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {pickedBatch ? (
              <div className="flex items-start justify-between gap-2 rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-primary-900">
                    {pickedBatch.drugName}
                  </p>
                  <p className="truncate text-[11px] text-primary-600">
                    Batch {pickedBatch.batchNumber} · {formatQuantity(pickedBatch.quantity)}{' '}
                    {pickedBatch.unitOfMeasure} on hand · expires{' '}
                    {formatDate(pickedBatch.expiryDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetLine}
                  className="shrink-0 rounded-lg p-1 text-primary-500 transition hover:bg-white"
                  aria-label="Clear the chosen batch"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="return-reason">
                  Why is it going back
                </label>
                <select
                  id="return-reason"
                  className="field"
                  value={lineForm.reason}
                  onChange={(event) =>
                    setLineForm((current) => ({ ...current, reason: event.target.value }))
                  }
                >
                  {returnReasons.map((reason) => (
                    <option key={reason.value} value={reason.value}>
                      {reason.label}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label={
                  pickedBatch
                    ? `Quantity (max ${formatQuantity(pickedBatch.quantity)})`
                    : 'Quantity'
                }
                name="returnQuantity"
                type="number"
                min="0"
                step="any"
                value={lineForm.quantity}
                onChange={(event) =>
                  setLineForm((current) => ({ ...current, quantity: event.target.value }))
                }
                placeholder="0"
                error={quantityTooBig ? 'More than this batch holds' : ''}
              />
            </div>

            <Input
              label={
                lineForm.reason === 'other'
                  ? 'What is the reason (required)'
                  : 'What happened (optional)'
              }
              name="returnDetail"
              value={lineForm.detail}
              placeholder={
                lineForm.reason === 'other' ? 'Explain why it is going back' : 'Bottle broke while unloading'
              }
              onChange={(event) =>
                setLineForm((current) => ({ ...current, detail: event.target.value }))
              }
            />

            {goingToCentre && pickedExpired ? (
              <p className="rounded-lg border border-maroon-200 bg-maroon-50 px-3 py-2 text-[11px] text-maroon-700">
                This lot has expired, so it can only go back to the LG store.
              </p>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addLine}
              disabled={!pickedBatch}
            >
              Add to this return
            </Button>

            {startError ? (
              <p className="text-xs font-medium text-maroon-600">{startError}</p>
            ) : null}

            {lines.length > 0 ? (
              <div className="rounded-xl border border-sand-200 bg-sand-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Going to {chosenDestination?.name}
                </p>
                <ul className="mt-2 divide-y divide-sand-200">
                  {lines.map((line) => (
                    <li key={line.batchId} className="flex items-start gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-primary-900">
                          {line.drugName}
                        </p>
                        <p className="truncate text-[11px] text-primary-500">
                          {formatQuantity(line.quantity)} {line.unitOfMeasure} · Batch{' '}
                          {line.batchNumber} · expires {formatDate(line.expiryDate)}
                        </p>
                        <p className="truncate text-[11px] text-primary-500">
                          {line.reasonLabel}
                          {line.detail ? ` - ${line.detail}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(line.batchId)}
                        className="shrink-0 rounded-lg p-1 text-maroon-500 transition hover:bg-white"
                        aria-label={`Remove ${line.drugName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                <Button type="submit" size="sm" loading={startSaving} className="mt-2 w-full">
                  Send return to {chosenDestination?.name}
                </Button>
              </div>
            ) : (
              <p className="text-[11px] text-primary-400">
                Nothing added yet. Pick a drug above, then add it to the return.
              </p>
            )}
          </form>
        </Card>
      ) : null}

      {items.length > 0 ? (
        <Card padded={false}>
          <div className="flex items-center gap-2 border-b border-sand-200 px-4 py-3 sm:px-5">
            <RotateCcw className="h-4 w-4 text-primary-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-primary-900">Set aside earlier</p>
              <p className="mt-0.5 text-[11px] text-primary-500">
                Stock taken out of use before returns were sent directly. Send it on now.
              </p>
            </div>
          </div>

          <ul className="divide-y divide-sand-100">
            {items.map((item) => (
              <li key={item.batchId} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-primary-900">
                      {item.drugName}
                    </p>
                    <p className="truncate text-xs text-primary-500">
                      {item.batchNumber} · {item.drugCode} · expires {formatDate(item.expiryDate)}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-primary-600">
                      {formatQuantity(item.quantity)} {item.unitOfMeasure} held
                      {item.holdReason ? ` · ${item.holdReason}` : ''}
                    </p>
                    {canRecord ? (
                      <button
                        type="button"
                        onClick={() => openDecision(item)}
                        className="mt-1.5 rounded-lg border border-primary-200 px-2.5 py-1 text-[11px] font-semibold text-primary-700 transition hover:bg-primary-50"
                      >
                        Decide what happens
                      </button>
                    ) : null}
                  </div>
                  <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    {item.expired ? 'Expired' : `${item.ageDays} day(s)`}
                  </span>
                </div>

                {selected && selected.batchId === item.batchId ? (
                  <form
                    onSubmit={submitDecision}
                    className="mt-3 space-y-3 rounded-xl border border-sand-200 bg-sand-50 p-3"
                  >
                    <div>
                      <span className="field-label">Where does it go</span>
                      <div className="flex flex-wrap gap-2">
                        {legacyDecisions.map((option) => {
                          const disabled = item.expired && option.value === 'restocked';
                          const active = form.disposition === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                setForm((current) => ({ ...current, disposition: option.value }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                active
                                  ? 'border-primary-400 bg-white text-primary-900'
                                  : 'border-sand-300 bg-white text-primary-600 hover:text-primary-900'
                              } disabled:cursor-not-allowed disabled:opacity-40`}
                            >
                              <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        label={`Quantity (max ${formatQuantity(item.quantity)})`}
                        name="quantity"
                        type="number"
                        min="0"
                        step="any"
                        value={form.quantity}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, quantity: event.target.value }))
                        }
                      />
                      <Input
                        label="Agreed with"
                        name="agreedWithName"
                        value={form.agreedWithName}
                        placeholder="Name of the person who agreed"
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            agreedWithName: event.target.value
                          }))
                        }
                      />
                    </div>

                    <Input
                      label="Note"
                      name="note"
                      value={form.note}
                      placeholder="What was agreed"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, note: event.target.value }))
                      }
                    />

                    {formError ? (
                      <p className="text-xs font-medium text-maroon-600">{formError}</p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" loading={saving}>
                        Save decision
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedId(null);
                          setForm(emptyLegacyForm);
                          setFormError('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card padded={false}>
        <div className="flex items-center gap-2 border-b border-sand-200 px-4 py-3 sm:px-5">
          <AlertTriangle className="h-4 w-4 text-primary-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-primary-900">Recent returns</p>
            <p className="mt-0.5 text-[11px] text-primary-500">
              What left this store and where it went.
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

        {!loading && history.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center sm:px-5">
            <PackageX className="h-6 w-6 text-leaf-400" aria-hidden="true" />
            <p className="text-sm text-primary-500">No stock has been sent back yet.</p>
          </div>
        ) : null}

        {!loading && history.length > 0 ? (
          <ul className="divide-y divide-sand-100">
            {history.map((record) => (
              <li key={record.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-primary-900">
                    {record.drugName}
                  </p>
                  <p className="truncate text-xs text-primary-500">
                    {formatQuantity(record.quantity)} {record.unitOfMeasure} · Batch{' '}
                    {record.batchNumber}
                    {record.expiryDate ? ` · expires ${formatDate(record.expiryDate)}` : ''}
                    {record.sourceReference ? ` · from ${record.sourceReference}` : ''}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-primary-500">{record.note}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] font-semibold text-primary-700">
                    {record.disposition === 'returned'
                      ? 'Sent'
                      : record.disposition === 'written_off'
                        ? 'Written off'
                        : 'Back in stock'}
                  </p>
                  <p className="text-[11px] text-primary-400">
                    {record.disposition === 'returned'
                      ? record.returnStatus === 'received'
                        ? `signed in · ${titleCase(record.returnOutcome || '')}`
                        : `on its way to ${record.returnToName || 'the LG store'}`
                      : record.disposition === 'written_off'
                        ? 'loss recorded'
                        : 'back in use'}
                  </p>
                  <p className="text-[11px] text-primary-400">
                    {record.recordedByName} · {formatDateTime(record.recordedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}
