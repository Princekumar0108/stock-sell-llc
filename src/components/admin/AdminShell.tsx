import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Command,
  CreditCard,
  FileSignature,
  FileText,
  FolderKanban,
  Globe,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { apiFetch, logOut, subscribeStoreTopic } from '../../lib/serverClient.ts';
import type {
  ActivityLog,
  AdminUser,
  Appointment,
  BlogPost,
  CmsRevision,
  ContractRecord,
  Customer,
  InvoiceRecord,
  Lead,
  NotificationLog,
  PaymentRecord,
  Project,
  SourcingRequest,
  Supplier,
  TranslationRequest,
} from '../../types/platform.ts';
import { AdminFinanceCmsModules } from './AdminFinanceCmsModules.tsx';
import { AdminOperationsModules } from './AdminOperationsModules.tsx';
import { AdminOverview } from './AdminOverview.tsx';

export type AdminModuleKey =
  | 'dashboard'
  | 'customers'
  | 'leads'
  | 'packages'
  | 'services'
  | 'appointments'
  | 'projects'
  | 'sourcing'
  | 'suppliers'
  | 'translation'
  | 'payments'
  | 'invoices'
  | 'contracts'
  | 'staff'
  | 'cms'
  | 'blog'
  | 'notifications'
  | 'analytics'
  | 'settings'
  | 'admin-users'
  | 'activity-logs';

type SidebarSectionGroup =
  | 'Overview'
  | 'CRM & Client Desk'
  | 'Trade & Sourcing Desk'
  | 'Billing & Agreements'
  | 'Content & System';

const SIDEBAR_ITEMS: {
  key: AdminModuleKey;
  label: string;
  group: SidebarSectionGroup;
  icon: React.ReactNode;
}[] = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { key: 'analytics', label: 'Analytics', group: 'Overview', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },

  { key: 'customers', label: 'Customers', group: 'CRM & Client Desk', icon: <Users className="w-4 h-4 shrink-0" /> },
  { key: 'leads', label: 'Leads & CRM', group: 'CRM & Client Desk', icon: <UserCheck className="w-4 h-4 shrink-0" /> },
  { key: 'appointments', label: 'Appointments', group: 'CRM & Client Desk', icon: <Calendar className="w-4 h-4 shrink-0" /> },
  { key: 'projects', label: 'Projects', group: 'CRM & Client Desk', icon: <FolderKanban className="w-4 h-4 shrink-0" /> },

  { key: 'sourcing', label: 'Product Sourcing', group: 'Trade & Sourcing Desk', icon: <Search className="w-4 h-4 shrink-0" /> },
  { key: 'suppliers', label: 'Suppliers', group: 'Trade & Sourcing Desk', icon: <Building2 className="w-4 h-4 shrink-0" /> },
  { key: 'translation', label: 'Translation', group: 'Trade & Sourcing Desk', icon: <Languages className="w-4 h-4 shrink-0" /> },
  { key: 'packages', label: 'Packages', group: 'Trade & Sourcing Desk', icon: <Package className="w-4 h-4 shrink-0" /> },
  { key: 'services', label: 'Services', group: 'Trade & Sourcing Desk', icon: <Briefcase className="w-4 h-4 shrink-0" /> },

  { key: 'payments', label: 'Payments', group: 'Billing & Agreements', icon: <CreditCard className="w-4 h-4 shrink-0" /> },
  { key: 'invoices', label: 'Invoices', group: 'Billing & Agreements', icon: <FileText className="w-4 h-4 shrink-0" /> },
  { key: 'contracts', label: 'Contracts', group: 'Billing & Agreements', icon: <FileSignature className="w-4 h-4 shrink-0" /> },

  { key: 'cms', label: 'Website CMS', group: 'Content & System', icon: <Globe className="w-4 h-4 shrink-0" /> },
  { key: 'blog', label: 'Blog & Resources', group: 'Content & System', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { key: 'notifications', label: 'Notifications', group: 'Content & System', icon: <Bell className="w-4 h-4 shrink-0" /> },
  { key: 'staff', label: 'Staff', group: 'Content & System', icon: <Users className="w-4 h-4 shrink-0" /> },
  { key: 'admin-users', label: 'Admin Users', group: 'Content & System', icon: <Shield className="w-4 h-4 shrink-0" /> },
  { key: 'activity-logs', label: 'Activity Logs', group: 'Content & System', icon: <Activity className="w-4 h-4 shrink-0" /> },
  { key: 'settings', label: 'Settings', group: 'Content & System', icon: <Settings className="w-4 h-4 shrink-0" /> },
];

const SIDEBAR_GROUPS: SidebarSectionGroup[] = [
  'Overview',
  'CRM & Client Desk',
  'Trade & Sourcing Desk',
  'Billing & Agreements',
  'Content & System',
];

const MODULE_SUBTITLES: Record<AdminModuleKey, string> = {
  dashboard: 'Executive overview across consulting, China trade, and billing operations.',
  analytics: 'Live revenue attribution, pipeline velocity, and operational reporting exports.',
  customers: 'Manage client accounts, package allocations, consultants, and history.',
  leads: 'Track inbound inquiries, assign executives, log follow-ups, and convert accounts.',
  appointments: 'Coordinate scheduled consultations, Calendly links, and follow-up actions.',
  projects: 'Oversee active client engagements, stage boards, and China delivery milestones.',
  sourcing: 'Review factory sourcing briefs, supplier quotes, and landed margin estimates.',
  suppliers: 'Verify Chinese manufacturers, compliance audits, MOQs, and factory readiness.',
  translation: 'Manage Chinese interpretation service pricing and client translation briefs.',
  packages: 'Configure public consulting tiers, pricing, deliverables, and availability.',
  services: 'Maintain service catalog offerings and industrial manufacturing lines.',
  payments: 'Track Stripe, PayPal, and ACH transactions, balances, and receipt printing.',
  invoices: 'Generate client invoices, monitor receivables, and reconcile paid balances.',
  contracts: 'Draft consulting & sourcing agreements, track e-signatures, and archive records.',
  cms: 'Edit and publish live homepage copy, branding, hero imagery, and contact links.',
  blog: 'Author and publish trade insights, guides, and public resource articles.',
  notifications: 'Review automated and manual client outreach alerts across channels.',
  staff: 'Monitor employee assignments, client workloads, and departmental capacity.',
  'admin-users': 'Govern 7-tier role permissions and UID bindings.',
  'activity-logs': 'Immutable administrative audit trail of workspace changes and exports.',
  settings: 'Configure company defaults, currency, tax rules, and JSON catalog backups.',
};

const ADMIN_MODULE_SET = new Set<AdminModuleKey>(SIDEBAR_ITEMS.map((item) => item.key));

const ADMIN_ROUTE_ALIASES: Record<string, AdminModuleKey> = {
  '': 'dashboard',
  overview: 'dashboard',
  crm: 'leads',
  'product-sourcing': 'sourcing',
  translations: 'translation',
  'website-cms': 'cms',
  resources: 'blog',
  users: 'admin-users',
  logs: 'activity-logs',
  audit: 'activity-logs',
};

export function resolveAdminModuleFromPath(normalizedPath: string): {
  moduleKey: AdminModuleKey;
  isValid: boolean;
} {
  if (normalizedPath === '/admin') {
    return { moduleKey: 'dashboard', isValid: true };
  }
  const suffix = normalizedPath.startsWith('/admin/')
    ? normalizedPath.slice('/admin/'.length)
    : '';
  const segment = (suffix.split('/')[0] || '').toLowerCase();
  if (ADMIN_MODULE_SET.has(segment as AdminModuleKey)) {
    return { moduleKey: segment as AdminModuleKey, isValid: true };
  }
  if (segment in ADMIN_ROUTE_ALIASES) {
    return { moduleKey: ADMIN_ROUTE_ALIASES[segment], isValid: true };
  }
  return { moduleKey: 'dashboard', isValid: false };
}

interface AdminShellProps {
  activeModule: AdminModuleKey;
  unknownSubRoute?: string;
  onSelectModule: (moduleKey: AdminModuleKey) => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  moduleKey: AdminModuleKey;
  category: string;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  activeModule,
  unknownSubRoute,
  onSelectModule,
}) => {
  const {
    user,
    authReady,
    adminProfile,
    isAuthorizedStaff,
    staffRole,
    canAccessModule,
    cmsConfig,
    cmsDraft,
    packages,
    services,
    manufacturingLines,
    translationRates,
    settings,
    currentPath,
    navigate,
  } = usePlatform();

  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('sns_admin_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleTheme = () => {
    const next = adminTheme === 'light' ? 'dark' : 'light';
    setAdminTheme(next);
    try {
      localStorage.setItem('sns_admin_theme', next);
    } catch {
      // ignore
    }
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sourcing, setSourcing] = useState<SourcingRequest[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [translationRequests, setTranslationRequests] = useState<TranslationRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [staffList, setStaffList] = useState<AdminUser[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [cmsRevisions, setCmsRevisions] = useState<CmsRevision[]>([]);

  useEffect(() => {
    if (authReady && !isAuthorizedStaff) {
      try {
        if (currentPath === '/admin' || (currentPath.startsWith('/admin/') && !currentPath.startsWith('/admin/login'))) {
          sessionStorage.setItem('sns_admin_redirect', currentPath);
        }
      } catch {
        // ignore
      }
      navigate('/admin/login');
    }
  }, [authReady, isAuthorizedStaff, currentPath, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setAlertsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!authReady || !isAuthorizedStaff) return;
    let active = true;

    const loadCollection = async <T,>(
      col: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      max = 100,
    ) => {
      try {
        const res = await apiFetch<{ items: T[] }>(
          `/api/admin/collections/${encodeURIComponent(col)}?limit=${max}`,
        );
        if (active) setter(res.items || []);
      } catch (err) {
        console.warn(`Listener ${col}:`, err instanceof Error ? err.message : err);
      }
    };

    const specs: { col: string; load: () => Promise<void> }[] = [
      { col: 'customers', load: () => loadCollection<Customer>('customers', setCustomers) },
      { col: 'leads', load: () => loadCollection<Lead>('leads', setLeads) },
      { col: 'appointments', load: () => loadCollection<Appointment>('appointments', setAppointments) },
      { col: 'projects', load: () => loadCollection<Project>('projects', setProjects) },
      { col: 'sourcing_requests', load: () => loadCollection<SourcingRequest>('sourcing_requests', setSourcing) },
      { col: 'suppliers', load: () => loadCollection<Supplier>('suppliers', setSuppliers) },
      { col: 'translation_requests', load: () => loadCollection<TranslationRequest>('translation_requests', setTranslationRequests) },
      { col: 'payments', load: () => loadCollection<PaymentRecord>('payments', setPayments) },
      { col: 'invoices', load: () => loadCollection<InvoiceRecord>('invoices', setInvoices) },
      { col: 'contracts', load: () => loadCollection<ContractRecord>('contracts', setContracts) },
      ...(canAccessModule('blog') || canAccessModule('cms')
        ? [{ col: 'blog_posts', load: () => loadCollection<BlogPost>('blog_posts', setBlogPosts) }]
        : []),
      { col: 'notifications', load: () => loadCollection<NotificationLog>('notifications', setNotifications) },
      { col: 'admins', load: () => loadCollection<AdminUser>('admins', setStaffList) },
      { col: 'activity_logs', load: () => loadCollection<ActivityLog>('activity_logs', setActivityLogs, 120) },
      ...(canAccessModule('cms')
        ? [{ col: 'cms_revisions', load: () => loadCollection<CmsRevision>('cms_revisions', setCmsRevisions, 30) }]
        : []),
    ];

    const loadAll = () => {
      specs.forEach((s) => {
        void s.load();
      });
    };

    loadAll();
    const unsubs = specs.map((s) => subscribeStoreTopic([s.col], () => void s.load()));
    const interval = setInterval(loadAll, 15000);

    return () => {
      active = false;
      clearInterval(interval);
      unsubs.forEach((u) => u());
    };
  }, [authReady, isAuthorizedStaff, canAccessModule]);

  const visibleSidebar = useMemo(
    () => SIDEBAR_ITEMS.filter((item) => canAccessModule(item.key)),
    [canAccessModule],
  );

  const badgeCounts = useMemo<Partial<Record<AdminModuleKey, number>>>(() => ({
    leads: leads.filter((l) => l.status === 'New').length,
    appointments: appointments.filter((a) => a.status === 'Pending').length,
    sourcing: sourcing.filter((s) => s.status === 'New' || s.status === 'Reviewing').length,
    invoices: invoices.filter((i) => i.status === 'Unpaid' || i.status === 'Partially Paid').length,
    payments: payments.filter((p) => p.status === 'Pending').length,
    contracts: contracts.filter((c) => c.status === 'Sent').length,
    translation: translationRequests.filter((t) => t.status === 'New').length,
  }), [leads, appointments, sourcing, invoices, payments, contracts, translationRequests]);

  const operationalAlerts = useMemo(() => {
    const items: { label: string; count: number; detail: string; moduleKey: AdminModuleKey }[] = [
      {
        label: 'New Leads',
        count: badgeCounts.leads || 0,
        detail: 'Inquiries waiting for initial contact',
        moduleKey: 'leads',
      },
      {
        label: 'Pending Consultations',
        count: badgeCounts.appointments || 0,
        detail: 'Bookings needing consultant confirmation',
        moduleKey: 'appointments',
      },
      {
        label: 'Sourcing Briefs',
        count: badgeCounts.sourcing || 0,
        detail: 'China sourcing requests to review & quote',
        moduleKey: 'sourcing',
      },
      {
        label: 'Pending Payments',
        count: badgeCounts.payments || 0,
        detail: 'ACH / partial payments requiring reconciliation',
        moduleKey: 'payments',
      },
      {
        label: 'Unpaid Invoices',
        count: badgeCounts.invoices || 0,
        detail: 'Client invoices with remaining balance',
        moduleKey: 'invoices',
      },
      {
        label: 'Translation Bookings',
        count: badgeCounts.translation || 0,
        detail: 'Interpreter bookings awaiting assignment',
        moduleKey: 'translation',
      },
    ];
    return items.filter((item) => item.count > 0 && canAccessModule(item.moduleKey));
  }, [badgeCounts, canAccessModule]);

  const totalAlertsCount = operationalAlerts.reduce((acc, a) => acc + a.count, 0);

  const commandHits = useMemo<SearchHit[]>(() => {
    const q = commandQuery.trim().toLowerCase();
    const hits: SearchHit[] = [];

    visibleSidebar.forEach((item) => {
      if (!q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)) {
        hits.push({
          id: `mod_${item.key}`,
          title: item.label,
          subtitle: `Module · ${item.group}`,
          moduleKey: item.key,
          category: 'Navigation',
        });
      }
    });

    if (q.length >= 2) {
      if (canAccessModule('customers')) {
        customers
          .filter((c) => c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.companyName || '').toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((c) =>
            hits.push({
              id: `cust_${c.id}`,
              title: c.fullName,
              subtitle: `${c.email} · ${c.country}`,
              moduleKey: 'customers',
              category: 'Customer',
            }),
          );
      }
      if (canAccessModule('leads')) {
        leads
          .filter((l) => l.fullName.toLowerCase().includes(q) || l.email.toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((l) =>
            hits.push({
              id: `lead_${l.id}`,
              title: l.fullName,
              subtitle: `${l.source} · ${l.status}`,
              moduleKey: 'leads',
              category: 'Lead',
            }),
          );
      }
      if (canAccessModule('projects')) {
        projects
          .filter((p) => p.title.toLowerCase().includes(q) || p.customerName.toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((p) =>
            hits.push({
              id: `prj_${p.id}`,
              title: p.title,
              subtitle: `${p.customerName} · ${p.status} (${p.progressPercent}%)`,
              moduleKey: 'projects',
              category: 'Project',
            }),
          );
      }
      if (canAccessModule('sourcing')) {
        sourcing
          .filter((s) => s.productName.toLowerCase().includes(q) || s.requestCode.toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((s) =>
            hits.push({
              id: `src_${s.id}`,
              title: `${s.requestCode} — ${s.productName}`,
              subtitle: `${s.customerName} · ${s.status}`,
              moduleKey: 'sourcing',
              category: 'Sourcing',
            }),
          );
      }
      if (canAccessModule('invoices')) {
        invoices
          .filter((inv) => inv.invoiceNumber.toLowerCase().includes(q) || inv.customerName.toLowerCase().includes(q))
          .slice(0, 4)
          .forEach((inv) =>
            hits.push({
              id: `inv_${inv.id}`,
              title: `${inv.invoiceNumber} — ${inv.customerName}`,
              subtitle: `$${(inv.totalAmount || 0).toLocaleString()} · ${inv.status}`,
              moduleKey: 'invoices',
              category: 'Invoice',
            }),
          );
      }
    }

    return hits.slice(0, 14);
  }, [commandQuery, visibleSidebar, canAccessModule, customers, leads, projects, sourcing, invoices]);

  if (!authReady || !isAuthorizedStaff) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm font-semibold text-slate-600">Verifying admin credentials...</p>
      </div>
    );
  }

  const currentItem = SIDEBAR_ITEMS.find((i) => i.key === activeModule) || SIDEBAR_ITEMS[0];
  const displayName = adminProfile?.name || user?.displayName || user?.email || 'Admin';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'SA';

  const moduleContextStats = useMemo(() => {
    const map: Record<AdminModuleKey, { metric: string; label: string; badgeGradient: string }> = {
      dashboard: {
        metric: `${customers.length}`,
        label: 'Clients',
        badgeGradient: 'from-[#0A224E] to-[#1D4ED8]',
      },
      analytics: {
        metric: `${payments.length}`,
        label: 'Transactions',
        badgeGradient: 'from-[#0A224E] to-[#1D4ED8]',
      },
      customers: {
        metric: `${customers.length}`,
        label: 'Client Accounts',
        badgeGradient: 'from-[#0A224E] to-[#2563EB]',
      },
      leads: {
        metric: `${leads.filter((l) => l.status === 'New').length} New`,
        label: `${leads.length} Total Leads`,
        badgeGradient: 'from-[#1D4ED8] to-[#0284C7]',
      },
      appointments: {
        metric: `${appointments.filter((a) => a.status === 'Pending').length} Pending`,
        label: `${appointments.length} Total Sessions`,
        badgeGradient: 'from-[#0284C7] to-[#2563EB]',
      },
      projects: {
        metric: `${projects.filter((p) => p.status !== 'Completed').length} Active`,
        label: `${projects.length} Total Projects`,
        badgeGradient: 'from-[#1E40AF] to-[#4F46E5]',
      },
      sourcing: {
        metric: `${sourcing.filter((s) => s.status === 'New' || s.status === 'Reviewing').length} Open`,
        label: `${sourcing.length} Sourcing Briefs`,
        badgeGradient: 'from-[#EA580C] to-[#F59E0B]',
      },
      suppliers: {
        metric: `${suppliers.filter((s) => s.status === 'Verified').length} Verified`,
        label: `${suppliers.length} Directory Factories`,
        badgeGradient: 'from-[#D97706] to-[#EA580C]',
      },
      translation: {
        metric: `${translationRequests.filter((t) => t.status === 'New').length} New`,
        label: `${translationRates.length} Active Rates`,
        badgeGradient: 'from-[#EA580C] to-[#C2410C]',
      },
      packages: {
        metric: `${packages.filter((p) => p.active).length} Active`,
        label: `${packages.length} Consulting Tiers`,
        badgeGradient: 'from-[#B45309] to-[#F59E0B]',
      },
      services: {
        metric: `${services.filter((s) => s.active).length} Live`,
        label: `${manufacturingLines.length} Turnkey Lines`,
        badgeGradient: 'from-[#C2410C] to-[#EA580C]',
      },
      payments: {
        metric: `${payments.filter((p) => p.status === 'Pending').length} Pending`,
        label: `${payments.length} Payment Records`,
        badgeGradient: 'from-[#059669] to-[#10B981]',
      },
      invoices: {
        metric: `${invoices.filter((i) => i.status === 'Unpaid' || i.status === 'Partially Paid').length} Open`,
        label: `${invoices.length} Invoices Issued`,
        badgeGradient: 'from-[#047857] to-[#059669]',
      },
      contracts: {
        metric: `${contracts.filter((c) => c.status === 'Signed').length} Signed`,
        label: `${contracts.length} Agreements`,
        badgeGradient: 'from-[#0F766E] to-[#14B8A6]',
      },
      cms: {
        metric: cmsDraft ? 'Draft Ready' : 'Live Synced',
        label: 'Storefront Publisher',
        badgeGradient: 'from-[#4338CA] to-[#6366F1]',
      },
      blog: {
        metric: `${blogPosts.filter((b) => b.status === 'Published').length} Published`,
        label: `${blogPosts.length} Total Articles`,
        badgeGradient: 'from-[#4F46E5] to-[#2563EB]',
      },
      notifications: {
        metric: `${notifications.length}`,
        label: 'Outreach Alerts',
        badgeGradient: 'from-[#0284C7] to-[#4F46E5]',
      },
      staff: {
        metric: `${staffList.filter((s) => s.active).length} Active`,
        label: 'Team Capacity',
        badgeGradient: 'from-[#334155] to-[#0A224E]',
      },
      'admin-users': {
        metric: `${staffList.length}`,
        label: 'RBAC Accounts',
        badgeGradient: 'from-[#0A224E] to-[#334155]',
      },
      'activity-logs': {
        metric: `${activityLogs.length}`,
        label: 'Audit Entries',
        badgeGradient: 'from-[#1E293B] to-[#475569]',
      },
      settings: {
        metric: settings.currency || 'USD',
        label: 'System Config',
        badgeGradient: 'from-[#0A224E] to-[#1E3A8A]',
      },
    };
    return map[activeModule];
  }, [
    activeModule,
    customers.length,
    payments,
    leads,
    appointments,
    projects,
    sourcing,
    suppliers,
    translationRequests,
    translationRates.length,
    packages,
    services,
    manufacturingLines.length,
    invoices,
    contracts,
    cmsDraft,
    blogPosts,
    notifications.length,
    staffList,
    activityLogs.length,
    settings.currency,
  ]);

  const isOperationsSection =
    activeModule === 'customers' ||
    activeModule === 'leads' ||
    activeModule === 'appointments' ||
    activeModule === 'projects' ||
    activeModule === 'sourcing' ||
    activeModule === 'suppliers' ||
    activeModule === 'translation';

  const renderSidebarGroup = (group: SidebarSectionGroup, compact: boolean, closeMobile?: boolean) => {
    const items = visibleSidebar.filter((i) => i.group === group);
    if (items.length === 0) return null;

    return (
      <div key={group} className="space-y-0.5">
        {!compact && (
          <p className="px-3 pt-3.5 pb-1 text-[10px] font-bold tracking-wider uppercase text-blue-300/60">
            {group}
          </p>
        )}
        {items.map((item) => {
          const isActive = !unknownSubRoute && activeModule === item.key;
          const count = badgeCounts[item.key] || 0;
          return (
            <button
              key={item.key}
              type="button"
              title={compact ? item.label : undefined}
              onClick={() => {
                onSelectModule(item.key);
                if (closeMobile) setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#EA580C] to-[#F97316] text-white shadow-md shadow-orange-950/35 ring-1 ring-white/25'
                  : 'text-slate-300 hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                {!compact && <span className="truncate">{item.label}</span>}
              </span>
              {!compact && count > 0 && (
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    isActive ? 'text-white' : 'text-[#FBBF24]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className={`admin-workspace ${adminTheme === 'dark' ? 'admin-dark' : ''} min-h-screen flex`}>
      <div className="min-h-screen w-full flex text-slate-900 admin-dark:text-slate-100 transition-colors">
        {/* Desktop Sidebar */}
        <aside
          className={`no-print hidden lg:flex relative overflow-hidden ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          } bg-gradient-to-b from-[#03091B] via-[#061437] to-[#0B2358] text-white flex-col shrink-0 border-r border-slate-800/80 shadow-[6px_0_30px_-14px_rgba(3,9,27,0.65)] transition-all duration-200`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-44 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 20% 0%, rgba(234, 88, 12, 0.22), transparent 65%), radial-gradient(circle at 85% 20%, rgba(37, 99, 235, 0.22), transparent 60%)',
            }}
          />
          <div className="relative z-10 h-14 px-4 border-b border-white/10 bg-white/[0.04] backdrop-blur-md flex items-center justify-between gap-2">
            {!sidebarCollapsed ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-block bg-gradient-to-r from-[#E31E24] to-[#EA580C] text-white font-extrabold italic text-xs px-2.5 py-0.5 rounded-md shadow-sm whitespace-nowrap">
                  {cmsConfig.logoText}
                </span>
                <div className="min-w-0 leading-tight">
                  <span className="block text-[11px] font-extrabold text-white tracking-tight truncate">Command Desk</span>
                  <span className="block text-[9px] font-semibold tracking-[0.12em] uppercase text-blue-300/80 truncate">Executive Suite</span>
                </div>
              </div>
            ) : (
              <span className="inline-block bg-gradient-to-r from-[#E31E24] to-[#EA580C] text-white font-extrabold italic text-[11px] px-1.5 py-0.5 rounded mx-auto shadow-sm">
                S
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1 rounded-md text-blue-200 hover:text-white hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <nav className="relative z-10 flex-1 overflow-y-auto admin-scrollbar py-2.5 px-2.5 space-y-1">
            {SIDEBAR_GROUPS.map((group) => renderSidebarGroup(group, sidebarCollapsed))}
          </nav>

          <div className="relative z-10 p-3 border-t border-white/10 text-xs space-y-2.5 bg-black/25 backdrop-blur-md">
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.07] border border-white/12">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#EA580C] to-[#F59E0B] text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-sm ring-1 ring-white/25">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{displayName}</p>
                  <p className="text-[11px] text-[#FBBF24] font-semibold truncate">{staffRole}</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => logOut()}
              title="Sign Out"
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 text-white font-semibold cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-68 bg-gradient-to-b from-[#040B20] via-[#07163B] to-[#0B2256] text-white flex flex-col h-full shadow-2xl">
              <div className="h-14 px-4 border-b border-white/10 bg-white/[0.03] flex items-center justify-between">
                <span className="font-extrabold italic text-sm">{cmsConfig.logoText} Admin</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto admin-scrollbar p-2.5 space-y-1">
                {SIDEBAR_GROUPS.map((group) => renderSidebarGroup(group, false, true))}
              </nav>
              <div className="p-3 border-t border-white/10 bg-black/20">
                <button
                  type="button"
                  onClick={() => logOut()}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/10 border border-white/10 text-xs font-semibold text-white"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>
            <div className="flex-1 bg-black/55 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="no-print bg-white/75 admin-dark:bg-[#071128]/80 backdrop-blur-2xl border-b border-slate-200/80 admin-dark:border-slate-800/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_16px_-6px_rgba(10,34,78,0.1)] px-4 lg:px-6 h-14 flex items-center justify-between gap-4 sticky top-0 z-30 transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-lg text-slate-700 admin-dark:text-slate-200 hover:bg-slate-100 admin-dark:hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-xs text-slate-500 admin-dark:text-slate-400 flex items-center gap-2 truncate">
                <button
                  type="button"
                  onClick={() => onSelectModule('dashboard')}
                  className="font-semibold text-slate-600 admin-dark:text-slate-300 hover:text-[#0A224E] admin-dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Stock&apos;n Sell Admin
                </button>
                <span aria-hidden="true" className="text-slate-300 admin-dark:text-slate-600">/</span>
                <span className="hidden sm:inline text-slate-500 admin-dark:text-slate-400 whitespace-nowrap">
                  {unknownSubRoute ? 'System' : currentItem.group}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-300 admin-dark:text-slate-600">/</span>
                <span className="font-extrabold text-[#0A224E] admin-dark:text-white truncate">
                  {unknownSubRoute ? 'Route Not Found' : currentItem.label}
                </span>
                <span aria-hidden="true" className="hidden xl:inline text-slate-300 admin-dark:text-slate-600">·</span>
                <span className="hidden xl:inline text-[11px] font-semibold text-[#EA580C] whitespace-nowrap">
                  {staffRole}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCommandQuery('');
                  setCommandOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200/90 admin-dark:border-slate-700/80 bg-slate-50/85 admin-dark:bg-slate-800/75 hover:bg-white admin-dark:hover:bg-slate-800 text-xs text-slate-600 admin-dark:text-slate-300 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span>Quick Jump &amp; Search</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-tabular text-slate-400 pl-1.5 border-l border-slate-200 admin-dark:border-slate-700">
                  <Command className="w-2.5 h-2.5" />K
                </span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={adminTheme === 'light' ? 'Switch to Midnight Slate theme' : 'Switch to Executive Light theme'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/90 admin-dark:border-slate-700/80 bg-white/80 admin-dark:bg-slate-800/80 hover:bg-white admin-dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 admin-dark:text-amber-300 cursor-pointer transition-colors shadow-xs"
              >
                {adminTheme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span className="hidden xl:inline text-[11px]">{adminTheme === 'light' ? 'Slate' : 'Light'}</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen((prev) => !prev)}
                  className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/90 admin-dark:border-slate-700/80 bg-white/80 admin-dark:bg-slate-800/80 hover:bg-white admin-dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 admin-dark:text-slate-200 cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                >
                  <Bell className="w-3.5 h-3.5 text-[#0A224E] admin-dark:text-blue-300" />
                  <span className="hidden md:inline">Alerts</span>
                  {totalAlertsCount > 0 && (
                    <span className="font-mono-tabular text-[11px] font-extrabold text-[#EA580C]">
                      {totalAlertsCount}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white/95 admin-dark:bg-[#0D1832]/95 backdrop-blur-xl rounded-xl border border-slate-200/90 admin-dark:border-slate-700/80 shadow-2xl p-3 z-50 space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 admin-dark:border-slate-800">
                      <span className="text-xs font-extrabold text-[#0A224E] admin-dark:text-white">Pending Desk Alerts</span>
                      <button
                        type="button"
                        onClick={() => setAlertsOpen(false)}
                        className="text-slate-400 hover:text-slate-700 admin-dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {operationalAlerts.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">All queues are caught up.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {operationalAlerts.map((alert) => (
                          <button
                            key={alert.label}
                            type="button"
                            onClick={() => {
                              onSelectModule(alert.moduleKey);
                              setAlertsOpen(false);
                            }}
                            className="w-full text-left p-2.5 rounded-lg hover:bg-slate-50 admin-dark:hover:bg-slate-800 border border-slate-100 admin-dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0A224E] admin-dark:text-slate-100">{alert.label}</p>
                              <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 truncate">{alert.detail}</p>
                            </div>
                            <span className="font-mono-tabular text-xs font-extrabold text-[#EA580C] shrink-0">
                              {alert.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-6 overflow-y-auto admin-scrollbar">
            {unknownSubRoute ? (
              <div className="max-w-lg mx-auto mt-10 bg-white admin-dark:bg-slate-900 rounded-2xl border border-slate-200 admin-dark:border-slate-800 p-6 text-center space-y-3 shadow-sm">
                <h2 className="text-lg font-extrabold text-[#0A224E] admin-dark:text-white">Admin Sub-Route Not Found</h2>
                <p className="text-xs text-slate-600 admin-dark:text-slate-400">
                  The route <span className="font-mono-tabular font-semibold text-slate-800 admin-dark:text-slate-200">{unknownSubRoute}</span> does not match an active admin module.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectModule(visibleSidebar[0]?.key || 'dashboard')}
                  className="px-4 py-2 rounded-lg bg-[#0A224E] hover:bg-[#123675] text-white text-xs font-bold cursor-pointer"
                >
                  Go to {visibleSidebar[0]?.label || 'Dashboard'}
                </button>
              </div>
            ) : !canAccessModule(activeModule) ? (
              <div className="max-w-lg mx-auto mt-10 bg-white admin-dark:bg-slate-900 rounded-2xl border border-amber-200 admin-dark:border-amber-900/60 p-6 text-center space-y-3 shadow-sm">
                <h2 className="text-lg font-extrabold text-[#0A224E] admin-dark:text-white">Module Access Restricted</h2>
                <p className="text-xs text-slate-600 admin-dark:text-slate-400">
                  Your assigned role (<span className="font-bold text-slate-800 admin-dark:text-slate-200">{staffRole}</span>) does not have permission to open <span className="font-bold">{currentItem.label}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectModule(visibleSidebar[0]?.key || 'dashboard')}
                  className="px-4 py-2 rounded-lg bg-[#0A224E] hover:bg-[#123675] text-white text-xs font-bold cursor-pointer"
                >
                  Return to {visibleSidebar[0]?.label || 'Dashboard'}
                </button>
              </div>
            ) : activeModule === 'dashboard' ? (
              <AdminOverview
                customers={customers}
                leads={leads}
                projects={projects}
                payments={payments}
                appointments={appointments}
                sourcing={sourcing}
                invoices={invoices}
                contracts={contracts}
                activityLogs={activityLogs}
                staffList={staffList}
                packages={packages}
                settings={settings}
                calendlyUrl={cmsConfig.calendlyUrl}
                staffName={displayName}
                staffRole={staffRole || 'Admin'}
                onNavigateModule={onSelectModule}
                onCatalogSeeded={() => {}}
              />
            ) : (
              <div className="space-y-4">
                {/* Unified Frosted Module Context Header with Group Gradient Accent & Live Snapshot */}
                <div className="no-print relative overflow-hidden bg-white/82 admin-dark:bg-[#0B1632]/82 backdrop-blur-2xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_-16px_rgba(10,34,78,0.15)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div
                    aria-hidden="true"
                    className="absolute right-0 top-0 bottom-0 w-72 pointer-events-none opacity-45 admin-dark:opacity-25"
                    style={{
                      background:
                        'radial-gradient(circle at 90% 25%, rgba(29, 78, 216, 0.14), transparent 65%), radial-gradient(circle at 75% 85%, rgba(234, 88, 12, 0.12), transparent 60%)',
                    }}
                  />
                  <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl bg-gradient-to-br ${moduleContextStats.badgeGradient} text-white flex items-center justify-center shrink-0 shadow-md ring-1 ring-white/25`}
                    >
                      {currentItem.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-slate-500 admin-dark:text-blue-300/85">
                        {currentItem.group}
                      </p>
                      <h1 className="text-lg sm:text-xl font-extrabold text-[#0A224E] admin-dark:text-white truncate">
                        {currentItem.label}
                      </h1>
                      <p className="text-xs text-slate-600 admin-dark:text-slate-400 truncate">
                        {MODULE_SUBTITLES[activeModule]}
                      </p>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center gap-4 shrink-0 text-xs">
                    <div className="hidden md:block text-right pr-3 border-r border-slate-200/80 admin-dark:border-slate-700/70">
                      <p className="font-mono-tabular text-sm font-extrabold text-[#0A224E] admin-dark:text-white">
                        {moduleContextStats.metric}
                      </p>
                      <p className="text-[11px] text-slate-500 admin-dark:text-slate-400">
                        {moduleContextStats.label}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectModule('dashboard')}
                      className="px-3.5 py-2 rounded-xl border border-slate-200/90 admin-dark:border-slate-700 bg-white/80 admin-dark:bg-slate-800/80 hover:bg-white admin-dark:hover:bg-slate-800 font-bold text-[#0A224E] admin-dark:text-slate-100 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                    >
                      Dashboard Overview
                    </button>
                  </div>
                </div>

                <div className="admin-module-canvas">
                  {isOperationsSection ? (
                    <AdminOperationsModules
                      key={activeModule}
                      section={activeModule}
                      actorRole={staffRole || 'Admin'}
                      customers={customers}
                      leads={leads}
                      appointments={appointments}
                      projects={projects}
                      sourcing={sourcing}
                      suppliers={suppliers}
                      translationRates={translationRates}
                      translationRequests={translationRequests}
                      payments={payments}
                      invoices={invoices}
                      staffList={staffList}
                      calendlyUrl={cmsConfig.calendlyUrl}
                    />
                  ) : (
                    <AdminFinanceCmsModules
                      key={activeModule}
                      section={activeModule as Exclude<AdminModuleKey, 'dashboard' | 'customers' | 'leads' | 'appointments' | 'projects' | 'sourcing' | 'suppliers' | 'translation'>}
                      actorRole={staffRole || 'Admin'}
                      cmsConfig={cmsConfig}
                      cmsDraft={cmsDraft}
                      cmsRevisions={cmsRevisions}
                      packages={packages}
                      services={services}
                      manufacturingLines={manufacturingLines}
                      payments={payments}
                      invoices={invoices}
                      contracts={contracts}
                      blogPosts={blogPosts}
                      notifications={notifications}
                      staffList={staffList}
                      customers={customers}
                      leads={leads}
                      projects={projects}
                      appointments={appointments}
                      sourcing={sourcing}
                      settings={settings}
                      activityLogs={activityLogs}
                    />
                  )}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Global Command Palette Modal */}
        {commandOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
            onClick={() => setCommandOpen(false)}
          >
            <div
              className="w-full max-w-xl bg-white/95 admin-dark:bg-[#0D1832]/95 backdrop-blur-2xl rounded-2xl border border-slate-200/90 admin-dark:border-slate-700/80 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 admin-dark:border-slate-800">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={commandQuery}
                  onChange={(e) => setCommandQuery(e.target.value)}
                  placeholder="Jump to a module or search customers, leads, projects, sourcing, invoices..."
                  className="flex-1 text-sm bg-transparent text-slate-900 admin-dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCommandOpen(false)}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-700 admin-dark:hover:text-white cursor-pointer"
                >
                  Esc
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 admin-dark:divide-slate-800">
                {commandHits.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No matching modules or records found.</p>
                ) : (
                  commandHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        onSelectModule(hit.moduleKey);
                        setCommandOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 admin-dark:hover:bg-slate-800 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0A224E] admin-dark:text-slate-100 truncate">{hit.title}</p>
                        <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 truncate">{hit.subtitle}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0">{hit.category}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
