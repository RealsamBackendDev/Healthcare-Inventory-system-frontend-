import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Input from '../../components/ui/Input.jsx';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { formatCurrency } from '../../utils/format.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Infusion',
  'Cream',
  'Ointment',
  'Eye drops',
  'Ear drops',
  'Suppository',
  'Inhaler',
  'Sachet',
  'Granules'
];

const blankForm = {
  vendorDrugId: '',
  drugName: '',
  batchNumber: '',
  expiryDate: '',
  quantity: '',
  purchasePrice: '',
  sellingPrice: ''
};

const toForm = (line) =>
  line
    ? {
        vendorDrugId: line.vendorDrugId,
        drugName: line.drugName,
        batchNumber: line.batchNumber,
        expiryDate: line.expiryDate,
        quantity: String(line.quantity),
        purchasePrice: String(line.purchasePrice),
        sellingPrice: String(line.sellingPrice)
      }
    : blankForm;

const drugLabel = (drug) =>
  [drug.brandName, drug.strength, drug.dosageForm].filter(Boolean).join(' · ');

export default function VendorGrnLineDrawer({ open, line, onClose, onSaved }) {
  const [form, setForm] = useState(blankForm);
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dosageForm, setDosageForm] = useState('Tablet');
  const [strength, setStrength] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    if (open) {
      setForm(toForm(line));
      setSearch(line ? line.drugName : '');
      setDosageForm('Tablet');
      setStrength('');
      setError('');
    }
  }, [open, line]);

  useEffect(() => {
    if (!open || form.vendorDrugId) {
      return;
    }
    let active = true;
    setLoading(true);
    vendorPortalService
      .listVendorDrugs({ search: debouncedSearch || undefined })
      .then((result) => {
        if (active) {
          setOptions(result?.items || []);
        }
      })
      .catch(() => {
        if (active) {
          setOptions([]);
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
  }, [open, form.vendorDrugId, debouncedSearch]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const pickDrug = (drug) =>
    setForm((current) => ({
      ...current,
      vendorDrugId: drug.id,
      drugName: drugLabel(drug)
    }));

  const clearDrug = () =>
    setForm((current) => ({ ...current, vendorDrugId: '', drugName: '' }));

  const typedName = search.trim();
  const matchesTyped = options.some(
    (drug) => drug.brandName.toLowerCase() === typedName.toLowerCase()
  );
  const canCreate = !form.vendorDrugId && typedName.length >= 2 && !matchesTyped;

  const handleCreate = async () => {
    if (typedName.length < 2) {
      setError('Type at least two letters of the drug name.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const drug = await vendorPortalService.createVendorDrug({
        brandName: typedName,
        dosageForm,
        strength: strength.trim() || null
      });
      pickDrug(drug);
      setSearch(drugLabel(drug));
      setStrength('');
    } catch (createError) {
      setError(createError.message || 'The drug could not be created.');
    } finally {
      setCreating(false);
    }
  };

  const quantity = Number(form.quantity || 0);
  const purchasePrice = Number(form.purchasePrice || 0);
  const lineTotal = quantity * purchasePrice;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.vendorDrugId) {
      setError('Choose the drug, or create it in the box above.');
      return;
    }
    if (!form.batchNumber.trim() || !form.expiryDate) {
      setError('Enter the batch number and expiry date.');
      return;
    }
    if (quantity <= 0) {
      setError('Enter the quantity received.');
      return;
    }
    if (form.purchasePrice === '' || form.sellingPrice === '') {
      setError('Enter both the purchase price and the selling price.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      onSaved({
        key: line ? line.key : undefined,
        vendorDrugId: form.vendorDrugId,
        drugName: form.drugName,
        batchNumber: form.batchNumber.trim(),
        expiryDate: form.expiryDate,
        quantity,
        purchasePrice,
        sellingPrice: Number(form.sellingPrice)
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={line ? 'Edit GRN item' : 'Add drug to GRN'}
      subtitle={line ? line.drugName : 'Type the drug name, then fill the batch details'}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        {form.vendorDrugId ? (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-leaf-700">Drug</p>
              <p className="text-sm font-semibold text-primary-900">{form.drugName}</p>
            </div>
            {line ? null : (
              <Button type="button" variant="ghost" size="sm" onClick={clearDrug}>
                Change
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <Input
              label="Drug name"
              name="grnDrugSearch"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Type a drug name"
              hint="Search your drugs, or create a new one below"
            />

            <div className="max-h-56 space-y-1 overflow-y-auto">
              {options.map((drug) => (
                <button
                  key={drug.id}
                  type="button"
                  onClick={() => pickDrug(drug)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-sand-200 px-3 py-2 text-left text-sm text-primary-800 transition hover:border-primary-300 hover:bg-primary-50"
                >
                  <span className="min-w-0 truncate">{drugLabel(drug)}</span>
                  <Check className="h-4 w-4 shrink-0 text-primary-300" aria-hidden="true" />
                </button>
              ))}
              {!loading && options.length === 0 ? (
                <p className="px-1 text-xs text-primary-500">No drug matches that name.</p>
              ) : null}
            </div>

            {canCreate ? (
              <div className="space-y-3 rounded-xl border border-dashed border-primary-300 bg-primary-50/60 p-3">
                <p className="text-xs font-semibold text-primary-700">
                  Not in My drugs yet. Create “{typedName}” now and use it on this GRN.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="field-label" htmlFor="grn-new-dosage">
                      Dosage form
                    </label>
                    <select
                      id="grn-new-dosage"
                      className="field"
                      value={dosageForm}
                      onChange={(event) => setDosageForm(event.target.value)}
                    >
                      {DOSAGE_FORMS.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="Strength (optional)"
                    name="grnNewStrength"
                    value={strength}
                    onChange={(event) => setStrength(event.target.value)}
                    placeholder="e.g. 500mg"
                  />
                </div>
                <Button type="button" size="sm" onClick={handleCreate} loading={creating}>
                  Create and use
                </Button>
              </div>
            ) : null}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Batch number"
            name="grnBatchNumber"
            value={form.batchNumber}
            onChange={update('batchNumber')}
            required
          />
          <Input
            label="Expiry date"
            name="grnExpiryDate"
            type="date"
            value={form.expiryDate}
            onChange={update('expiryDate')}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Quantity received"
            name="grnQuantity"
            type="number"
            min="0"
            step="any"
            value={form.quantity}
            onChange={update('quantity')}
            required
          />
          <Input
            label="Purchase price (₦)"
            name="grnPurchasePrice"
            type="number"
            min="0"
            step="0.01"
            value={form.purchasePrice}
            onChange={update('purchasePrice')}
            hint="What you paid the supplier"
            required
          />
        </div>

        <Input
          label="Selling price (₦)"
          name="grnSellingPrice"
          type="number"
          min="0"
          step="0.01"
          value={form.sellingPrice}
          onChange={update('sellingPrice')}
          hint="What you sell it for"
          required
        />

        <p className="text-xs text-primary-600">
          Line total at purchase price:{' '}
          <span className="font-semibold text-primary-900">{formatCurrency(lineTotal)}</span>
        </p>

        <div className="flex justify-end gap-2 border-t border-sand-200 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {line ? 'Save item' : 'Add to GRN'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
