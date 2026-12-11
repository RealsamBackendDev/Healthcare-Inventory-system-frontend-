import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import VendorGrnItemForm from './VendorGrnItemForm.jsx';
import { formatCurrency, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const today = () => new Date().toISOString().slice(0, 10);

let lineSeed = 0;

export default function VendorGrnNewPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    supplierName: '',
    supplierInvoiceNumber: '',
    supplierInvoiceDate: '',
    receivedDate: today(),
    notes: '',
    paperInvoiceTotal: ''
  });
  const [lines, setLines] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateForm = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const saveLine = (saved) => {
    setLines((current) => {
      if (saved.key) {
        return current.map((line) => (line.key === saved.key ? { ...saved, key: saved.key } : line));
      }
      return [...current, { ...saved, key: `line-${Date.now()}-${lineSeed++}` }];
    });
    if (saved.key) {
      setNotice('Item updated.');
      setEditing(null);
      setFormOpen(false);
      return;
    }
    setNotice('Drug added to the GRN. Search the next one.');
  };

  const removeLine = (key) => setLines((current) => current.filter((line) => line.key !== key));

  const purchaseTotal = useMemo(
    () =>
      lines.reduce((total, line) => total + Number(line.quantity || 0) * Number(line.purchasePrice || 0), 0),
    [lines]
  );

  const sellingTotal = useMemo(
    () =>
      lines.reduce((total, line) => total + Number(line.quantity || 0) * Number(line.sellingPrice || 0), 0),
    [lines]
  );

  const paperTotal = form.paperInvoiceTotal === '' ? null : Number(form.paperInvoiceTotal);
  const difference = paperTotal === null ? null : Math.round((paperTotal - purchaseTotal) * 100) / 100;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.supplierName.trim()) {
      setError('Enter the supplier name.');
      return;
    }
    if (lines.length === 0) {
      setError('Add at least one drug to the GRN.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await vendorPortalService.createGrn({
        supplierName: form.supplierName.trim(),
        supplierInvoiceNumber: form.supplierInvoiceNumber.trim() || null,
        supplierInvoiceDate: form.supplierInvoiceDate || null,
        receivedDate: form.receivedDate || today(),
        notes: form.notes.trim() || null,
        paperInvoiceTotal: paperTotal,
        items: lines.map((line) => ({
          vendorDrugId: line.vendorDrugId,
          batchNumber: line.batchNumber,
          expiryDate: line.expiryDate,
          quantity: Number(line.quantity),
          purchasePrice: Number(line.purchasePrice),
          sellingPrice: Number(line.sellingPrice)
        }))
      });
      navigate(`/vendor/grn/${result.grn.id}`, { replace: true });
    } catch (saveError) {
      setError(saveError.message || 'The GRN could not be posted.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <VendorShell>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/vendor/grn"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 hover:text-primary-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              All GRNs
            </Link>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-primary-900">Record a delivery</h1>
            <p className="mt-1 text-sm text-primary-600">
              Record the stock the supplier delivered. The GRN number is generated when you submit.
            </p>
          </div>
          <Button type="submit" loading={saving}>
            Post GRN
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <section className="surface p-4 sm:p-5">
          <h2 className="text-sm font-bold text-primary-900">Supplier and invoice</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Input
              label="Supplier name"
              name="supplierName"
              value={form.supplierName}
              onChange={updateForm('supplierName')}
              placeholder="Who delivered the stock"
              required
            />
            <Input
              label="Supplier invoice number"
              name="supplierInvoiceNumber"
              value={form.supplierInvoiceNumber}
              onChange={updateForm('supplierInvoiceNumber')}
              placeholder="The number on the hardcopy invoice"
            />
            <Input
              label="Supplier invoice date"
              name="supplierInvoiceDate"
              type="date"
              value={form.supplierInvoiceDate}
              onChange={updateForm('supplierInvoiceDate')}
            />
            <Input
              label="Date received"
              name="receivedDate"
              type="date"
              value={form.receivedDate}
              onChange={updateForm('receivedDate')}
            />
          </div>
          <div className="mt-4">
            <Input
              label="Notes"
              name="notes"
              value={form.notes}
              onChange={updateForm('notes')}
              placeholder="Optional, for example the delivery vehicle or who received it"
            />
          </div>
        </section>

        <section className="surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-primary-900">Stock received</h2>
            {formOpen ? null : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setNotice('');
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            )}
          </div>

          {formOpen ? (
            <VendorGrnItemForm
              key={editing ? `edit-${editing.key}` : 'add'}
              line={editing}
              onSaved={saveLine}
              onCancel={() => {
                setEditing(null);
                setFormOpen(false);
              }}
            />
          ) : null}

          <div className="mt-3 space-y-2">
            {lines.length === 0 && !formOpen ? (
              <p className="rounded-2xl border border-dashed border-sand-300 px-3 py-6 text-center text-xs text-primary-500">
                No drug added yet. Tap Add and type the drug name.
              </p>
            ) : null}

            {lines.map((line, index) => (
              <div
                key={line.key}
                className="rounded-2xl border border-sand-200 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary-500">
                      Item {index + 1}
                    </p>
                    <p className="truncate text-sm font-semibold text-primary-900">{line.drugName}</p>
                    <p className="mt-0.5 text-xs text-primary-600">
                      Batch {line.batchNumber} · Expires {line.expiryDate}
                    </p>
                    <p className="text-xs text-primary-600">
                      {formatQuantity(line.quantity)} × {formatCurrency(line.purchasePrice)} ={' '}
                      <span className="font-semibold text-primary-900">
                        {formatCurrency(Number(line.quantity) * Number(line.purchasePrice))}
                      </span>
                    </p>
                    <p className="text-xs text-primary-500">
                      Selling at {formatCurrency(line.sellingPrice)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setNotice('');
                        setEditing(line);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeLine(line.key)}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface p-4 sm:p-5">
          <h2 className="text-sm font-bold text-primary-900">Totals</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-sand-50 px-3 py-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                Purchase total
              </dt>
              <dd className="text-lg font-bold text-primary-900">{formatCurrency(purchaseTotal)}</dd>
            </div>
            <div className="rounded-xl bg-sand-50 px-3 py-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                Selling value
              </dt>
              <dd className="text-lg font-bold text-primary-900">{formatCurrency(sellingTotal)}</dd>
            </div>
            <div className="rounded-xl bg-sand-50 px-3 py-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-primary-500">
                Total units
              </dt>
              <dd className="text-lg font-bold text-primary-900">
                {formatQuantity(lines.reduce((total, line) => total + Number(line.quantity || 0), 0))}
              </dd>
            </div>
          </dl>

          <div className="mt-4 max-w-sm">
            <Input
              label="Total on the hardcopy invoice (₦)"
              type="number"
              min="0"
              step="0.01"
              value={form.paperInvoiceTotal}
              onChange={updateForm('paperInvoiceTotal')}
              hint="Type it so you can compare with the items above"
            />
            {difference !== null ? (
              <p
                className={`mt-2 text-xs font-semibold ${
                  difference === 0 ? 'text-leaf-700' : 'text-maroon-600'
                }`}
              >
                {difference === 0
                  ? 'Matches the invoice total.'
                  : `Different by ${formatCurrency(Math.abs(difference))}. ` +
                    (difference > 0 ? 'The invoice is higher.' : 'Your items are higher.')}
              </p>
            ) : null}
          </div>
        </section>

        <div className="flex flex-wrap justify-end gap-2">
          <Link to="/vendor/grn">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={saving}>
            Post GRN and generate invoice
          </Button>
        </div>
      </form>
    </VendorShell>
  );
}
