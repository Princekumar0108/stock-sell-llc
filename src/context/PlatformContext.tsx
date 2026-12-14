import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_CMS_CONFIG,
  DEFAULT_MANUFACTURING_LINES,
  DEFAULT_PACKAGES,
  DEFAULT_SERVICES,
  DEFAULT_SETTINGS,
  DEFAULT_TRANSLATION_RATES,
  ROLE_PERMISSIONS,
} from '../data/defaults.ts';
import {
  apiFetch,
  refreshSessionFromServer,
  subscribeAuth,
  subscribeStoreTopic,
  type SessionUser,
} from '../lib/serverClient.ts';
import type {
  AdminRole,
  AdminUser,
  BlogPost,
  CmsConfig,
  ConsultingPackage,
  ManufacturingLine,
  ServiceItem,
  SystemSettings,
  TranslationRate,
} from '../types/platform.ts';

interface PlatformContextValue {
  user: SessionUser | null;
  emailVerified: boolean;
  authReady: boolean;
  adminProfile: AdminUser | null;
  isAuthorizedStaff: boolean;
  staffRole: AdminRole | null;
  canAccessModule: (moduleKey: string) => boolean;
  refreshAuthSession: () => Promise<boolean>;
  twoFactorVerified: boolean;
  setTwoFactorVerified: (verified: boolean) => void;
  cmsConfig: CmsConfig;
  cmsDraft: CmsConfig | null;
  packages: ConsultingPackage[];
  services: ServiceItem[];
  manufacturingLines: ManufacturingLine[];
  translationRates: TranslationRate[];
  publishedPosts: BlogPost[];
  settings: SystemSettings;
  currentPath: string;
  navigate: (path: string) => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminUser | null>(null);
  const [twoFactorVerified, setTwoFactorVerified] = useState<boolean>(false);

  const [cmsConfig, setCmsConfig] = useState<CmsConfig>(DEFAULT_CMS_CONFIG);
  const [cmsDraft, setCmsDraft] = useState<CmsConfig | null>(null);
  const [packages, setPackages] = useState<ConsultingPackage[]>(DEFAULT_PACKAGES);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [manufacturingLines, setManufacturingLines] = useState<ManufacturingLine[]>(DEFAULT_MANUFACTURING_LINES);
  const [translationRates, setTranslationRates] = useState<TranslationRate[]>(DEFAULT_TRANSLATION_RATES);
  const [publishedPosts, setPublishedPosts] = useState<BlogPost[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  const [currentPath, setCurrentPath] = useState<string>(
    () => (window.location.pathname || '/') + (window.location.search || ''),
  );

  useEffect(() => {
    const onPop = () =>
      setCurrentPath((window.location.pathname || '/') + (window.location.search || ''));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (path: string) => {
    const cleanPath = (path.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
    const searchPart = path.includes('?') ? `?${path.split('?')[1].split('#')[0]}` : '';
    const nextFull = `${cleanPath}${searchPart}`;
    if (nextFull !== currentPath || path !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', path);
      setCurrentPath(nextFull);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const unsub = subscribeAuth((snap) => {
      setUser(snap.user);
      setAdminProfile(snap.adminProfile);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshAuthSession = async (): Promise<boolean> => {
    const snap = await refreshSessionFromServer();
    return Boolean(snap.user?.emailVerified);
  };

  const emailVerified = Boolean(user?.emailVerified);
  const isAuthorizedStaff = Boolean(adminProfile && adminProfile.active && user?.accountType === 'staff');
  const staffRole = isAuthorizedStaff ? adminProfile!.role : null;

  const canAccessModule = useMemo(() => {
    return (moduleKey: string): boolean => {
      if (!staffRole) return false;
      const allowed = ROLE_PERMISSIONS[staffRole] || [];
      return allowed.includes('*') || allowed.includes(moduleKey);
    };
  }, [staffRole]);

  useEffect(() => {
    if (!authReady || !isAuthorizedStaff) {
      setCmsDraft(null);
      return;
    }

    let active = true;
    const loadAdminData = async () => {
      try {
        const data = await apiFetch<{
          cmsConfig: Partial<CmsConfig>;
          cmsDraft: Partial<CmsConfig>;
          packages: ConsultingPackage[];
          services: ServiceItem[];
          manufacturingLines: ManufacturingLine[];
          translationRates: TranslationRate[];
          publishedPosts: BlogPost[];
          settings: Partial<SystemSettings>;
        }>('/api/admin/bootstrap');
        if (!active) return;
        if (data.cmsConfig) setCmsConfig({ ...DEFAULT_CMS_CONFIG, ...data.cmsConfig });
        if (data.cmsDraft) setCmsDraft({ ...DEFAULT_CMS_CONFIG, ...data.cmsDraft });
        if (data.packages?.length) setPackages(data.packages);
        if (data.services?.length) setServices(data.services);
        if (data.manufacturingLines?.length) setManufacturingLines(data.manufacturingLines);
        if (data.translationRates?.length) setTranslationRates(data.translationRates);
        if (data.publishedPosts) setPublishedPosts(data.publishedPosts);
        if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      } catch (err) {
        console.warn('Admin bootstrap sync:', err);
      }
    };

    void loadAdminData();
    const unsub = subscribeStoreTopic(
      ['cms_config', 'packages', 'services', 'manufacturing_lines', 'translation_rates', 'blog_posts', 'settings'],
      () => {
        void loadAdminData();
      },
    );

    return () => {
      active = false;
      unsub();
    };
  }, [authReady, isAuthorizedStaff]);

  return (
    <PlatformContext.Provider
      value={{
        user,
        emailVerified,
        authReady,
        adminProfile,
        isAuthorizedStaff,
        staffRole,
        canAccessModule,
        refreshAuthSession,
        twoFactorVerified,
        setTwoFactorVerified,
        cmsConfig,
        cmsDraft,
        packages,
        services,
        manufacturingLines,
        translationRates,
        publishedPosts,
        settings,
        currentPath,
        navigate,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
