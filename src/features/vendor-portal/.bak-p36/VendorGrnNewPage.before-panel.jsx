import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import VendorShell from './VendorShell.jsx';
import { formatCurrency, formatQuantity } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const today = () => new Date().toISOString().slice(0, 10);

let lineSeed = 0;
const emptyLine = () => ({
  key: `line-${Date.now()}-${lineSeed++}`,
  vendorDrugId: '',
  batchNumber: '',
  expiryDate: '',
  quantity: '',
  purchasePrice: '',
  sellingPrice: ''
});

const drugLabel = (drug) =>
  [drug.brandName, drug.strength, drug.dosageForm].filter(Boolean).join(' · ');

export default function VendorGrnNewPage() {
  const navigate = useNavigate();
  const [drugs, setDrugs] = useState([]);
  const [drugsLoading, setDrugsLoading] = useState(true);
  const [form, setForm] = useState({
    supplierName: '',
    supplierInvoiceNumber: '',
    supplierInvoiceDate: '',
    receivedDate: today(),
    notes: '',
    paperInvoiceTotal: ''
  });
  const [lines, setLines] = useState([emptyLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    vendorPortalService
      .listVendorDrugs()
      .then((result) => {
        if (active) {
          setDrugs(result?.items || []);
        }
      })
      .catch(() => {
        if (active) {
          setDrugs([]);
        }
      })
      .finally(() => {
        if (active) {
          setDrugsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const updateForm = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const updateLine = (key, field, value) =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, [field]: value } : line))
    );

  const addLine = () => setLines((current) => [...current, emptyLine()]);

  const removeLine = (key) =>
    setLines((current) => (current.length === 1 ? current : current.filter((line) => line.key !== key)));

  const purchaseTotal = useMemo(
    () =>
      lines.reduce(
        (total, line) => total + Number(line.quantity || 0) * Number(line.purchasePrice || 0),
        0
      ),
    [lines]
  );

  const sellingTotal = useMemo(
    () =>
      lines.reduce(
        (total, line) => total + Number(line.quantity || 0) * Number(line.sellingPrice || 0),
        0
      ),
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
    const incomplete = lines.find(
      (line) =>
        !line.vendorDrugId ||
        !line.batchNumber.trim() ||
        !line.expiryDate ||
        Number(line.quantity) <= 0 ||
        line.purchasePrice === '' ||
        line.sellingPrice === ''
    );
    if (incomplete) {
      setError('Every line needs a drug, batch number, expiry date, quantity, purchase price and selling price.');
      return;
    }

    setSaving(true);
    setError('');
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
          batchNumber: line.batchNumber.trim(),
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
            <h1 className="mt-1 text-xl font-bold tracking-tight text-primary-900">New GRN</h1>
            <p className="mt-1 text-sm text-primary-600">
              Record the stock the supplier delivered. The GRN number is generated when you submit.
            </p>
          </div>
          <Button type="submit" loading={saving}>
            Post GRN
          </Button>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}

        {!drugsLoading && drugs.length === 0 ? (
          <Alert tone="info">
            You have not created any drug yet.{' '}
            <Link to="/vendor/drugs" className="font-semibold underline">
              Create your first drug
            </Link>{' '}
            and it will appear here.
          </Alert>
        ) : null}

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
            <Button type="button" variant="outline" size="sm" onClick={addLine}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add line
            </Button>
          </div>

          <div className="mt-3 space-y-3">
            {lines.map((line, index) => (
              <div key={line.key} className="rounded-2xl border border-sand-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-500">
                    Line {index + 1}
                  </p>
                  {lines.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLine(line.key)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  ) : null}
                </div>

                <div className="mt-2">
                  <label className="field-label" htmlFor={`grn-drug-${line.key}`}>
                    Drug
                  </label>
                  <select
                    id={`grn-drug-${line.key}`}
                    className="field"
                    value={line.vendorDrugId}
                    onChange={(event) => updateLine(line.key, 'vendorDrugId', event.target.value)}
                    required
                  >
                    <option value="">Select one of your drugs</option>
                    {drugs.map((drug) => (
                      <option key={drug.id} value={drug.id}>
                        {drugLabel(drug)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Batch number"
                    value={line.batchNumber}
                    onChange={(event) => updateLine(line.key, 'batchNumber', event.target.value)}
                    required
                  />
                  <Input
                    label="Expiry date"
                    type="date"
                    value={line.expiryDate}
                    onChange={(event) => updateLine(line.key, 'expiryDate', event.target.value)}
                    required
                  />
                  <Input
                    label="Quantity received"
                    type="number"
                    min="0"
                    step="any"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, 'quantity', event.target.value)}
                    required
                  />
                  <Input
                    label="Purchase price (₦)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.purchasePrice}
                    onChange={(event) => updateLine(line.key, 'purchasePrice', event.target.value)}
                    hint="What you paid the supplier"
                    required
                  />
                  <Input
                    label="Selling price (₦)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.sellingPrice}
                    onChange={(event) => updateLine(line.key, 'sellingPrice', event.target.value)}
                    hint="What you sell it for"
                    required
                  />
                  <p className="self-end pb-2 text-xs text-primary-600">
                    Line total at purchase price:{' '}
                    <span className="font-semibold text-primary-900">
                      {formatCurrency(Number(line.quantity || 0) * Number(line.purchasePrice || 0))}
                    </span>
                  </p>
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
              hint="Type it so you can compare with the lines above"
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
                    (difference > 0 ? 'The invoice is higher.' : 'Your lines are higher.')}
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
