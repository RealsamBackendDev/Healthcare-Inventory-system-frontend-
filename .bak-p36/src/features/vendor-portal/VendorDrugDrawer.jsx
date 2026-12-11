import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Input from '../../components/ui/Input.jsx';
import * as vendorPortalService from '../../services/vendorPortal.service.js';

const emptyForm = {
  brandName: '',
  genericName: '',
  strength: '',
  dosageForm: '',
  unitOfMeasure: '',
  reorderLevel: ''
};

const toForm = (drug) =>
  drug
    ? {
        brandName: drug.brandName || '',
        genericName: drug.genericName || '',
        strength: drug.strength || '',
        dosageForm: drug.dosageForm || '',
        unitOfMeasure: drug.unitOfMeasure || '',
        reorderLevel: drug.reorderLevel === null || drug.reorderLevel === undefined ? '' : String(drug.reorderLevel)
      }
    : emptyForm;

const optional = (value) => (value.trim() === '' ? null : value.trim());

export default function VendorDrugDrawer({ open, drug, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(toForm(drug));
      setError('');
    }
  }, [open, drug]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.brandName.trim() || !form.dosageForm.trim()) {
      setError('Enter the brand name and the dosage form.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        brandName: form.brandName.trim(),
        genericName: optional(form.genericName),
        strength: optional(form.strength),
        dosageForm: form.dosageForm.trim(),
        unitOfMeasure: optional(form.unitOfMeasure),
        reorderLevel: form.reorderLevel === '' ? 0 : Number(form.reorderLevel)
      };
      if (drug) {
        await vendorPortalService.updateVendorDrug(drug.id, payload);
      } else {
        await vendorPortalService.createVendorDrug(payload);
      }
      onSaved(drug ? 'Drug updated.' : 'Drug created. It is now available when you record a GRN.');
    } catch (saveError) {
      setError(saveError.message || 'The drug could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={drug ? 'Edit drug' : 'Create new drug'}
      subtitle="Only your vendor account sees this drug"
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        <Input
          label="Drug brand name"
          name="brandName"
          value={form.brandName}
          onChange={update('brandName')}
          placeholder="For example Emzor Paracetamol"
          required
        />

        <Input
          label="Generic name"
          name="genericName"
          value={form.genericName}
          onChange={update('genericName')}
          placeholder="For example Paracetamol"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Strength"
            name="strength"
            value={form.strength}
            onChange={update('strength')}
            placeholder="For example 500 mg"
          />
          <Input
            label="Dosage form"
            name="dosageForm"
            value={form.dosageForm}
            onChange={update('dosageForm')}
            placeholder="For example Tablet"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Unit of measure"
            name="unitOfMeasure"
            value={form.unitOfMeasure}
            onChange={update('unitOfMeasure')}
            placeholder="For example Pack of 10"
          />
          <Input
            label="Reorder level"
            name="reorderLevel"
            type="number"
            min="0"
            step="1"
            value={form.reorderLevel}
            onChange={update('reorderLevel')}
            hint="The quantity at which you want to restock"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-sand-200 pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {drug ? 'Save changes' : 'Create drug'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
