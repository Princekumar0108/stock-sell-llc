import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import corporateBgImg from '../../assets/images/admin_login_corporate_bg_1796896759776.jpg';
import { usePlatform } from '../../context/PlatformContext.tsx';
import {
  getPinAuthStatus,
  loginWithAdminPin,
  setupAdminPin,
} from '../../lib/serverClient.ts';

export const AdminLoginPage: React.FC = () => {
  const {
    authReady,
    isAuthorizedStaff,
    cmsConfig,
    navigate,
  } = usePlatform();

  const [needsPinSetup, setNeedsPinSetup] = useState(false);
  const [statusChecked, setStatusChecked] = useState(false);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    getPinAuthStatus()
      .then((res) => {
        if (!active) return;
        setNeedsPinSetup(Boolean(res.needsPinSetup));
      })
      .catch(() => {
        // default to PIN unlock view if status request fails
      })
      .finally(() => {
        if (active) setStatusChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const getPostLoginTarget = (): string => {
    try {
      const saved = sessionStorage.getItem('sns_admin_redirect');
      if (saved && (saved === '/admin' || (saved.startsWith('/admin/') && !saved.startsWith('/admin/login')))) {
        sessionStorage.removeItem('sns_admin_redirect');
        return saved;
      }
    } catch {
      // ignore
    }
    return '/admin/dashboard';
  };

  useEffect(() => {
    if (isAuthorizedStaff) {
      navigate(getPostLoginTarget());
    }
  }, [isAuthorizedStaff, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pin.trim();
    if (!cleanPin) return;

    setErrorMsg('');
    setSubmitting(true);
    try {
      if (needsPinSetup) {
        await setupAdminPin(cleanPin);
      } else {
        await loginWithAdminPin(cleanPin);
      }
      setPin('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to unlock admin panel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#030A1F] flex items-center justify-center p-4 sm:p-6 lg:p-10 overflow-y-auto">
      {/* Full-Viewport Immersive Corporate Background Photography + Measured Scrim */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-br from-[#030A1F] via-[#091D4A] to-[#0E2B6B]">
        <img
          src={corporateBgImg}
          alt="Corporate financial district skyline at twilight"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-75 scale-[1.01]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#030A1F]/88 via-[#07173E]/72 to-[#040E26]/86"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(at 18% 20%, rgba(234, 88, 12, 0.24) 0px, transparent 50%), radial-gradient(at 84% 78%, rgba(37, 99, 235, 0.28) 0px, transparent 48%)',
          }}
        />
      </div>

      {/* Centered Split Executive Shell */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch my-auto">
        {/* Left Glassmorphic Brand & Operations Showcase */}
        <div className="hidden lg:flex lg:col-span-6 rounded-3xl bg-[#04102B]/52 backdrop-blur-xl border border-white/18 shadow-[0_28px_70px_rgba(3,10,31,0.55)] text-white p-9 xl:p-11 flex-col justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center bg-gradient-to-r from-[#E31E24] to-[#EA580C] text-white font-extrabold italic text-base px-3.5 py-1.5 rounded-xl shadow-md whitespace-nowrap shrink-0">
              {cmsConfig.logoText}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide text-white truncate">
                {cmsConfig.companyName}
              </p>
              <p className="text-[11px] text-blue-200/85 truncate">{cmsConfig.tagline}</p>
            </div>
          </div>

          <div className="my-auto py-8 space-y-5 max-w-lg">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#FBBF24]">
              <ShieldCheck className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span>Admin Panel Workspace</span>
            </div>

            <h1 className="text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight text-white text-balance">
              Operations, Sourcing &amp; Trade Administration
            </h1>

            <p className="text-sm text-blue-100/90 leading-relaxed">
              Manage CRM leads, customers, appointments, China supplier verification, translation requests, invoices, contracts, and system catalog data from one dedicated admin workspace.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-white/[0.08] border border-white/14 p-3.5 backdrop-blur-md">
                <p className="text-lg font-extrabold font-mono-tabular text-white">21 Desks</p>
                <p className="text-[11px] text-blue-200/90 mt-0.5">Unified Modules</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#EA580C]/25 to-white/[0.06] border border-[#FB923C]/35 p-3.5 backdrop-blur-md">
                <p className="text-lg font-extrabold font-mono-tabular text-[#FBBF24]">PIN Lock</p>
                <p className="text-[11px] text-orange-100/90 mt-0.5">Password Only</p>
              </div>
              <div className="rounded-2xl bg-white/[0.08] border border-white/14 p-3.5 backdrop-blur-md">
                <p className="text-lg font-extrabold font-mono-tabular text-emerald-300">In-Memory</p>
                <p className="text-[11px] text-blue-200/90 mt-0.5">Zero Database</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-100/85">
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-[#FBBF24]" />
              <span>{cmsConfig.footerAddress}</span>
            </span>
          </div>
        </div>

        {/* Right Floating Glassmorphism PIN Card */}
        <div className="lg:col-span-6 flex flex-col justify-center items-center">
          <div className="w-full max-w-md">
            <div className="rounded-3xl bg-white/94 backdrop-blur-2xl border border-white/65 shadow-[0_32px_80px_rgba(3,10,31,0.65)] overflow-hidden">
              <div className="relative bg-gradient-to-r from-[#06163B]/95 via-[#0A224E]/95 to-[#163F8C]/95 px-6 py-5 text-white border-b border-white/15">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#E31E24] via-[#EA580C] to-[#FBBF24]"
                />
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="lg:hidden flex items-center gap-2 mb-1.5">
                      <span className="inline-block bg-gradient-to-r from-[#E31E24] to-[#EA580C] text-white font-extrabold italic text-xs px-2.5 py-0.5 rounded-md">
                        {cmsConfig.logoText}
                      </span>
                      <span className="text-[11px] font-semibold text-blue-200 truncate">
                        {cmsConfig.companyName}
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold tracking-tight text-white">
                      {needsPinSetup ? 'Set Admin PIN' : 'Admin Panel Login'}
                    </h2>
                    <p className="text-xs text-blue-200 mt-0.5">
                      {needsPinSetup
                        ? 'Create a PIN password to protect the admin panel'
                        : 'Enter your PIN password to unlock'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                    {needsPinSetup ? (
                      <KeyRound className="w-5 h-5 text-[#FBBF24]" />
                    ) : (
                      <Lock className="w-5 h-5 text-[#FBBF24]" />
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50/95 border border-red-200 text-red-800 text-xs font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {!authReady || !statusChecked ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-semibold text-[#0A224E]">Checking admin status...</p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {needsPinSetup && (
                      <div className="p-3 rounded-xl bg-blue-50/90 border border-blue-200 text-[#0A224E] text-xs font-medium leading-relaxed">
                        Choose a PIN password (4 or more characters) to lock and access your Admin Panel.
                      </div>
                    )}

                    <div>
                      <label htmlFor="admin-pin-input" className="block text-xs font-bold text-slate-700 mb-1.5">
                        PIN Password
                      </label>
                      <div className="relative">
                        <input
                          id="admin-pin-input"
                          type={showPin ? 'text' : 'password'}
                          required
                          autoFocus
                          minLength={needsPinSetup ? 4 : undefined}
                          autoComplete={needsPinSetup ? 'new-password' : 'current-password'}
                          value={pin}
                          onChange={(e) => setPin(e.target.value)}
                          placeholder={needsPinSetup ? 'Enter new PIN password (min 4 chars)' : 'Enter PIN password'}
                          className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-300 text-sm font-mono-tabular tracking-wider text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPin((prev) => !prev)}
                          aria-label={showPin ? 'Hide PIN password' : 'Show PIN password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0A224E] via-[#123675] to-[#1D4ED8] hover:opacity-95 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {submitting
                          ? 'Unlocking...'
                          : needsPinSetup
                            ? 'Save PIN & Open Admin'
                            : 'Login'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
