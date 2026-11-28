import { useEffect, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Input from '../../components/ui/Input.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const emptyForm = {
  drugId: '',
  vendorSku: '',
  batchNumber: '',
  expiryDate: '',
  quantityAvailable: '',
  unitPrice: ''
};

const toForm = (line) =>
  line
    ? {
        drugId: line.drugId,
        vendorSku: line.vendorSku || '',
        batchNumber: line.batchNumber || '',
        expiryDate: line.expiryDate || '',
        quantityAvailable: String(line.quantityAvailable ?? ''),
        unitPrice: String(line.unitPrice ?? '')
      }
    : emptyForm;

const optional = (value) => (value.trim() === '' ? null : value.trim());

export default function VendorStockDrawer({ open, line, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    if (open) {
      setForm(toForm(line));
      setSearch('');
      setError('');
    }
  }, [open, line]);

  useEffect(() => {
    if (!open || line) {
      return;
    }
    let active = true;
    vendorPortalService
      .searchDrugs({ search: debouncedSearch || undefined, limit: 30 })
      .then((result) => {
        if (active) {
          setOptions(result?.items || []);
        }
      })
      .catch(() => {
        if (active) {
          setOptions([]);
        }
      });
    return () => {
      active = false;
    };
  }, [open, line, debouncedSearch]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!line && !form.drugId) {
      setError('Pick the drug this stock is for.');
      return;
    }
    if (!form.batchNumber.trim() || !form.expiryDate) {
      setError('Enter the batch number and expiry date.');
      return;
    }
    if (form.quantityAvailable === '' || form.unitPrice === '') {
      setError('Enter the quantity you can supply and the unit price.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        batchNumber: form.batchNumber.trim(),
        expiryDate: form.expiryDate,
        quantityAvailable: Number(form.quantityAvailable),
        unitPrice: Number(form.unitPrice),
        vendorSku: optional(form.vendorSku)
      };

      if (line) {
        await vendorPortalService.updateStock(line.id, payload);
      } else {
        await vendorPortalService.createStock({ ...payload, drugId: form.drugId });
      }
      onSaved(line ? 'Stock line updated.' : 'Stock line added.');
    } catch (saveError) {
      setError(saveError.message || 'The stock line could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={line ? 'Edit stock line' : 'Add stock'}
      subtitle={line ? line.drugName : 'Publish what you can supply, with price and batch details'}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        {line ? (
          <div className="rounded-xl border border-sand-200 bg-sand-50 px-3 py-2">
            <p className="text-sm font-semibold text-primary-900">{line.drugName}</p>
            <p className="text-xs text-primary-500">
              {[line.strength, line.dosageForm, line.unitOfMeasure].filter(Boolean).join(' · ')}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <Input
              label="Find a drug"
              name="drugSearch"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Type a drug name"
            />
            <div>
              <label className="field-label" htmlFor="vendor-stock-drug">
                Drug
              </label>
              <select
                id="vendor-stock-drug"
                className="field"
                value={form.drugId}
                onChange={update('drugId')}
                required
              >
                <option value="">Select a drug</option>
                {options.map((drug) => (
                  <option key={drug.id} value={drug.id}>
                    {drug.name}
                    {drug.strength ? ` ${drug.strength}` : ''}
                    {drug.dosageForm ? ` · ${drug.dosageForm}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Batch number"
            name="batchNumber"
            value={form.batchNumber}
            onChange={update('batchNumber')}
            required
          />
          <Input
            label="Expiry date"
            name="expiryDate"
            type="date"
            value={form.expiryDate}
            onChange={update('expiryDate')}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Quantity available"
            name="quantityAvailable"
            type="number"
            min="0"
            step="1"
            value={form.quantityAvailable}
            onChange={update('quantityAvailable')}
            required
          />
          <Input
            label="Unit price (₦)"
            name="unitPrice"
            type="number"
            min="0"
            step="0.01"
            value={form.unitPrice}
            onChange={update('unitPrice')}
            required
          />
        </div>

        <Input
          label="Your SKU (optional)"
          name="vendorSku"
          value={form.vendorSku}
          onChange={update('vendorSku')}
        />

        <div className="flex justify-end gap-2 border-t border-sand-200 pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {line ? 'Save changes' : 'Add stock'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
