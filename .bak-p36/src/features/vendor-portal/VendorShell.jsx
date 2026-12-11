import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ClipboardList, LogOut, Store } from 'lucide-react';
import BrandMark from '../../components/common/BrandMark.jsx';
import Button from '../../components/ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { initialsOf } from '../../utils/format.js';
import { statusMeta } from '../vendors/vendorStatus.js';

const links = [
  { to: '/vendor', label: 'My stock', icon: Store, end: true },
  { to: '/vendor/requests', label: 'Requests', icon: ClipboardList, end: false }
];

export default function VendorShell({ children }) {
  const { vendor, user, role, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const meta = statusMeta(vendor?.status);

  const handleSignOut = async () => {
    setSigningOut(true);
    await logout();
  };

  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-sand-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-primary-900">
                {vendor?.legalName || 'Vendor portal'}
              </p>
              <p className="truncate text-[11px] uppercase tracking-[0.16em] text-primary-500">
                {vendor?.code ? `${vendor.code} · Vendor portal` : 'Vendor portal'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
            >
              {meta.label}
            </span>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-leaf-100 text-[11px] font-bold text-primary-800">
                {initialsOf(user?.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-primary-900">{user?.fullName}</p>
                <p className="truncate text-[11px] text-primary-500">{role?.name || 'Vendor'}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut} loading={signingOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <nav className="mb-4 flex flex-wrap gap-2">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] transition ${
                    isActive
                      ? 'border-maroon-200 bg-maroon-50 text-maroon-600'
                      : 'border-sand-200 text-primary-500 hover:bg-primary-50'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {link.label}
              </NavLink>
            );
          })}
        </nav>
        {children}
      </main>
    </div>
  );
}
