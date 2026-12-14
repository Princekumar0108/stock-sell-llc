import React from 'react';
import { AdminLoginPage } from './components/admin/AdminLoginPage.tsx';
import { AdminShell, resolveAdminModuleFromPath } from './components/admin/AdminShell.tsx';
import { PlatformProvider, usePlatform } from './context/PlatformContext.tsx';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-red-200 p-6 space-y-3 shadow">
            <h1 className="text-lg font-extrabold text-red-700">Application Error</h1>
            <p className="text-xs text-slate-700 break-words font-mono-tabular">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const RouterView: React.FC = () => {
  const { currentPath, isAuthorizedStaff, navigate } = usePlatform();
  const normalized = (currentPath.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';

  if (!isAuthorizedStaff || normalized === '/admin/login' || normalized.startsWith('/admin/login/')) {
    return <AdminLoginPage />;
  }

  const adminPath = normalized === '/' ? '/admin/dashboard' : normalized;
  const { moduleKey, isValid } = resolveAdminModuleFromPath(adminPath);
  return (
    <AdminShell
      activeModule={moduleKey}
      unknownSubRoute={isValid ? undefined : adminPath}
      onSelectModule={(nextModule) =>
        navigate(nextModule === 'dashboard' ? '/admin/dashboard' : `/admin/${nextModule}`)
      }
    />
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <RouterView />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
