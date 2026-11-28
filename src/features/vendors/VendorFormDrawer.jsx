import { useEffect, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Drawer from '../../components/ui/Drawer.jsx';
import Input from '../../components/ui/Input.jsx';
import Alert from '../../components/ui/Alert.jsx';
import * as vendorsService from '../../services/vendors.service.js';

const emptyForm = {
  legalName: '',
  tradingName: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  address: '',
  tin: '',
  registrationNumber: '',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  loginFullName: '',
  loginEmail: '',
  loginPassword: ''
};

const toForm = (vendor) => {
  if (!vendor) {
    return emptyForm;
  }
  return {
    ...emptyForm,
    legalName: vendor.legalName || '',
    tradingName: vendor.tradingName || '',
    contactName: vendor.contactName || '',
    contactPhone: vendor.contactPhone || '',
    contactEmail: vendor.contactEmail || '',
    address: vendor.address || '',
    tin: vendor.tin || '',
    registrationNumber: vendor.registrationNumber || '',
    bankName: vendor.bankName || '',
    bankAccountName: vendor.bankAccountName || '',
    bankAccountNumber: vendor.bankAccountNumber || ''
  };
};

const optional = (value) => (value.trim() === '' ? null : value.trim());

export default function VendorFormDrawer({ open, vendor, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(toForm(vendor));
      setError('');
    }
  }, [open, vendor]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.legalName.trim()) {
      setError('Enter the registered vendor name.');
      return;
    }
    if (!vendor && (!form.loginEmail.trim() || form.loginPassword.length < 8)) {
      setError('Enter the email the vendor will sign in with and a password of at least 8 characters.');
      return;
    }

    const payload = {
      legalName: form.legalName.trim(),
      tradingName: optional(form.tradingName),
      contactName: optional(form.contactName),
      contactPhone: optional(form.contactPhone),
      contactEmail: optional(form.contactEmail),
      address: optional(form.address),
      tin: optional(form.tin),
      registrationNumber: optional(form.registrationNumber),
      bankName: optional(form.bankName),
      bankAccountName: optional(form.bankAccountName),
      bankAccountNumber: optional(form.bankAccountNumber)
    };

    if (!vendor) {
      payload.loginEmail = form.loginEmail.trim();
      payload.loginPassword = form.loginPassword;
      payload.loginFullName = optional(form.loginFullName);
    }

    setSaving(true);
    setError('');
    try {
      const saved = vendor
        ? await vendorsService.updateVendor(vendor.id, payload)
        : await vendorsService.createVendor(payload);
      onSaved(saved, Boolean(vendor));
    } catch (saveError) {
      setError(saveError.message || 'The vendor could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={vendor ? 'Edit vendor' : 'Register vendor'}
      subtitle={
        vendor
          ? vendor.vendorCode
          : 'Vendors work statewide: once registered, every local government can buy from them'
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert tone="error">{error}</Alert> : null}

        <Input
          label="Registered name"
          name="legalName"
          value={form.legalName}
          onChange={update('legalName')}
          placeholder="As written on the supplier documents"
          required
        />
        <Input
          label="Trading name (optional)"
          name="tradingName"
          value={form.tradingName}
          onChange={update('tradingName')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Contact person" name="contactName" value={form.contactName} onChange={update('contactName')} />
          <Input
            label="Phone"
            name="contactPhone"
            type="tel"
            value={form.contactPhone}
            onChange={update('contactPhone')}
          />
        </div>

        <Input
          label="Email (optional)"
          name="contactEmail"
          type="email"
          value={form.contactEmail}
          onChange={update('contactEmail')}
        />

        <div>
          <label className="field-label" htmlFor="vendor-address">
            Address
          </label>
          <textarea
            id="vendor-address"
            name="address"
            rows={2}
            className="field"
            value={form.address}
            onChange={update('address')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="TIN" name="tin" value={form.tin} onChange={update('tin')} hint="Must be unique" />
          <Input
            label="Registration number"
            name="registrationNumber"
            value={form.registrationNumber}
            onChange={update('registrationNumber')}
          />
        </div>

        <div className="rounded-xl border border-sand-200 bg-sand-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-600">Payment details</p>
          <p className="mt-1 text-xs text-primary-500">
            Recorded for reference only. The system does not make payments.
          </p>
          <div className="mt-3 space-y-3">
            <Input label="Bank" name="bankName" value={form.bankName} onChange={update('bankName')} />
            <Input
              label="Account name"
              name="bankAccountName"
              value={form.bankAccountName}
              onChange={update('bankAccountName')}
            />
            <Input
              label="Account number"
              name="bankAccountNumber"
              value={form.bankAccountNumber}
              onChange={update('bankAccountNumber')}
            />
          </div>
        </div>

        {!vendor ? (
          <div className="rounded-xl border border-primary-200 bg-primary-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Vendor login</p>
            <p className="mt-1 text-xs text-primary-600">
              The vendor uses these details to sign in, publish stock and answer requests. Give them the
              password yourself; it is not shown again.
            </p>
            <div className="mt-3 space-y-3">
              <Input
                label="Sign-in name (optional)"
                name="loginFullName"
                value={form.loginFullName}
                onChange={update('loginFullName')}
                placeholder="Defaults to the contact person"
              />
              <Input
                label="Sign-in email"
                name="loginEmail"
                type="email"
                value={form.loginEmail}
                onChange={update('loginEmail')}
                required
              />
              <Input
                label="Password"
                name="loginPassword"
                type="text"
                value={form.loginPassword}
                onChange={update('loginPassword')}
                hint="At least 8 characters"
                required
              />
            </div>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-sand-200 pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {vendor ? 'Save changes' : 'Register vendor'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
