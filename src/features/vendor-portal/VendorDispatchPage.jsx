import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Plus, RefreshCw, Trash2, Truck } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const today = () => new Date().toISOString().slice(0, 10);

const isoDay = (value) => (value ? String(value).slice(0, 10) : today());

const invoiceLink = (localGovernmentId, date) =>
  `/vendor/invoices/new?localGovernmentId=${localGovernmentId}&date=${isoDay(date)}`;

let lineSeed = 0;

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

const drugKeyOf = (line) => `${line.vendorDrugId || ''}|${line.stateDrugId || ''}`;

const byExpiry = (left, right) => {
  const leftDays = expiryDays(left.expiryDate);
  const rightDays = expiryDays(right.expiryDate);
  if (leftDays === null && rightDays === null) {
    return String(left.batchNumber).localeCompare(String(right.batchNumber));
  }
  if (leftDays === null) {
    return 1;
  }
  if (rightDays === null) {
    return -1;
  }
  return leftDays - rightDays;
};

export default function VendorDispatchPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.VENDOR_STOCK_MANAGE);
  const [stock, setStock] = useState([]);
  const [localGovernments, setLocalGovernments] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [lines, setLines] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedStockId, setSelectedStockId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [form, setForm] = useState({
    localGovernmentId: '',
    dispatchedDate: today(),
    deliveryContactName: '',
    deliveryContactPhone: '',
    notes: ''
  });
  const [lastDispatch, setLastDispatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stockResult, dispatchResult] = await Promise.all([
        vendorPortalService.listDispatchStock(),
        vendorPortalService.listDispatches({ pageSize: 25 })
      ]);
      setStock(stockResult?.items || []);
      setLocalGovernments(stockResult?.localGovernments || []);
      setDispatches(dispatchResult?.items || []);
    } catch (loadError) {
      setError(loadError.message || 'Your stock could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addedIds = useMemo(() => new Set(lines.map((line) => line.stockId)), [lines]);

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const pool = stock.filter((line) => !addedIds.has(line.id));
    if (!needle) {
      return [];
    }
    return pool
      .filter((line) => {
        const days = expiryDays(line.expiryDate);
        return days === null || days >= 0;
      })
      .filter((line) =>
        `${line.drugName} ${line.strength || ''} ${line.dosageForm || ''} ${line.batchNumber}`
          .toLowerCase()
          .includes(needle)
      )
      .sort(byExpiry)
      .slice(0, 8);
  }, [stock, search, addedIds]);

  const expiredBatches = useMemo(
    () => stock.filter((line) => {
      const days = expiryDays(line.expiryDate);
      return days !== null && days < 0;
    }),
    [stock]
  );

  const fefoProblem = (pickedLines) => {
    const groups = new Map();
    pickedLines.forEach((line) => {
      const key = drugKeyOf(line);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(line);
    });

    for (const [key, group] of groups) {
      const requested = new Map(group.map((line) => [line.stockId, Number(line.quantity) || 0]));
      const batches = stock.filter((row) => drugKeyOf(row) === key).sort(byExpiry);
      let blocker = null;

      for (const batch of batches) {
        const days = expiryDays(batch.expiryDate);
        if (days !== null && days < 0) {
          continue;
        }
        const asked = requested.get(batch.id) || 0;
        if (asked > 0 && blocker) {
          return `${group[0].drugName}: send batch ${blocker.batchNumber} first — it expires ${formatDate(
            blocker.expiryDate
          )} and still has ${formatQuantity(blocker.left)}. FEFO means the earliest expiry goes out first.`;
        }
        const left = Number(batch.quantityAvailable) - asked;
        if (left > 0) {
          blocker = { ...batch, left };
        }
      }
    }

    return '';
  };

  const selectedStock = stock.find((line) => line.id === selectedStockId) || null;

  const availableTotal = useMemo(
    () => stock.reduce((sum, line) => sum + Number(line.quantityAvailable), 0),
    [stock]
  );

  const totalQuantity = lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0);
  const totalValue = lines.reduce(
    (sum, line) => sum + Number(line.quantity || 0) * Number(line.unitPrice),
    0
  );

  const addLine = () => {
    setError('');
    setNotice('');
    if (!selectedStock) {
      setError('Search for a drug and pick the batch you are sending.');
      return;
    }
    const amount = Number(quantity);
    if (!(amount > 0)) {
      setError(`Enter how much ${selectedStock.drugName} you are sending.`);
      return;
    }
    const daysLeft = expiryDays(selectedStock.expiryDate);
    if (daysLeft !== null && daysLeft < 0) {
      setError(
        `${selectedStock.drugName} batch ${selectedStock.batchNumber} expired on ${formatDate(
          selectedStock.expiryDate
        )} and cannot be sent out.`
      );
      return;
    }
    if (amount > Number(selectedStock.quantityAvailable)) {
      setError(
        `${selectedStock.drugName} batch ${selectedStock.batchNumber} only has ${formatQuantity(
          selectedStock.quantityAvailable
        )} left.`
      );
      return;
    }
    const nextLine = {
      key: `line-${Date.now()}-${lineSeed++}`,
      stockId: selectedStock.id,
      vendorDrugId: selectedStock.vendorDrugId || null,
      stateDrugId: selectedStock.stateDrugId || null,
      drugName: selectedStock.drugName,
      strength: selectedStock.strength,
      dosageForm: selectedStock.dosageForm,
      batchNumber: selectedStock.batchNumber,
      expiryDate: selectedStock.expiryDate,
      unitPrice: Number(selectedStock.unitPrice),
      quantityAvailable: Number(selectedStock.quantityAvailable),
      quantity: String(amount)
    };
    const problem = fefoProblem([...lines, nextLine]);
    if (problem) {
      setError(problem);
      return;
    }
    setLines((current) => [...current, nextLine]);
    setSelectedStockId('');
    setQuantity('');
    setSearch('');
  };

  const updateQuantity = (key, value) =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, quantity: value } : line))
    );

  const removeLine = (key) => setLines((current) => current.filter((line) => line.key !== key));

  const send = async () => {
    setError('');
    setNotice('');

    if (!form.localGovernmentId) {
      setError('Choose the local government you are sending this stock to.');
      return;
    }

    if (lines.length === 0) {
      setError('Add at least one drug to the list before sending.');
      return;
    }

    const wrongLine = lines.find(
      (line) =>
        !(Number(line.quantity) > 0) || Number(line.quantity) > Number(line.quantityAvailable)
    );
    if (wrongLine) {
      setError(
        `Check the quantity for ${wrongLine.drugName}. You have ${formatQuantity(
          wrongLine.quantityAvailable
        )} left and must send more than zero.`
      );
      return;
    }

    const problem = fefoProblem(lines);
    if (problem) {
      setError(problem);
      return;
    }

    const sentDate = form.dispatchedDate || today();

    setSending(true);
    try {
      const result = await vendorPortalService.createDispatch({
        localGovernmentId: form.localGovernmentId,
        dispatchedDate: sentDate,
        deliveryContactName: form.deliveryContactName.trim() || null,
        deliveryContactPhone: form.deliveryContactPhone.trim() || null,
        notes: form.notes.trim() || null,
        items: lines.map((line) => ({ stockId: line.stockId, quantity: Number(line.quantity) }))
      });
      const dispatch = result.dispatch;
      const where = dispatch.localGovernmentName || 'the logistician';
      setLastDispatch({
        dispatchNumber: dispatch.dispatchNumber,
        localGovernmentId: dispatch.localGovernmentId,
        localGovernmentName: where,
        dispatchedDate: sentDate,
        totalQuantity: dispatch.totalQuantity,
        totalValue: dispatch.totalValue
      });
      setNotice(
        `${dispatch.dispatchNumber} sent to ${where} · ${formatQuantity(
          dispatch.totalQuantity
        )} units · ${formatCurrency(dispatch.totalValue)}. Make the invoice for it below.`
      );
      setLines([]);
      setForm((current) => ({
        ...current,
        deliveryContactName: '',
        deliveryContactPhone: '',
        notes: ''
      }));
      await load();
    } catch (sendError) {
      setError(sendError.message || 'The stock could not be sent.');
    } finally {
      setSending(false);
    }
  };

  return (
    <VendorShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary-900">Send stock out</h1>
            <p className="mt-1 text-sm text-primary-600">
              Send stock straight to a local government without waiting for a request. The quantities
              leave your stock as soon as you send, and you can make the invoice right after.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        {lastDispatch ? (
          <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary-900">
                {lastDispatch.dispatchNumber} is recorded
              </p>
              <p className="text-xs text-primary-600">
                {lastDispatch.localGovernmentName} · {formatDate(lastDispatch.dispatchedDate)}
              </p>
            </div>
            <Link to={invoiceLink(lastDispatch.localGovernmentId, lastDispatch.dispatchedDate)}>
              <Button size="sm">
                <FileText className="h-4 w-4" aria-hidden="true" />
                Make the invoice
              </Button>
            </Link>
          </div>
        ) : null}

        {canManage ? (
          <section className="surface p-4 sm:p-5">
            <h2 className="text-sm font-bold text-primary-900">Dispatch details</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-primary-500">
                  Sending to (local government)
                </span>
                <select
                  className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-primary-800"
                  value={form.localGovernmentId}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, localGovernmentId: event.target.value }))
                  }
                  disabled={loading}
                >
                  <option value="">
                    {loading ? 'Loading local governments…' : 'Choose the local government'}
                  </option>
                  {localGovernments.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
                {!loading && localGovernments.length === 0 ? (
                  <span className="mt-1 block text-[11px] text-maroon-600">
                    No local government was found for your state.
                  </span>
                ) : null}
              </label>
              <Input
                label="Date sent"
                type="date"
                value={form.dispatchedDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, dispatchedDate: event.target.value }))
                }
              />
              <Input
                label="Delivery contact"
                value={form.deliveryContactName}
                onChange={(event) =>
                  setForm((current) => ({ ...current, deliveryContactName: event.target.value }))
                }
                placeholder="Who is handing it over"
              />
              <Input
                label="Contact phone"
                value={form.deliveryContactPhone}
                onChange={(event) =>
                  setForm((current) => ({ ...current, deliveryContactPhone: event.target.value }))
                }
                placeholder="Optional"
              />
              <Input
                label="Note to the logistician"
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Optional, for example the vehicle or driver"
              />
            </div>
          </section>
        ) : null}

        <section className="surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-primary-900">Add drugs to send</h2>
            <span className="text-xs text-primary-500">
              {formatQuantity(availableTotal)} units in {stock.length} batch(es)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-primary-500">
            FEFO: the batch that expires first must go out first. Expired batches cannot be sent.
          </p>

          <div className="mt-3">
            <Input
              label="Search your stock"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSelectedStockId('');
              }}
              placeholder="Type a drug name or batch number"
            />
          </div>

          {loading && stock.length === 0 ? (
            <p className="py-6 text-center text-xs text-primary-400">Loading your stock…</p>
          ) : null}

          {!loading && stock.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
              Nothing in stock to send. Post a GRN first.
            </p>
          ) : null}

          {!loading && stock.length > 0 && !search.trim() ? (
            <p className="mt-3 rounded-2xl border border-dashed border-sand-300 px-3 py-4 text-center text-xs text-primary-500">
              Type a drug name or batch number above. What matches shows here.
            </p>
          ) : null}

          {!loading && stock.length > 0 && search.trim() && matches.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-sand-300 px-3 py-4 text-center text-xs text-primary-500">
              No batch in your stock matches that. Try another name.
            </p>
          ) : null}

          {expiredBatches.length > 0 ? (
            <p className="mt-2 rounded-xl border border-maroon-200 bg-maroon-50 px-3 py-2 text-[11px] font-semibold text-maroon-600">
              {formatQuantity(expiredBatches.length)} expired batch(es) are hidden and cannot be sent out.
            </p>
          ) : null}

          <div className={matches.length > 0 ? 'mt-2 space-y-2' : 'hidden'}>
            {matches.map((line) => {
              const active = selectedStockId === line.id;
              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => setSelectedStockId(active ? '' : line.id)}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    active ? 'border-maroon-300 bg-maroon-50/50' : 'border-sand-200 hover:bg-sand-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">{line.drugName}</p>
                      <p className="text-[11px] text-primary-500">
                        {[line.strength, line.dosageForm].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-xs text-primary-600">
                        Batch {line.batchNumber} · expires {formatDate(line.expiryDate)}
                        {expiryDays(line.expiryDate) !== null ? ` (${expiryDays(line.expiryDate)} day(s) left)` : ''}
                      </p>
                      <p className="text-xs text-primary-600">
                        Selling at {formatCurrency(line.unitPrice)} · {formatQuantity(line.quantityAvailable)} left
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-maroon-600">
                      {active ? 'Picked' : 'Pick'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedStock ? (
            <div className="mt-3 rounded-2xl border border-maroon-200 bg-maroon-50/40 p-3">
              <p className="text-xs font-semibold text-primary-900">
                {selectedStock.drugName} · batch {selectedStock.batchNumber}
              </p>
              <p className="text-[11px] text-primary-500">
                You have {formatQuantity(selectedStock.quantityAvailable)} left in this batch.
              </p>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <div className="w-32">
                  <Input
                    label="Quantity"
                    type="number"
                    min="0"
                    step="any"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                  />
                </div>
                <Button type="button" onClick={addLine}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            </div>
          ) : null}

          <div className="mt-5 border-t border-sand-200 pt-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-primary-900">Sending today</h3>
              <span className="text-xs text-primary-500">{lines.length} drug(s)</span>
            </div>

            {lines.length === 0 ? (
              <p className="mt-2 rounded-2xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
                Search for a drug above, put the quantity and press Add. It shows here before you send.
              </p>
            ) : null}

            <div className="mt-2 space-y-2">
              {lines.map((line) => (
                <div key={line.key} className="rounded-2xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">{line.drugName}</p>
                      <p className="text-[11px] text-primary-500">
                        {[line.strength, line.dosageForm].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-xs text-primary-600">
                        Batch {line.batchNumber} · expires {formatDate(line.expiryDate)}
                        {expiryDays(line.expiryDate) !== null ? ` (${expiryDays(line.expiryDate)} day(s) left)` : ''}
                      </p>
                      <p className="text-xs text-primary-600">
                        Selling at {formatCurrency(line.unitPrice)} · {formatQuantity(line.quantityAvailable)} left
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLine(line.key)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 items-end gap-3">
                    <div className="w-32">
                      <Input
                        label="Quantity"
                        type="number"
                        min="0"
                        step="any"
                        value={line.quantity}
                        onChange={(event) => updateQuantity(line.key, event.target.value)}
                      />
                    </div>
                    <p className="text-right text-sm font-bold text-primary-900">
                      {formatCurrency(Number(line.quantity || 0) * Number(line.unitPrice))}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-sand-50 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Units sending
                </dt>
                <dd className="text-lg font-bold text-primary-900">{formatQuantity(totalQuantity)}</dd>
              </div>
              <div className="rounded-xl bg-sand-50 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                  Value of stock
                </dt>
                <dd className="text-lg font-bold text-primary-900">{formatCurrency(totalValue)}</dd>
              </div>
            </dl>

            <div className="mt-4 flex justify-end">
              <Button
                onClick={send}
                loading={sending}
                disabled={lines.length === 0 || !form.localGovernmentId}
              >
                <Truck className="h-4 w-4" aria-hidden="true" />
                Send to logistician
              </Button>
            </div>
          </div>
        </section>

        <section className="surface p-4 sm:p-5">
          <h2 className="text-sm font-bold text-primary-900">Sent already</h2>
          {dispatches.length === 0 ? (
            <p className="mt-2 text-xs text-primary-500">You have not sent any stock yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {dispatches.map((dispatch) => (
                <div key={dispatch.id} className="rounded-2xl border border-sand-200 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary-900">
                        {dispatch.dispatchNumber}
                      </p>
                      <p className="text-xs text-primary-700">
                        {dispatch.localGovernmentName || 'Logistician not recorded'}
                      </p>
                      <p className="text-[11px] text-primary-500">
                        {formatDate(dispatch.dispatchedDate)} · {dispatch.itemCount} batch(es)
                      </p>
                      {dispatch.deliveryContactName || dispatch.deliveryContactPhone ? (
                        <p className="text-xs text-primary-600">
                          Contact: {[dispatch.deliveryContactName, dispatch.deliveryContactPhone]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      ) : null}
                      {dispatch.notes ? (
                        <p className="text-xs text-primary-600">{dispatch.notes}</p>
                      ) : null}
                      {dispatch.localGovernmentId ? (
                        <Link
                          to={invoiceLink(dispatch.localGovernmentId, dispatch.dispatchedDate)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-maroon-600"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Make the invoice
                        </Link>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold text-primary-900">
                        {formatCurrency(dispatch.totalValue)}
                      </p>
                      <p className="text-[11px] text-primary-500">
                        {formatQuantity(dispatch.totalQuantity)} units
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </VendorShell>
  );
}
