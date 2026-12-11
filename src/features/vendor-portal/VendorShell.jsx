import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, ClipboardList, FileSearch, FileText, LogOut, Menu, PackagePlus, Plus, Store, Truck, Undo2, Wallet, X } from 'lucide-react';
import BrandMark from '../../components/common/BrandMark.jsx';
import NotificationBell from '../../components/layout/NotificationBell.jsx';
import Button from '../../components/ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { initialsOf } from '../../utils/format.js';
import { statusMeta } from '../vendors/vendorStatus.js';

const links = [
  { to: '/vendor', label: 'Stock on hand', icon: Store, end: true },
  { to: '/vendor/grn', label: 'Receive stock', icon: PackagePlus, end: false },
  { to: '/vendor/drugs', label: 'My drugs', icon: Plus, end: false },
  { to: '/vendor/requests', label: 'Requests', icon: ClipboardList, end: false },
  { to: '/vendor/rfqs', label: 'Quotations', icon: FileSearch, end: false },
  { to: '/vendor/invoices', label: 'Invoices', icon: FileText, end: false },
  { to: '/vendor/balances', label: 'Balances', icon: Wallet, end: false },
  { to: '/vendor/dispatch', label: 'Send stock out', icon: Truck, end: false },
  { to: '/vendor/returns', label: 'Returns', icon: Undo2, end: false },
  { to: '/vendor/reports', label: 'Reports', icon: BarChart3, end: false }
];

export default function VendorShell({ children }) {
  const { vendor, user, role, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const meta = statusMeta(vendor?.status);

  const handleSignOut = async () => {
    setSigningOut(true);
    await logout();
  };

  return (
    <div className="min-h-screen bg-sand-50">
      <style>{`@media print { .no-print { display: none !important; } }`}</style>
      <header className="no-print border-b border-sand-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sand-200 text-primary-700 transition hover:bg-primary-50"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <BrandMark className="h-10 w-10 shrink-0" />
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
              className={`hidden items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${meta.className}`}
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
            <NotificationBell />
            <Button variant="outline" size="sm" onClick={handleSignOut} loading={signingOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div className="no-print fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-primary-900/40"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85%] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-sand-200 px-4 py-4">
              <div className="flex items-center gap-2">
                <BrandMark className="h-8 w-8" />
                <p className="text-sm font-bold text-primary-900">Vendor portal</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-sand-200 text-primary-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 px-3 py-4">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-maroon-50 text-maroon-600'
                          : 'text-primary-700 hover:bg-primary-50'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {link.label}
                  </NavLink>
                );
              })}
            </nav>

            <div className="border-t border-sand-200 px-4 py-3">
              <p className="text-xs font-semibold text-primary-900">{user?.fullName}</p>
              <p className="text-[11px] text-primary-500">{vendor?.legalName || 'Vendor'}</p>
            </div>
          </aside>
        </div>
      ) : null}

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
