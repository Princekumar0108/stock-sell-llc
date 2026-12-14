import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  History,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { ROLE_PERMISSIONS } from '../../data/defaults.ts';
import {
  deleteAdminRecord,
  exportToCsv,
  formatTimestamp,
  generateCode,
  logAdminActivity,
  makeId,
  saveAdminRecord,
  saveCmsDraftOrPublish,
  saveStaffMember,
  sendAdminNotification,
  timestampToMillis,
  upsertCatalogDoc,
} from '../../lib/firestoreService.ts';
import type {
  ActivityLog,
  AdminRole,
  AdminUser,
  Appointment,
  BlogPost,
  CmsConfig,
  CmsRevision,
  ConsultingPackage,
  ContractRecord,
  Customer,
  InvoiceRecord,
  Lead,
  ManufacturingLine,
  NotificationLog,
  PaymentRecord,
  Project,
  ServiceItem,
  SourcingRequest,
  SystemSettings,
} from '../../types/platform.ts';
import {
  DonutBreakdownCard,
  HorizontalBreakdownCard,
  SimpleBarChart,
  SimpleLineChart,
  type ChartDatum,
} from './AdminCharts.tsx';

const FINANCE_AVATAR_TONES = [
  'bg-blue-600 text-white',
  'bg-[#EA580C] text-white',
  'bg-emerald-600 text-white',
  'bg-indigo-600 text-white',
  'bg-amber-600 text-white',
  'bg-[#0A224E] text-white',
];

const PersonAvatar: React.FC<{ name: string }> = ({ name }) => {
  const parts = (name || 'U').trim().split(/\s+/);
  const initials = parts.length > 1
    ? `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase()
    : (name || 'U').slice(0, 2).toUpperCase();
  const hash = (name || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tone = FINANCE_AVATAR_TONES[hash % FINANCE_AVATAR_TONES.length];
  return (
    <span className={`w-8 h-8 rounded-lg ${tone} inline-flex items-center justify-center text-[11px] font-extrabold shrink-0`}>
      {initials}
    </span>
  );
};

interface FinanceCmsProps {
  section:
    | 'packages'
    | 'services'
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
  actorRole: string;
  cmsConfig: CmsConfig;
  cmsDraft: CmsConfig | null;
  cmsRevisions: CmsRevision[];
  packages: ConsultingPackage[];
  services: ServiceItem[];
  manufacturingLines: ManufacturingLine[];
  payments: PaymentRecord[];
  invoices: InvoiceRecord[];
  contracts: ContractRecord[];
  blogPosts: BlogPost[];
  notifications: NotificationLog[];
  staffList: AdminUser[];
  customers: Customer[];
  leads: Lead[];
  projects: Project[];
  appointments: Appointment[];
  sourcing: SourcingRequest[];
  settings: SystemSettings;
  activityLogs: ActivityLog[];
}

const ADMIN_ROLES: AdminRole[] = [
  'Super Admin',
  'Administrator',
  'Manager',
  'Sales Executive',
  'Consultant',
  'Finance Manager',
  'Content Manager',
];

export const AdminFinanceCmsModules: React.FC<FinanceCmsProps> = ({
  section,
  actorRole,
  cmsConfig,
  cmsDraft,
  cmsRevisions,
  packages,
  services,
  manufacturingLines,
  payments,
  invoices,
  contracts,
  blogPosts,
  notifications,
  staffList,
  customers,
  leads,
  projects,
  appointments,
  sourcing,
  settings,
  activityLogs,
}) => {
  const [feedback, setFeedback] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');

  const [printingInvoice, setPrintingInvoice] = useState<InvoiceRecord | null>(null);
  const [printingPayment, setPrintingPayment] = useState<PaymentRecord | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceRecord | null>(null);
  const [balancePayModal, setBalancePayModal] = useState<PaymentRecord | null>(null);
  const [balanceAddAmount, setBalanceAddAmount] = useState<number>(0);

  const [editingContract, setEditingContract] = useState<ContractRecord | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // CMS Editor state
  const [cmsForm, setCmsForm] = useState<CmsConfig>(() => cmsDraft || cmsConfig);
  const [mfgEdits, setMfgEdits] = useState<Record<string, ManufacturingLine>>({});

  // Package editor state
  const [pkgEdits, setPkgEdits] = useState<Record<string, ConsultingPackage>>({});
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgSubtitle, setNewPkgSubtitle] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState(999);
  const [newPkgFeatures, setNewPkgFeatures] = useState('4 consultation hours\nChina sourcing guidance');
  const [showNewPkg, setShowNewPkg] = useState(false);
  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);

  // Service editor state
  const [svcEdits, setSvcEdits] = useState<Record<string, ServiceItem>>({});
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');
  const [newSvcIcon, setNewSvcIcon] = useState('handshake');
  const [newSvcPrice, setNewSvcPrice] = useState(0);
  const [newSvcImg, setNewSvcImg] = useState('');
  const [showNewSvc, setShowNewSvc] = useState(false);

  // Invoice creator
  const [invCustomer, setInvCustomer] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invPkg, setInvPkg] = useState('GOLD — Development & Sourcing');
  const [invSubtotal, setInvSubtotal] = useState(1500);
  const [invDueDate, setInvDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [showNewInv, setShowNewInv] = useState(false);

  // Contract creator
  const [ctrTitle, setCtrTitle] = useState('');
  const [ctrType, setCtrType] = useState<ContractRecord['type']>('Consulting Agreement');
  const [ctrCustomer, setCtrCustomer] = useState('');
  const [ctrEmail, setCtrEmail] = useState('');
  const [ctrTerms, setCtrTerms] = useState('');
  const [showNewCtr, setShowNewCtr] = useState(false);

  // Blog editor
  const [blogTitle, setBlogTitle] = useState('');
  const [blogCategory, setBlogCategory] = useState('China Sourcing');
  const [blogExcerpt, setBlogExcerpt] = useState('');
  const [blogContent, setBlogContent] = useState('');
  const [blogImg, setBlogImg] = useState('');
  const [blogSeoTitle, setBlogSeoTitle] = useState('');
  const [blogSeoDesc, setBlogSeoDesc] = useState('');
  const [blogStatus, setBlogStatus] = useState<BlogPost['status']>('Published');
  const [blogPubDate, setBlogPubDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [showNewBlog, setShowNewBlog] = useState(false);
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);

  // Notification sender
  const [ntfChannel, setNtfChannel] = useState<'Email' | 'WhatsApp'>('Email');
  const [ntfTemplate, setNtfTemplate] = useState('Payment Reminder');
  const [ntfRecipientName, setNtfRecipientName] = useState('');
  const [ntfRecipientAddr, setNtfRecipientAddr] = useState('');
  const [ntfSubject, setNtfSubject] = useState("Stock'n Sell LLC — Payment & Project Update");
  const [ntfMsg, setNtfMsg] = useState('');

  // Staff / Admin User form
  const [admUid, setAdmUid] = useState('');
  const [admName, setAdmName] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admRole, setAdmRole] = useState<AdminRole>('Consultant');
  const [admDept, setAdmDept] = useState('Consulting & Sourcing');
  const [deptFilter, setDeptFilter] = useState('');
  const [showNewAdmin, setShowNewAdmin] = useState(false);
  const [editingStaff, setEditingStaff] = useState<AdminUser | null>(null);

  // Analytics date filter
  const [analyticsRange, setAnalyticsRange] = useState<'today' | '7d' | '30d' | 'month' | 'all' | 'custom'>('all');
  const [analyticsStart, setAnalyticsStart] = useState('');
  const [analyticsEnd, setAnalyticsEnd] = useState('');

  // Settings form
  const [setForm, setSetForm] = useState<SystemSettings>(settings);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  // Analytics memo computations (top-level hook compliance)
  const analyticsInRange = useMemo(() => {
    if (analyticsRange === 'all') return () => true;
    const now = new Date();
    let startMs = 0;
    let endMs = Date.now() + 86400000;
    if (analyticsRange === 'today') {
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    } else if (analyticsRange === '7d') {
      startMs = Date.now() - 7 * 86400000;
    } else if (analyticsRange === '30d') {
      startMs = Date.now() - 30 * 86400000;
    } else if (analyticsRange === 'month') {
      startMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    } else if (analyticsRange === 'custom') {
      startMs = analyticsStart ? Date.parse(analyticsStart) : 0;
      endMs = analyticsEnd ? Date.parse(analyticsEnd) + 86400000 : Date.now() + 86400000;
    }
    return (ts: unknown) => {
      const ms = timestampToMillis(ts);
      return ms === 0 || (ms >= startMs && ms <= endMs);
    };
  }, [analyticsRange, analyticsStart, analyticsEnd]);

  // ---------------- PACKAGES MANAGEMENT ----------------
  if (section === 'packages') {
    const handleCreatePackage = async (e: React.FormEvent) => {
      e.preventDefault();
      const slug = newPkgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 35) || makeId('pkg');
      await upsertCatalogDoc(
        'packages',
        slug,
        {
          slug,
          name: newPkgName.toUpperCase(),
          subtitle: newPkgSubtitle,
          tier: 'custom',
          price: Number(newPkgPrice),
          depositAmount: Math.round(Number(newPkgPrice) * 0.5),
          features: newPkgFeatures.split('\n').map((f) => f.trim()).filter(Boolean),
          ctaLabel: `Get ${newPkgName} Package`,
          active: true,
          displayOrder: packages.length + 1,
        },
        actorRole,
        'Created Package',
      );
      setShowNewPkg(false);
      setNewPkgName(''); setNewPkgSubtitle('');
      notify('New package created and published.');
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
          <div>
            <h2 className="text-sm font-extrabold text-[#0A224E]">Dynamic Consulting Package Management</h2>
            <p className="text-xs text-slate-500">Edit prices, promo prices, deposits, descriptions, CTAs, images, and upgrade targets synced live to the homepage.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewPkg((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Package
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewPkg && (
          <form onSubmit={handleCreatePackage} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Package Name *" value={newPkgName} onChange={(e) => setNewPkgName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Subtitle *" value={newPkgSubtitle} onChange={(e) => setNewPkgSubtitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="number" placeholder="Price USD *" value={newPkgPrice} onChange={(e) => setNewPkgPrice(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-300" />
            <textarea rows={3} placeholder="Features (one per line)" value={newPkgFeatures} onChange={(e) => setNewPkgFeatures(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Package</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {packages.map((pkg) => {
            const draft = pkgEdits[pkg.id] || pkg;
            const updateDraft = (patch: Partial<ConsultingPackage>) =>
              setPkgEdits({ ...pkgEdits, [pkg.id]: { ...draft, ...patch } });

            return (
              <div key={pkg.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-slate-500">Tier: {draft.tier}</span>
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) => updateDraft({ active: e.target.checked })}
                    />
                    Visible on Site
                  </label>
                </div>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => updateDraft({ name: e.target.value })}
                  placeholder="Package Title"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-bold text-[#0A224E]"
                />
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) => updateDraft({ subtitle: e.target.value })}
                  placeholder="Subtitle"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  value={draft.description || ''}
                  onChange={(e) => updateDraft({ description: e.target.value })}
                  placeholder="Extended Package Description (optional)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                />
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Price ($)</label>
                    <input type="number" value={draft.price} onChange={(e) => updateDraft({ price: Number(e.target.value) })} className="w-full px-2 py-1 rounded border border-slate-300 font-mono-tabular font-bold" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Promo ($)</label>
                    <input type="number" value={draft.promoPrice || 0} onChange={(e) => updateDraft({ promoPrice: Number(e.target.value) })} className="w-full px-2 py-1 rounded border border-slate-300 font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Deposit ($)</label>
                    <input type="number" value={draft.depositAmount || 0} onChange={(e) => updateDraft({ depositAmount: Number(e.target.value) })} className="w-full px-2 py-1 rounded border border-slate-300 font-mono-tabular" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">CTA Button Text</label>
                    <input value={draft.ctaLabel} onChange={(e) => updateDraft({ ctaLabel: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Upgrade Target</label>
                    <input value={draft.upgradeTo || ''} placeholder="e.g. GOLD" onChange={(e) => updateDraft({ upgradeTo: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Package Image / Badge URL</label>
                  <input value={draft.imageUrl || ''} placeholder="https://..." onChange={(e) => updateDraft({ imageUrl: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Features (1 per line)</label>
                  <textarea
                    rows={4}
                    value={draft.features.join('\n')}
                    onChange={(e) => updateDraft({ features: e.target.value.split('\n').filter(Boolean) })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertCatalogDoc(
                        'packages',
                        pkg.id,
                        {
                          slug: draft.slug,
                          name: draft.name,
                          subtitle: draft.subtitle,
                          ...(draft.description ? { description: draft.description } : {}),
                          tier: draft.tier,
                          price: Number(draft.price),
                          ...(draft.promoPrice ? { promoPrice: Number(draft.promoPrice) } : {}),
                          ...(draft.depositAmount ? { depositAmount: Number(draft.depositAmount) } : {}),
                          ...(draft.leadIn ? { leadIn: draft.leadIn } : {}),
                          features: draft.features,
                          ctaLabel: draft.ctaLabel,
                          ...(draft.imageUrl ? { imageUrl: draft.imageUrl } : {}),
                          ...(draft.upgradeTo ? { upgradeTo: draft.upgradeTo } : {}),
                          active: draft.active,
                          displayOrder: Number(draft.displayOrder),
                        },
                        actorRole,
                        `Updated Package ${draft.name}`,
                      );
                      notify(`${draft.name} updated on live site!`);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-[#0A224E] text-white font-bold cursor-pointer"
                  >
                    Save &amp; Publish
                  </button>
                  {confirmDeletePkgId === pkg.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAdminRecord('packages', pkg.id, actorRole, `Deleted Package ${pkg.name}`);
                          setConfirmDeletePkgId(null);
                          notify(`${pkg.name} removed.`);
                        }}
                        className="px-2 py-1 rounded bg-red-600 text-white font-bold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button type="button" onClick={() => setConfirmDeletePkgId(null)} className="text-slate-500 cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePkgId(pkg.id)}
                      className="text-red-600 font-semibold cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- SERVICES MANAGEMENT ----------------
  if (section === 'services') {
    const sortedServices = [...services].sort((a, b) => a.displayOrder - b.displayOrder);

    const handleAddSvc = async (e: React.FormEvent) => {
      e.preventDefault();
      const id = newSvcTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 35) || makeId('svc');
      await upsertCatalogDoc(
        'services',
        id,
        {
          title: newSvcTitle,
          description: newSvcDesc,
          iconKey: newSvcIcon,
          price: Number(newSvcPrice) || 0,
          ...(newSvcImg ? { imageUrl: newSvcImg } : {}),
          published: true,
          active: true,
          displayOrder: sortedServices.length + 1,
        },
        actorRole,
        'Added Service',
      );
      setShowNewSvc(false);
      setNewSvcTitle(''); setNewSvcDesc(''); setNewSvcImg(''); setNewSvcPrice(0);
      notify('Service added to live Services Bar.');
    };

    const moveServiceOrder = async (index: number, delta: -1 | 1) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= sortedServices.length) return;
      const current = sortedServices[index];
      const swap = sortedServices[targetIdx];
      await upsertCatalogDoc('services', current.id, { ...current, displayOrder: swap.displayOrder }, actorRole, 'Reordered Service');
      await upsertCatalogDoc('services', swap.id, { ...swap, displayOrder: current.displayOrder }, actorRole, 'Reordered Service');
      notify('Service display order updated.');
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
          <div>
            <h2 className="text-sm font-extrabold text-[#0A224E]">Services Bar &amp; Catalog Management</h2>
            <p className="text-xs text-slate-500">Edit titles, descriptions, pricing, images, availability, publish state, and display order.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewSvc((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Service
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewSvc && (
          <form onSubmit={handleAddSvc} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Service Title *" value={newSvcTitle} onChange={(e) => setNewSvcTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={newSvcIcon} onChange={(e) => setNewSvcIcon(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="handshake">Handshake (Consulting)</option>
              <option value="cart">Cart (Sourcing)</option>
              <option value="shield">Shield (Verification)</option>
              <option value="translate">Translate (Chinese)</option>
              <option value="ship">Ship (Procurement)</option>
              <option value="chart">Chart (Growth)</option>
            </select>
            <input type="number" placeholder="Base Price USD (0 = Custom)" value={newSvcPrice} onChange={(e) => setNewSvcPrice(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Image / Icon URL (optional)" value={newSvcImg} onChange={(e) => setNewSvcImg(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <textarea required rows={2} placeholder="Service Description *" value={newSvcDesc} onChange={(e) => setNewSvcDesc(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Service</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedServices.map((svc, idx) => {
            const draft = svcEdits[svc.id] || svc;
            const updateSvc = (patch: Partial<ServiceItem>) =>
              setSvcEdits({ ...svcEdits, [svc.id]: { ...draft, ...patch } });

            return (
              <div key={svc.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateSvc({ title: e.target.value })}
                    className="font-bold text-sm text-[#0A224E] px-2.5 py-1 border border-slate-200 rounded flex-1"
                  />
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => moveServiceOrder(idx, -1)} disabled={idx === 0} className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer" title="Move Up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveServiceOrder(idx, 1)} disabled={idx === sortedServices.length - 1} className="p-1 rounded border border-slate-200 disabled:opacity-30 cursor-pointer" title="Move Down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteAdminRecord('services', svc.id, actorRole, 'Deleted Service')} className="p-1 text-red-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => updateSvc({ description: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-slate-700"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Service Fee ($)</label>
                    <input type="number" value={draft.price || 0} onChange={(e) => updateSvc({ price: Number(e.target.value) })} className="w-full px-2 py-1 rounded border border-slate-200 font-mono-tabular" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Image URL</label>
                    <input value={draft.imageUrl || ''} placeholder="https://..." onChange={(e) => updateSvc({ imageUrl: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 font-semibold">
                      <input type="checkbox" checked={draft.active} onChange={(e) => updateSvc({ active: e.target.checked })} /> Available
                    </label>
                    <label className="flex items-center gap-1 font-semibold">
                      <input type="checkbox" checked={draft.published !== false} onChange={(e) => updateSvc({ published: e.target.checked })} /> Published
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertCatalogDoc(
                        'services',
                        svc.id,
                        {
                          title: draft.title,
                          description: draft.description,
                          iconKey: draft.iconKey,
                          ...(draft.imageUrl ? { imageUrl: draft.imageUrl } : {}),
                          price: Number(draft.price || 0),
                          published: draft.published !== false,
                          active: draft.active,
                          displayOrder: draft.displayOrder,
                        },
                        actorRole,
                        `Updated Service ${draft.title}`,
                      );
                      notify(`${draft.title} saved!`);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0A224E] text-white font-bold cursor-pointer"
                  >
                    Save Service
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- PAYMENTS ----------------
  if (section === 'payments') {
    const filteredPayments = payments.filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesQ = !q || p.customerName.toLowerCase().includes(q) || p.customerEmail.toLowerCase().includes(q) || p.transactionId.toLowerCase().includes(q);
      const matchesS = !statusFilter || p.status === statusFilter;
      const matchesP = !providerFilter || p.provider === providerFilter;
      return matchesQ && matchesS && matchesP;
    });

    const handleSendReminder = async (pay: PaymentRecord) => {
      await sendAdminNotification(
        {
          channel: 'Email',
          templateType: 'Payment Reminder',
          recipientName: pay.customerName,
          recipientAddress: pay.customerEmail,
          subject: `Payment Reminder for ${pay.packageName || 'Consulting Package'} (${pay.invoiceNumber || pay.transactionId})`,
          message: `Dear ${pay.customerName}, your outstanding balance is $${pay.balanceDue}. Please complete payment via your Stock'n Sell Client Portal.`,
          deliveryStatus: 'Sent',
        },
        actorRole,
      );
      notify(`Payment reminder dispatched to ${pay.customerEmail}.`);
    };

    const handleRecordBalancePayment = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!balancePayModal) return;
      const addAmt = Math.max(0, Number(balanceAddAmount));
      const newPaid = Number((balancePayModal.paidAmount + addAmt).toFixed(2));
      const newBalance = Number(Math.max(0, balancePayModal.totalAmount - newPaid).toFixed(2));
      const nextStatus: PaymentRecord['status'] = newBalance === 0 ? 'Successful' : 'Partially Paid';

      await saveAdminRecord(
        'payments',
        balancePayModal.id,
        {
          paidAmount: newPaid,
          balanceDue: newBalance,
          status: nextStatus,
        },
        actorRole,
        `Recorded $${addAmt} Balance Payment (${balancePayModal.transactionId})`,
      );

      if (balancePayModal.invoiceNumber) {
        const linkedInv = invoices.find((inv) => inv.invoiceNumber === balancePayModal.invoiceNumber);
        if (linkedInv) {
          await saveAdminRecord(
            'invoices',
            linkedInv.id,
            {
              paidAmount: newPaid,
              status: newBalance === 0 ? 'Paid' : 'Partially Paid',
            },
            actorRole,
            `Synced Invoice ${linkedInv.invoiceNumber} Payment`,
          );
        }
      }

      setBalancePayModal(null);
      setBalanceAddAmount(0);
      notify(`Recorded $${addAmt.toLocaleString()} payment.`);
    };

    const totalCollected = payments
      .filter((p) => p.status === 'Successful' || p.status === 'Partially Paid')
      .reduce((acc, p) => acc + (p.paidAmount || 0), 0);
    const totalPendingBal = payments
      .filter((p) => p.status === 'Pending' || p.status === 'Partially Paid')
      .reduce((acc, p) => acc + (p.balanceDue || 0), 0);
    const totalRefunded = payments
      .filter((p) => p.status === 'Refunded')
      .reduce((acc, p) => acc + (p.paidAmount || 0), 0);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Total Collected</p>
            <p className="text-xl font-extrabold text-emerald-700 font-mono-tabular mt-1">${totalCollected.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Outstanding Balances</p>
            <p className="text-xl font-extrabold text-[#EA580C] font-mono-tabular mt-1">${totalPendingBal.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Refunded Volume</p>
            <p className="text-xl font-extrabold text-slate-700 font-mono-tabular mt-1">${totalRefunded.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Transactions</p>
            <p className="text-xl font-extrabold text-[#0A224E] font-mono-tabular mt-1">{payments.length}</p>
          </div>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {printingPayment && (
          <div className="bg-white border-2 border-[#0A224E] rounded-xl p-6 space-y-3 text-sm">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <h3 className="text-xl font-extrabold text-[#0A224E]">{cmsConfig.logoText} LLC — Official Payment Receipt</h3>
                <p className="text-xs text-slate-500">{cmsConfig.footerEmail} · {cmsConfig.footerPhone}</p>
              </div>
              <div className="text-right">
                <p className="font-mono-tabular font-extrabold text-[#0A224E]">{printingPayment.transactionId}</p>
                <p className="text-xs text-slate-500">Status: {printingPayment.status}</p>
              </div>
            </div>
            <p><strong>Paid By:</strong> {printingPayment.customerName} ({printingPayment.customerEmail})</p>
            <p><strong>Package / Reference:</strong> {printingPayment.packageName || 'Consulting Services'} · Invoice {printingPayment.invoiceNumber || 'N/A'}</p>
            <p><strong>Method:</strong> {printingPayment.provider} · <strong>Total:</strong> ${printingPayment.totalAmount.toLocaleString()} · <strong>Amount Paid:</strong> ${printingPayment.paidAmount.toLocaleString()} · <strong>Remaining Balance:</strong> ${printingPayment.balanceDue.toLocaleString()}</p>
            <div className="no-print flex gap-2 pt-2">
              <button type="button" onClick={() => window.print()} className="px-4 py-1.5 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">Print Receipt</button>
              <button type="button" onClick={() => setPrintingPayment(null)} className="px-4 py-1.5 rounded-lg border text-xs cursor-pointer">Close</button>
            </div>
          </div>
        )}

        {balancePayModal && (
          <form onSubmit={handleRecordBalancePayment} className="bg-white border-2 border-[#EA580C] rounded-xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">
                Manage Partial Payment / Balance — {balancePayModal.customerName} ({balancePayModal.transactionId})
              </h3>
              <button type="button" onClick={() => setBalancePayModal(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-slate-600">
              Total Amount: <strong>${balancePayModal.totalAmount.toLocaleString()}</strong> · Paid So Far: <strong>${balancePayModal.paidAmount.toLocaleString()}</strong> · Remaining Balance: <strong className="text-[#EA580C]">${balancePayModal.balanceDue.toLocaleString()}</strong>
            </p>
            <div className="flex items-center gap-3">
              <input
                type="number"
                step="0.01"
                min={0.01}
                max={balancePayModal.balanceDue || balancePayModal.totalAmount}
                required
                value={balanceAddAmount}
                onChange={(e) => setBalanceAddAmount(Number(e.target.value))}
                placeholder="Payment received ($)"
                className="px-3 py-2 rounded-lg border border-slate-300 w-48 font-mono-tabular font-bold"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer">Record Payment</button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search TXN ID or customer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-52"
            />
            <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Gateways</option>
              <option value="Stripe">Stripe</option>
              <option value="PayPal">PayPal</option>
              <option value="ACH Bank Transfer">ACH Bank Transfer</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Statuses</option>
              {['Pending', 'Successful', 'Failed', 'Partially Paid', 'Refunded'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => exportToCsv('payments_export', filteredPayments as unknown as Record<string, unknown>[])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Gateway</th>
                <th className="py-3 px-4">Paid / Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPayments.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">No transactions found.</td></tr>
              ) : filteredPayments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono-tabular font-bold text-[#0A224E]">{p.transactionId}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar name={p.customerName} />
                      <div className="min-w-0">
                        <p className="font-bold truncate">{p.customerName}</p>
                        <p className="text-slate-500 truncate">{p.customerEmail} · {p.packageName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">{p.provider}</td>
                  <td className="py-3 px-4 font-mono-tabular">
                    <span className="font-bold text-emerald-700">${p.paidAmount.toLocaleString()}</span> /{' '}
                    <span className="text-[#EA580C]">${p.balanceDue.toLocaleString()}</span>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={p.status}
                      onChange={(e) => saveAdminRecord('payments', p.id, { status: e.target.value }, actorRole, 'Updated Payment Status')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {['Pending', 'Successful', 'Failed', 'Partially Paid', 'Refunded'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    {p.balanceDue > 0 && p.status !== 'Refunded' && (
                      <button
                        type="button"
                        onClick={() => {
                          setBalancePayModal(p);
                          setBalanceAddAmount(p.balanceDue);
                        }}
                        className="font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Record Balance
                      </button>
                    )}
                    <button type="button" onClick={() => setPrintingPayment(p)} className="inline-flex items-center gap-1 text-[#0A224E] font-bold hover:underline cursor-pointer">
                      <Receipt className="w-3.5 h-3.5" /> Receipt
                    </button>
                    <button type="button" onClick={() => handleSendReminder(p)} className="text-[#1D4ED8] font-bold hover:underline cursor-pointer">
                      Remind
                    </button>
                    {p.status !== 'Refunded' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await saveAdminRecord('payments', p.id, { status: 'Refunded' }, actorRole, `Issued Refund for ${p.transactionId}`);
                          notify(`Marked ${p.transactionId} as Refunded.`);
                        }}
                        className="text-red-600 font-bold hover:underline cursor-pointer"
                      >
                        Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- INVOICES ----------------
  if (section === 'invoices') {
    const filteredInvoices = invoices.filter((inv) => {
      const q = searchQuery.toLowerCase();
      const matchesQ = !q || inv.customerName.toLowerCase().includes(q) || inv.invoiceNumber.toLowerCase().includes(q) || inv.packageName.toLowerCase().includes(q);
      const matchesS = !statusFilter || inv.status === statusFilter;
      return matchesQ && matchesS;
    });

    const handleCreateInvoice = async (e: React.FormEvent) => {
      e.preventDefault();
      const tax = Number(((invSubtotal * (settings.taxRatePercent || 0)) / 100).toFixed(2));
      const total = Number((invSubtotal + tax + (settings.processingFeeFlat || 0)).toFixed(2));
      await saveAdminRecord(
        'invoices',
        null,
        {
          invoiceNumber: generateCode('INV'),
          customerName: invCustomer,
          customerEmail: invEmail,
          packageName: invPkg,
          subtotal: invSubtotal,
          taxAmount: tax,
          feeAmount: settings.processingFeeFlat || 0,
          totalAmount: total,
          paidAmount: 0,
          status: 'Unpaid',
          dueDate: invDueDate,
        },
        actorRole,
        'Generated Invoice',
      );
      setShowNewInv(false);
      notify('Invoice generated.');
    };

    const handleSaveInvoiceEdit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingInvoice) return;
      const subtotal = Number(editingInvoice.subtotal ?? editingInvoice.totalAmount);
      const tax = Number(editingInvoice.taxAmount ?? 0);
      const fee = Number(editingInvoice.feeAmount ?? 0);
      const totalAmount = Number((subtotal + tax + fee).toFixed(2));
      await saveAdminRecord(
        'invoices',
        editingInvoice.id,
        {
          packageName: editingInvoice.packageName,
          subtotal,
          taxAmount: tax,
          feeAmount: fee,
          totalAmount,
          paidAmount: Number(editingInvoice.paidAmount ?? 0),
          dueDate: editingInvoice.dueDate || '',
          status: editingInvoice.status,
        },
        actorRole,
        `Updated Invoice ${editingInvoice.invoiceNumber}`,
      );
      setEditingInvoice(null);
      notify('Invoice updated.');
    };

    const billedTotal = invoices.reduce((acc, inv) => acc + (inv.totalAmount || 0), 0);
    const paidTotal = invoices.reduce((acc, inv) => acc + (inv.paidAmount || 0), 0);
    const openReceivable = Math.max(0, billedTotal - paidTotal);
    const unpaidCount = invoices.filter((inv) => inv.status === 'Unpaid' || inv.status === 'Partially Paid').length;

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Total Billed</p>
            <p className="text-xl font-extrabold text-[#0A224E] font-mono-tabular mt-1">${billedTotal.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Paid Against Invoices</p>
            <p className="text-xl font-extrabold text-emerald-700 font-mono-tabular mt-1">${paidTotal.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Open Receivable</p>
            <p className="text-xl font-extrabold text-[#EA580C] font-mono-tabular mt-1">${openReceivable.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Unpaid / Partial Count</p>
            <p className="text-xl font-extrabold text-slate-800 font-mono-tabular mt-1">{unpaidCount}</p>
          </div>
        </div>
        {printingInvoice && (
          <div className="bg-white border-2 border-[#0A224E] rounded-xl p-6 space-y-3">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <h3 className="text-xl font-extrabold text-[#0A224E]">{cmsConfig.logoText} LLC — Official Invoice</h3>
                <p className="text-xs text-slate-500">{cmsConfig.footerEmail} · {cmsConfig.footerPhone}</p>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-[#0A224E]">{printingInvoice.invoiceNumber}</p>
                <p className="text-xs text-slate-500">Status: {printingInvoice.status} · Due: {printingInvoice.dueDate || 'On Receipt'}</p>
              </div>
            </div>
            <p className="text-sm"><strong>Billed To:</strong> {printingInvoice.customerName} ({printingInvoice.customerEmail})</p>
            <div className="text-xs space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <p><strong>Line Item:</strong> {printingInvoice.packageName}</p>
              <p>Subtotal: ${(printingInvoice.subtotal ?? printingInvoice.totalAmount).toLocaleString()} · Tax: ${(printingInvoice.taxAmount ?? 0).toLocaleString()} · Fee: ${(printingInvoice.feeAmount ?? 0).toLocaleString()}</p>
              <p className="text-sm font-extrabold text-[#0A224E]">Total Due: ${printingInvoice.totalAmount.toLocaleString()} · Paid: ${(printingInvoice.paidAmount ?? 0).toLocaleString()}</p>
            </div>
            <div className="no-print flex gap-2">
              <button type="button" onClick={() => window.print()} className="px-4 py-1.5 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">Print PDF Invoice</button>
              <button type="button" onClick={() => setPrintingInvoice(null)} className="px-4 py-1.5 rounded-lg border text-xs cursor-pointer">Close</button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search invoice # or client..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-52"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Statuses</option>
              {['Unpaid', 'Partially Paid', 'Paid', 'Refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowNewInv((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Generate Invoice
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewInv && (
          <form onSubmit={handleCreateInvoice} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
            <input required placeholder="Customer Name *" value={invCustomer} onChange={(e) => setInvCustomer(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="email" placeholder="Customer Email *" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Package / Service *" value={invPkg} onChange={(e) => setInvPkg(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="number" placeholder="Subtotal USD *" value={invSubtotal} onChange={(e) => setInvSubtotal(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input type="date" value={invDueDate} onChange={(e) => setInvDueDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-5 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Create Invoice</button>
            </div>
          </form>
        )}

        {editingInvoice && (
          <form onSubmit={handleSaveInvoiceEdit} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Edit Invoice: {editingInvoice.invoiceNumber}</h3>
              <button type="button" onClick={() => setEditingInvoice(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="Item / Package" value={editingInvoice.packageName} onChange={(e) => setEditingInvoice({ ...editingInvoice, packageName: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <input type="date" value={editingInvoice.dueDate || ''} onChange={(e) => setEditingInvoice({ ...editingInvoice, dueDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <div>
                <label className="font-bold text-slate-600 block mb-1">Subtotal ($)</label>
                <input type="number" value={editingInvoice.subtotal ?? editingInvoice.totalAmount} onChange={(e) => setEditingInvoice({ ...editingInvoice, subtotal: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Tax ($)</label>
                <input type="number" value={editingInvoice.taxAmount ?? 0} onChange={(e) => setEditingInvoice({ ...editingInvoice, taxAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Paid Amount ($)</label>
                <input type="number" value={editingInvoice.paidAmount ?? 0} onChange={(e) => setEditingInvoice({ ...editingInvoice, paidAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingInvoice(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Invoice</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Item &amp; Due Date</th>
                <th className="py-3 px-4">Total / Paid</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-mono-tabular font-bold text-[#0A224E]">{inv.invoiceNumber}</td>
                  <td className="py-3 px-4">{inv.customerName} ({inv.customerEmail})</td>
                  <td className="py-3 px-4">
                    <p>{inv.packageName}</p>
                    <p className="text-[11px] text-slate-500">Due: {inv.dueDate || '—'}</p>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular font-bold">
                    ${inv.totalAmount.toLocaleString()}
                    <span className="text-[11px] font-normal text-slate-500 block">Paid: ${(inv.paidAmount ?? 0).toLocaleString()}</span>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={inv.status}
                      onChange={(e) => saveAdminRecord('invoices', inv.id, { status: e.target.value }, actorRole, 'Updated Invoice Status')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {['Unpaid', 'Partially Paid', 'Paid', 'Refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => setEditingInvoice(inv)} className="text-[#1D4ED8] font-bold hover:underline cursor-pointer">Edit</button>
                    <button type="button" onClick={() => setPrintingInvoice(inv)} className="inline-flex items-center gap-1 text-[#0A224E] font-bold hover:underline cursor-pointer">
                      <Printer className="w-3.5 h-3.5" /> PDF / Receipt
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await sendAdminNotification(
                          {
                            channel: 'Email',
                            templateType: 'Invoice Notification',
                            recipientName: inv.customerName,
                            recipientAddress: inv.customerEmail,
                            subject: `Invoice ${inv.invoiceNumber} from Stock'n Sell LLC`,
                            message: `Invoice ${inv.invoiceNumber} for ${inv.packageName} ($${inv.totalAmount.toLocaleString()}) is due ${inv.dueDate || 'upon receipt'}.`,
                            deliveryStatus: 'Sent',
                          },
                          actorRole,
                        );
                        notify(`Invoice sent to ${inv.customerEmail}.`);
                      }}
                      className="text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      Email
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- CONTRACTS ----------------
  if (section === 'contracts') {
    const handleAddContract = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'contracts',
        null,
        {
          contractNumber: generateCode('CTR'),
          title: ctrTitle,
          type: ctrType,
          customerName: ctrCustomer,
          customerEmail: ctrEmail,
          termsSummary: ctrTerms,
          status: 'Sent',
        },
        actorRole,
        'Issued Contract',
      );
      setShowNewCtr(false);
      setCtrTitle(''); setCtrCustomer(''); setCtrEmail(''); setCtrTerms('');
      notify('Contract issued to client.');
    };

    const handleSaveEditContract = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingContract) return;
      await saveAdminRecord(
        'contracts',
        editingContract.id,
        {
          title: editingContract.title,
          type: editingContract.type,
          termsSummary: editingContract.termsSummary || '',
          signedDocUrl: editingContract.signedDocUrl || '',
          status: editingContract.status,
          signedByName: editingContract.signedByName || '',
          signedAt: editingContract.signedAt || '',
        },
        actorRole,
        `Updated Contract ${editingContract.contractNumber}`,
      );
      setEditingContract(null);
      notify('Contract updated.');
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
          <h2 className="text-sm font-extrabold text-[#0A224E]">Consulting, Service &amp; Procurement Contracts</h2>
          <button
            type="button"
            onClick={() => setShowNewCtr((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Issue Agreement
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewCtr && (
          <form onSubmit={handleAddContract} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input required placeholder="Agreement Title *" value={ctrTitle} onChange={(e) => setCtrTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={ctrType} onChange={(e) => setCtrType(e.target.value as ContractRecord['type'])} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="Consulting Agreement">Consulting Agreement</option>
              <option value="Service Agreement">Service Agreement</option>
              <option value="Procurement Agreement">Procurement Agreement</option>
            </select>
            <input required placeholder="Customer Name *" value={ctrCustomer} onChange={(e) => setCtrCustomer(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="email" placeholder="Customer Email *" value={ctrEmail} onChange={(e) => setCtrEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <textarea rows={3} placeholder="Agreement Terms Summary" value={ctrTerms} onChange={(e) => setCtrTerms(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Send Agreement</button>
            </div>
          </form>
        )}

        {editingContract && (
          <form onSubmit={handleSaveEditContract} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Manage Agreement: {editingContract.contractNumber}</h3>
              <button type="button" onClick={() => setEditingContract(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={editingContract.title} onChange={(e) => setEditingContract({ ...editingContract, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <select value={editingContract.status} onChange={(e) => setEditingContract({ ...editingContract, status: e.target.value as ContractRecord['status'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="Draft">Draft</option>
                <option value="Sent">Sent</option>
                <option value="Signed">Signed</option>
                <option value="Archived">Archived</option>
              </select>
              <input placeholder="Signed Document URL (PDF / Drive)" value={editingContract.signedDocUrl || ''} onChange={(e) => setEditingContract({ ...editingContract, signedDocUrl: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Signed By Name" value={editingContract.signedByName || ''} onChange={(e) => setEditingContract({ ...editingContract, signedByName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <textarea rows={3} placeholder="Terms Summary" value={editingContract.termsSummary || ''} onChange={(e) => setEditingContract({ ...editingContract, termsSummary: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingContract(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Contract</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Contract #</th>
                <th className="py-3 px-4">Title &amp; Type</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Signature</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-mono-tabular font-bold">{c.contractNumber}</td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#0A224E]">{c.title}</p>
                    <p className="text-slate-500">{c.type}</p>
                  </td>
                  <td className="py-3 px-4">{c.customerName} ({c.customerEmail})</td>
                  <td className="py-3 px-4 font-bold">{c.status}</td>
                  <td className="py-3 px-4 text-slate-600">{c.signedByName ? `${c.signedByName} (${formatTimestamp(c.signedAt)})` : 'Awaiting Signature'}</td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => setEditingContract(c)} className="text-[#1D4ED8] font-bold hover:underline cursor-pointer">Edit / Upload</button>
                    <button type="button" onClick={() => deleteAdminRecord('contracts', c.id, actorRole, 'Deleted Contract')} className="text-red-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- WEBSITE CMS ----------------
  if (section === 'cms') {
    return (
      <div className="space-y-6">
        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showPreviewModal && (
          <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-3 border-2 border-[#FBBF24]">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FBBF24]">CMS Draft Preview</span>
              <button type="button" onClick={() => setShowPreviewModal(false)} className="text-xs font-bold underline cursor-pointer">Close Preview</button>
            </div>
            <div className="bg-white text-[#0A224E] p-3 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="bg-[#E31E24] text-white font-extrabold px-2 py-0.5 rounded">{cmsForm.logoText}</span>
              <span className="font-bold">{cmsForm.companyName} · {cmsForm.tagline}</span>
              <span className="bg-[#EA580C] text-white px-2.5 py-1 rounded font-bold">{cmsForm.headerCtaLabel || cmsForm.heroPrimaryCta}</span>
            </div>
            <div>
              <p className="text-xs tracking-widest text-slate-300">{cmsForm.heroEyebrow}</p>
              <h3 className="text-2xl font-extrabold">{cmsForm.heroTitleLine1} <span className="text-[#FBBF24]">{cmsForm.heroTitleLine2}</span></h3>
              <p className="text-xs text-slate-200 mt-1">{cmsForm.heroDescription}</p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-extrabold text-[#0A224E]">Website Content Management System (CMS)</h2>
              <p className="text-xs text-slate-500">
                Status: <strong className={cmsForm.published === false ? 'text-amber-700' : 'text-emerald-700'}>{cmsForm.published === false ? 'Unpublished / Maintenance' : 'Live Published'}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await saveCmsDraftOrPublish('draft', cmsForm, actorRole);
                  notify('Draft saved in database.');
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0A224E] text-[#0A224E] text-xs font-bold cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Preview Changes
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextCfg: CmsConfig = { ...cmsForm, published: false };
                  setCmsForm(nextCfg);
                  await saveCmsDraftOrPublish('live', nextCfg, actorRole, 'Unpublished Live Changes');
                  notify('Website marked as unpublished draft state.');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-400 text-amber-800 text-xs font-bold cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" /> Unpublish
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextCfg: CmsConfig = { ...cmsForm, published: true };
                  setCmsForm(nextCfg);
                  await saveCmsDraftOrPublish('live', nextCfg, actorRole);
                  notify('Changes published to live public website!');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Publish Changes
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-slate-600 block mb-1">Header Logo Text</label>
              <input value={cmsForm.logoText} onChange={(e) => setCmsForm({ ...cmsForm, logoText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Company Sub-Title</label>
              <input value={cmsForm.companyName} onChange={(e) => setCmsForm({ ...cmsForm, companyName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Tagline</label>
              <input value={cmsForm.tagline} onChange={(e) => setCmsForm({ ...cmsForm, tagline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Header CTA Button Label</label>
              <input value={cmsForm.headerCtaLabel || 'Book a Consultation'} onChange={(e) => setCmsForm({ ...cmsForm, headerCtaLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="md:col-span-2">
              <label className="font-bold text-slate-600 block mb-1">Navigation Menu Links (comma separated)</label>
              <input
                value={(cmsForm.navLinks || ['Home', 'Services', 'Packages', 'About Us', 'Resources', 'Contact']).join(', ')}
                onChange={(e) => setCmsForm({ ...cmsForm, navLinks: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Eyebrow</label>
              <input value={cmsForm.heroEyebrow} onChange={(e) => setCmsForm({ ...cmsForm, heroEyebrow: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Headline Line 1</label>
              <input value={cmsForm.heroTitleLine1} onChange={(e) => setCmsForm({ ...cmsForm, heroTitleLine1: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Headline Line 2 (Gold)</label>
              <input value={cmsForm.heroTitleLine2} onChange={(e) => setCmsForm({ ...cmsForm, heroTitleLine2: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Primary CTA</label>
              <input value={cmsForm.heroPrimaryCta} onChange={(e) => setCmsForm({ ...cmsForm, heroPrimaryCta: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Secondary CTA</label>
              <input value={cmsForm.heroSecondaryCta} onChange={(e) => setCmsForm({ ...cmsForm, heroSecondaryCta: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Tertiary CTA</label>
              <input value={cmsForm.heroTertiaryCta} onChange={(e) => setCmsForm({ ...cmsForm, heroTertiaryCta: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="md:col-span-2">
              <label className="font-bold text-slate-600 block mb-1">Hero Description</label>
              <textarea rows={2} value={cmsForm.heroDescription} onChange={(e) => setCmsForm({ ...cmsForm, heroDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Hero Visual / Founder Image URL</label>
              <input value={cmsForm.heroVisualUrl} onChange={(e) => setCmsForm({ ...cmsForm, heroVisualUrl: e.target.value, founderImageUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-tabular" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Heavy Machinery &amp; Equipment Note</label>
              <input value={cmsForm.heavyMachineryNote || ''} onChange={(e) => setCmsForm({ ...cmsForm, heavyMachineryNote: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>

            <div>
              <label className="font-bold text-slate-600 block mb-1">Packages Section Heading</label>
              <input value={cmsForm.packagesHeading} onChange={(e) => setCmsForm({ ...cmsForm, packagesHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Packages Section Subtitle</label>
              <input value={cmsForm.packagesSubtitle} onChange={(e) => setCmsForm({ ...cmsForm, packagesSubtitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>

            <div>
              <label className="font-bold text-slate-600 block mb-1">Footer Email</label>
              <input value={cmsForm.footerEmail} onChange={(e) => setCmsForm({ ...cmsForm, footerEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Footer Phone</label>
              <input value={cmsForm.footerPhone} onChange={(e) => setCmsForm({ ...cmsForm, footerPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Footer WhatsApp</label>
              <input value={cmsForm.footerWhatsapp} onChange={(e) => setCmsForm({ ...cmsForm, footerWhatsapp: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Footer Address / Info</label>
              <input value={cmsForm.footerAddress} onChange={(e) => setCmsForm({ ...cmsForm, footerAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">LinkedIn URL</label>
              <input value={cmsForm.socialLinkedin || ''} onChange={(e) => setCmsForm({ ...cmsForm, socialLinkedin: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Facebook / Instagram / YouTube</label>
              <input value={cmsForm.socialFacebook || ''} onChange={(e) => setCmsForm({ ...cmsForm, socialFacebook: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Privacy Policy Link</label>
              <input value={cmsForm.privacyPolicyUrl || '/privacy'} onChange={(e) => setCmsForm({ ...cmsForm, privacyPolicyUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Terms of Service Link</label>
              <input value={cmsForm.termsUrl || '/terms'} onChange={(e) => setCmsForm({ ...cmsForm, termsUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
          </div>
        </div>

        {/* Manufacturing Lines Editor */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#0A224E]">Manufacturing Sections &amp; Machinery Lines Editor</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {manufacturingLines.map((line) => {
              const edit = mfgEdits[line.id] || line;
              return (
                <div key={line.id} className="p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-500">Card #{edit.displayOrder}</span>
                    <label className="flex items-center gap-1 font-semibold">
                      <input type="checkbox" checked={edit.active} onChange={(e) => setMfgEdits({ ...mfgEdits, [line.id]: { ...edit, active: e.target.checked } })} /> Active
                    </label>
                  </div>
                  <input value={edit.title} onChange={(e) => setMfgEdits({ ...mfgEdits, [line.id]: { ...edit, title: e.target.value } })} className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-bold" />
                  <input value={edit.subtitle} onChange={(e) => setMfgEdits({ ...mfgEdits, [line.id]: { ...edit, subtitle: e.target.value } })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" />
                  <textarea rows={2} value={edit.description || ''} onChange={(e) => setMfgEdits({ ...mfgEdits, [line.id]: { ...edit, description: e.target.value } })} className="w-full px-2.5 py-1.5 rounded border border-slate-300" placeholder="Equipment specifications..." />
                  <input value={edit.imageUrl} onChange={(e) => setMfgEdits({ ...mfgEdits, [line.id]: { ...edit, imageUrl: e.target.value } })} className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono-tabular" />
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertCatalogDoc(
                        'manufacturing_lines',
                        line.id,
                        {
                          title: edit.title,
                          subtitle: edit.subtitle,
                          description: edit.description || '',
                          imageUrl: edit.imageUrl,
                          iconKey: edit.iconKey,
                          active: edit.active,
                          displayOrder: edit.displayOrder,
                        },
                        actorRole,
                        `Updated Manufacturing Line ${edit.title}`,
                      );
                      notify(`${edit.title} updated on homepage.`);
                    }}
                    className="w-full py-1.5 rounded bg-[#0A224E] text-white font-bold cursor-pointer"
                  >
                    Save Line
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Revision History */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#0A224E] flex items-center gap-1.5">
            <History className="w-4 h-4" /> CMS Revision History
          </h3>
          {cmsRevisions.length === 0 ? (
            <p className="text-xs text-slate-400">No published revisions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {cmsRevisions.map((rev) => (
                <div key={rev.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="font-bold text-[#0A224E]">{rev.versionLabel}</span>
                    <span className="text-slate-500 ml-2">by {rev.createdByEmail || rev.createdBy}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setCmsForm(rev.snapshot);
                      await saveCmsDraftOrPublish('live', rev.snapshot, actorRole, `Restored ${rev.versionLabel}`);
                      notify(`Restored version: ${rev.versionLabel}`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#0A224E] text-white font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- BLOG & RESOURCES ----------------
  if (section === 'blog') {
    const handleAddBlog = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'blog_posts',
        null,
        {
          title: blogTitle,
          slug: blogTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80) || makeId('post'),
          category: blogCategory,
          excerpt: blogExcerpt,
          content: blogContent,
          ...(blogImg ? { imageUrl: blogImg } : {}),
          seoTitle: blogSeoTitle || blogTitle,
          seoDescription: blogSeoDesc || blogExcerpt,
          status: blogStatus,
          publishedAt: blogPubDate,
        },
        actorRole,
        'Created Blog Article',
      );
      setShowNewBlog(false);
      setBlogTitle(''); setBlogExcerpt(''); setBlogContent(''); setBlogImg(''); setBlogSeoTitle(''); setBlogSeoDesc('');
      notify('Article saved.');
    };

    const handleSaveEditBlog = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingBlog) return;
      await saveAdminRecord(
        'blog_posts',
        editingBlog.id,
        {
          title: editingBlog.title,
          slug: editingBlog.slug,
          category: editingBlog.category,
          excerpt: editingBlog.excerpt || '',
          content: editingBlog.content,
          ...(editingBlog.imageUrl ? { imageUrl: editingBlog.imageUrl } : {}),
          seoTitle: editingBlog.seoTitle || editingBlog.title,
          seoDescription: editingBlog.seoDescription || editingBlog.excerpt || '',
          status: editingBlog.status,
          publishedAt: editingBlog.publishedAt || '',
        },
        actorRole,
        `Updated Article ${editingBlog.title}`,
      );
      setEditingBlog(null);
      notify('Article updated.');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div>
            <h2 className="text-sm font-extrabold text-[#0A224E]">Blog Articles &amp; Business Opportunity Guides</h2>
            <p className="text-xs text-slate-500">Published posts appear automatically in the website Resources section.</p>
          </div>
          <button type="button" onClick={() => setShowNewBlog((p) => !p)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> New Article
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewBlog && (
          <form onSubmit={handleAddBlog} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input required placeholder="Article Title *" value={blogTitle} onChange={(e) => setBlogTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={blogCategory} onChange={(e) => setBlogCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="China Sourcing">China Sourcing</option>
              <option value="Business Opportunity">Business Opportunity</option>
              <option value="Manufacturing Lines">Manufacturing Lines</option>
              <option value="Trade & Logistics">Trade &amp; Logistics</option>
            </select>
            <input placeholder="Featured Image URL" value={blogImg} onChange={(e) => setBlogImg(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <select value={blogStatus} onChange={(e) => setBlogStatus(e.target.value as BlogPost['status'])} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="Published">Published</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Draft">Draft</option>
              </select>
              <input type="date" value={blogPubDate} onChange={(e) => setBlogPubDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <input placeholder="SEO Meta Title" value={blogSeoTitle} onChange={(e) => setBlogSeoTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="SEO Meta Description" value={blogSeoDesc} onChange={(e) => setBlogSeoDesc(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Short Excerpt" value={blogExcerpt} onChange={(e) => setBlogExcerpt(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <textarea required rows={4} placeholder="Full Article Content *" value={blogContent} onChange={(e) => setBlogContent(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Article</button>
            </div>
          </form>
        )}

        {editingBlog && (
          <form onSubmit={handleSaveEditBlog} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Edit Article: {editingBlog.title}</h3>
              <button type="button" onClick={() => setEditingBlog(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={editingBlog.title} onChange={(e) => setEditingBlog({ ...editingBlog, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required value={editingBlog.category} onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Featured Image URL" value={editingBlog.imageUrl || ''} onChange={(e) => setEditingBlog({ ...editingBlog, imageUrl: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="date" value={editingBlog.publishedAt || ''} onChange={(e) => setEditingBlog({ ...editingBlog, publishedAt: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="SEO Title" value={editingBlog.seoTitle || ''} onChange={(e) => setEditingBlog({ ...editingBlog, seoTitle: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="SEO Description" value={editingBlog.seoDescription || ''} onChange={(e) => setEditingBlog({ ...editingBlog, seoDescription: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Excerpt" value={editingBlog.excerpt || ''} onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <textarea required rows={4} value={editingBlog.content} onChange={(e) => setEditingBlog({ ...editingBlog, content: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingBlog(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Update Article</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {blogPosts.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">No blog posts yet.</p>
          ) : blogPosts.map((post) => (
            <div key={post.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-bold text-sm text-[#0A224E]">{post.title}</p>
                <p className="text-xs text-slate-500">{post.category} · {post.status} · {post.publishedAt || formatTimestamp(post.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditingBlog(post)} className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer">Edit</button>
                <select
                  value={post.status}
                  onChange={(e) => saveAdminRecord('blog_posts', post.id, { status: e.target.value }, actorRole, 'Updated Article Status')}
                  className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                >
                  <option value="Published">Published</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Draft">Draft</option>
                </select>
                <button type="button" onClick={() => deleteAdminRecord('blog_posts', post.id, actorRole, 'Deleted Article')} className="text-red-600 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------------- NOTIFICATIONS ----------------
  if (section === 'notifications') {
    const handleSend = async (e: React.FormEvent) => {
      e.preventDefault();
      await sendAdminNotification(
        {
          channel: ntfChannel,
          templateType: ntfTemplate,
          recipientName: ntfRecipientName,
          recipientAddress: ntfRecipientAddr,
          subject: ntfSubject,
          message: ntfMsg,
          deliveryStatus: 'Sent',
        },
        actorRole,
      );
      setNtfMsg('');
      notify(`${ntfChannel} notification sent and logged.`);
    };

    return (
      <div className="space-y-6">
        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}
        <form onSubmit={handleSend} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#0A224E] flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[#EA580C]" /> Dispatch Email or WhatsApp Notification
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={ntfChannel} onChange={(e) => setNtfChannel(e.target.value as 'Email' | 'WhatsApp')} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="Email">Email ({settings.emailProvider || 'Resend / SendGrid'})</option>
              <option value="WhatsApp">WhatsApp Business API</option>
            </select>
            <select value={ntfTemplate} onChange={(e) => setNtfTemplate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
              {['Welcome Email', 'Consultation Confirmation', 'Payment Reminder', 'Invoice Notification', 'Project Update', 'Sourcing Update', 'Appointment Reminder'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input required placeholder="Recipient Email or WhatsApp *" value={ntfRecipientAddr} onChange={(e) => setNtfRecipientAddr(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Recipient Name" value={ntfRecipientName} onChange={(e) => setNtfRecipientName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input required placeholder="Subject *" value={ntfSubject} onChange={(e) => setNtfSubject(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
          </div>
          <textarea required rows={3} placeholder="Message body..." value={ntfMsg} onChange={(e) => setNtfMsg(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send Notification
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Template</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <tr key={n.id}>
                  <td className="py-3 px-4 font-bold">{n.channel}</td>
                  <td className="py-3 px-4">{n.templateType}</td>
                  <td className="py-3 px-4">{n.recipientAddress}</td>
                  <td className="py-3 px-4">{n.subject}</td>
                  <td className="py-3 px-4 font-bold text-emerald-700">{n.deliveryStatus}</td>
                  <td className="py-3 px-4 text-slate-500">{formatTimestamp(n.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- ANALYTICS & REPORTS ----------------
  if (section === 'analytics') {
    const fPayments = payments.filter((p) => analyticsInRange(p.createdAt));
    const fCustomers = customers.filter((c) => analyticsInRange(c.createdAt));
    const fLeads = leads.filter((l) => analyticsInRange(l.createdAt));
    const fProjects = projects.filter((p) => analyticsInRange(p.createdAt));
    const fAppointments = appointments.filter((a) => analyticsInRange(a.createdAt));
    const fSourcing = sourcing.filter((s) => analyticsInRange(s.createdAt));

    const paidSum = fPayments.filter((p) => p.status === 'Successful' || p.status === 'Partially Paid').reduce((a, b) => a + b.paidAmount, 0);
    const annualRevenueSum = payments
      .filter((p) => (p.status === 'Successful' || p.status === 'Partially Paid') && new Date(timestampToMillis(p.createdAt) || Date.now()).getFullYear() === new Date().getFullYear())
      .reduce((a, b) => a + b.paidAmount, 0);
    const outstandingSum = fPayments.filter((p) => p.status === 'Pending' || p.status === 'Partially Paid').reduce((a, b) => a + (b.balanceDue || 0), 0);
    const refundSum = fPayments.filter((p) => p.status === 'Refunded').reduce((a, b) => a + b.paidAmount, 0);
    const convertedCount = fLeads.filter((l) => l.status === 'Converted').length;
    const convRate = fLeads.length ? Math.round((convertedCount / fLeads.length) * 100) : 0;

    const monthlyRevMap = new Map<string, number>();
    fPayments.filter((p) => p.status === 'Successful' || p.status === 'Partially Paid').forEach((p) => {
      const m = new Date(timestampToMillis(p.createdAt) || Date.now()).toLocaleDateString('en-US', { month: 'short' });
      monthlyRevMap.set(m, (monthlyRevMap.get(m) || 0) + p.paidAmount);
    });
    const monthlyRevData: ChartDatum[] = Array.from(monthlyRevMap.entries()).map(([label, value]) => ({ label, value, color: '#0A224E' }));

    const pkgSalesMap = new Map<string, number>();
    fPayments.filter((p) => p.status !== 'Failed' && p.status !== 'Refunded').forEach((p) => {
      const key = p.packageName || 'Custom';
      pkgSalesMap.set(key, (pkgSalesMap.get(key) || 0) + p.paidAmount);
    });
    const pkgSalesData: ChartDatum[] = Array.from(pkgSalesMap.entries()).map(([label, value]) => ({ label, value, color: '#EA580C' }));

    const countryMap = new Map<string, number>();
    fCustomers.forEach((c) => {
      const key = c.country || 'Unknown';
      countryMap.set(key, (countryMap.get(key) || 0) + 1);
    });
    const countryData: ChartDatum[] = Array.from(countryMap.entries()).map(([label, value]) => ({ label, value, color: '#1D4ED8' }));

    const regGrowthMap = new Map<string, number>();
    fCustomers.forEach((c) => {
      const key = new Date(timestampToMillis(c.createdAt) || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      regGrowthMap.set(key, (regGrowthMap.get(key) || 0) + 1);
    });
    const regGrowthData: ChartDatum[] = Array.from(regGrowthMap.entries()).map(([label, value]) => ({ label, value }));

    const projectPerfData: ChartDatum[] = [
      { label: 'Active Projects', value: fProjects.filter((p) => p.status !== 'Completed' && p.status !== 'On Hold').length, color: '#1D4ED8' },
      { label: 'Completed Projects', value: fProjects.filter((p) => p.status === 'Completed').length, color: '#16A34A' },
      { label: 'On Hold', value: fProjects.filter((p) => p.status === 'On Hold').length, color: '#64748B' },
    ];

    const appointmentSummaryData: ChartDatum[] = ['Pending', 'Confirmed', 'Completed', 'Rescheduled', 'Cancelled'].map((st) => ({
      label: st,
      value: fAppointments.filter((a) => a.status === st).length,
      color: st === 'Completed' ? '#16A34A' : st === 'Cancelled' ? '#DC2626' : '#0A224E',
    }));

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All Time'],
                ['today', 'Today'],
                ['7d', 'Last 7 Days'],
                ['30d', 'Last 30 Days'],
                ['month', 'This Month'],
                ['custom', 'Custom'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setAnalyticsRange(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  analyticsRange === k ? 'bg-[#0A224E] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
            {analyticsRange === 'custom' && (
              <div className="flex items-center gap-1.5 ml-2 text-xs">
                <input type="date" value={analyticsStart} onChange={(e) => setAnalyticsStart(e.target.value)} className="px-2 py-1 border rounded" />
                <span>to</span>
                <input type="date" value={analyticsEnd} onChange={(e) => setAnalyticsEnd(e.target.value)} className="px-2 py-1 border rounded" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportToCsv('revenue_report', fPayments as unknown as Record<string, unknown>[])} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Export Revenue</button>
            <button type="button" onClick={() => exportToCsv('customer_country_report', fCustomers as unknown as Record<string, unknown>[])} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Export Customers</button>
            <button type="button" onClick={() => exportToCsv('leads_conversion_report', fLeads as unknown as Record<string, unknown>[])} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Export Leads</button>
            <button type="button" onClick={() => exportToCsv('project_performance_report', fProjects as unknown as Record<string, unknown>[])} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Export Projects</button>
            <button type="button" onClick={() => exportToCsv('appointments_report', fAppointments as unknown as Record<string, unknown>[])} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">Export Appointments</button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Period Revenue</p>
            <p className="text-xl font-extrabold text-emerald-700 tabular-nums">${paidSum.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Annual Revenue (YTD)</p>
            <p className="text-xl font-extrabold text-[#0A224E] tabular-nums">${annualRevenueSum.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Outstanding Balances</p>
            <p className="text-xl font-extrabold text-[#EA580C] tabular-nums">${outstandingSum.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Refunds</p>
            <p className="text-xl font-extrabold text-slate-700 tabular-nums">${refundSum.toLocaleString()}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Lead Conversion</p>
            <p className="text-xl font-extrabold text-[#1D4ED8] tabular-nums">{convRate}% ({convertedCount}/{fLeads.length})</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Sourcing Requests</p>
            <p className="text-xl font-extrabold text-[#0A224E] tabular-nums">{fSourcing.length}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SimpleBarChart title="Monthly Revenue Breakdown" data={monthlyRevData} prefix="$" accentColor="#0A224E" />
          <DonutBreakdownCard title="Package-Wise Sales Revenue" data={pkgSalesData} prefix="$" />
          <SimpleLineChart title="Customer Registrations" data={regGrowthData} strokeColor="#1D4ED8" />
          <HorizontalBreakdownCard title="Country-Wise Customers" data={countryData} />
          <HorizontalBreakdownCard title="Active vs Completed Projects" data={projectPerfData} />
          <HorizontalBreakdownCard title="Consultation Appointments" data={appointmentSummaryData} />
        </div>
      </div>
    );
  }

  // ---------------- STAFF DIRECTORY (Workload & Departments) ----------------
  if (section === 'staff') {
    const departments = Array.from(new Set(staffList.map((s) => s.department || 'Operations')));
    const filteredStaff = staffList.filter((st) => {
      const q = searchQuery.toLowerCase();
      const matchesQ = !q || st.name.toLowerCase().includes(q) || st.email.toLowerCase().includes(q);
      const matchesD = !deptFilter || (st.department || 'Operations') === deptFilter;
      return matchesQ && matchesD;
    });

    const handleAddStaff = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveStaffMember({
        uid: admUid.trim() || undefined,
        name: admName,
        email: admEmail,
        role: admRole,
        department: admDept,
      });
      setShowNewAdmin(false);
      setAdmUid(''); setAdmName(''); setAdmEmail('');
      notify(`${admName} added to Staff Directory.`);
    };

    const handleSaveEditStaff = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingStaff) return;
      await saveAdminRecord(
        'admins',
        editingStaff.id,
        {
          name: editingStaff.name,
          email: editingStaff.email,
          department: editingStaff.department || 'Operations',
          role: editingStaff.role,
          active: editingStaff.active,
        },
        actorRole,
        `Updated Staff ${editingStaff.name}`,
      );
      setEditingStaff(null);
      notify('Employee record updated.');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search staff member..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
            />
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <button type="button" onClick={() => setShowNewAdmin((p) => !p)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Employee
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewAdmin && (
          <form onSubmit={handleAddStaff} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Full Name *" value={admName} onChange={(e) => setAdmName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Contact Email *" value={admEmail} onChange={(e) => setAdmEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={admRole} onChange={(e) => setAdmRole(e.target.value as AdminRole)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input placeholder="Department" value={admDept} onChange={(e) => setAdmDept(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Employee</button>
          </form>
        )}

        {editingStaff && (
          <form onSubmit={handleSaveEditStaff} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Full Name" value={editingStaff.name} onChange={(e) => setEditingStaff({ ...editingStaff, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Department" value={editingStaff.department || ''} onChange={(e) => setEditingStaff({ ...editingStaff, department: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={editingStaff.role} onChange={(e) => setEditingStaff({ ...editingStaff, role: e.target.value as AdminRole })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingStaff(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Employee</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Active Workload</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStaff.map((st) => {
                const projCount = projects.filter((p) => p.consultantName === st.name && p.status !== 'Completed').length;
                const custCount = customers.filter((c) => c.assignedConsultantName === st.name).length;
                const leadCount = leads.filter((l) => l.assignedToName === st.name && l.status !== 'Converted' && l.status !== 'Lost').length;
                return (
                  <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar name={st.name} />
                        <div className="min-w-0">
                          <p className="font-bold text-[#0A224E] truncate">{st.name}</p>
                          <p className="text-slate-500 truncate">{st.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">{st.department || 'Operations'}</td>
                    <td className="py-3 px-4 font-bold">{st.role}</td>
                    <td className="py-3 px-4 font-mono-tabular">
                      <span className="text-[#0A224E] font-bold">{projCount} Projects</span> · {custCount} Clients · {leadCount} Leads
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded font-bold ${st.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {st.active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => setEditingStaff(st)} className="inline-flex items-center gap-1 text-[#1D4ED8] font-bold hover:underline cursor-pointer">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveAdminRecord('admins', st.id, { active: !st.active }, actorRole, st.active ? 'Deactivated Employee' : 'Reactivated Employee');
                          notify(`${st.name} ${st.active ? 'deactivated' : 'reactivated'}.`);
                        }}
                        className="font-bold text-[#EA580C] hover:underline cursor-pointer"
                      >
                        {st.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- ADMIN USERS & RBAC GOVERNANCE ----------------
  if (section === 'admin-users') {
    const handleAddAdmin = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveStaffMember({
        uid: admUid.trim() || undefined,
        name: admName,
        email: admEmail,
        role: admRole,
        department: admDept,
      });
      setShowNewAdmin(false);
      setAdmUid(''); setAdmName(''); setAdmEmail('');
      notify(`${admName} added as ${admRole}.`);
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
          <div>
            <h2 className="text-sm font-extrabold text-[#0A224E]">Admin Team Roster &amp; Role Directory</h2>
            <p className="text-xs text-slate-500">Manage internal team members, departments, and operational role assignments.</p>
          </div>
          <button type="button" onClick={() => setShowNewAdmin((p) => !p)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Team Member
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showNewAdmin && (
          <form onSubmit={handleAddAdmin} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Full Name *" value={admName} onChange={(e) => setAdmName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Contact Email *" value={admEmail} onChange={(e) => setAdmEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={admRole} onChange={(e) => setAdmRole(e.target.value as AdminRole)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input placeholder="Department" value={admDept} onChange={(e) => setAdmDept(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Team Member</button>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Admin User &amp; UID</th>
                <th className="py-3 px-4">Role Assignment</th>
                <th className="py-3 px-4">Active</th>
                <th className="py-3 px-4">Permitted Modules</th>
                <th className="py-3 px-4 text-right">Revoke</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar name={st.name} />
                      <div className="min-w-0">
                        <p className="font-bold text-[#0A224E] truncate">{st.name}</p>
                        <p className="text-slate-500 truncate">{st.email}</p>
                        <p className="text-[10px] font-mono-tabular text-slate-400 truncate">{st.uid}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={st.role}
                      onChange={(e) => saveAdminRecord('admins', st.id, { role: e.target.value }, actorRole, 'Changed Admin Role')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-bold"
                    >
                      {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      checked={st.active}
                      onChange={(e) => saveAdminRecord('admins', st.id, { active: e.target.checked }, actorRole, 'Toggled Admin Active')}
                    />
                  </td>
                  <td className="py-3 px-4 text-slate-500 max-w-xs">
                    {(ROLE_PERMISSIONS[st.role] || []).join(', ')}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => deleteAdminRecord('admins', st.id, actorRole, `Revoked Admin ${st.email}`)}
                      className="text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- SETTINGS ----------------
  if (section === 'settings') {
    const handleExportBackup = () => {
      const backup = {
        exportedAt: new Date().toISOString(),
        cmsConfig,
        packages,
        services,
        manufacturingLines,
        customers,
        leads,
        projects,
        appointments,
        sourcing,
        payments,
        invoices,
        contracts,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stocknsell_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0A224E]">Platform Settings, Integrations &amp; Backups</h2>
            <p className="text-xs text-slate-500">Configure company branding, gateways, tax, language, security, and notifications.</p>
          </div>
          <button type="button" onClick={handleExportBackup} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Download Full JSON Backup
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-bold text-slate-600 block mb-1">Company Legal Name</label>
            <input value={setForm.companyLegalName || ''} onChange={(e) => setSetForm({ ...setForm, companyLegalName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Company Support Email</label>
            <input value={setForm.companyEmail || ''} onChange={(e) => setSetForm({ ...setForm, companyEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Company Phone</label>
            <input value={setForm.companyPhone || ''} onChange={(e) => setSetForm({ ...setForm, companyPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Custom Brand Logo URL</label>
            <input value={setForm.logoUrl || ''} placeholder="https://..." onChange={(e) => setSetForm({ ...setForm, logoUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div className="sm:col-span-2">
            <label className="font-bold text-slate-600 block mb-1">Registered Business Address</label>
            <input value={setForm.companyAddress || ''} onChange={(e) => setSetForm({ ...setForm, companyAddress: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>

          <div>
            <label className="font-bold text-slate-600 block mb-1">Tax Rate (%)</label>
            <input type="number" step="0.1" value={setForm.taxRatePercent} onChange={(e) => setSetForm({ ...setForm, taxRatePercent: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Processing Fee Flat ($)</label>
            <input type="number" step="0.5" value={setForm.processingFeeFlat} onChange={(e) => setSetForm({ ...setForm, processingFeeFlat: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Default Currency</label>
            <select value={setForm.currency} onChange={(e) => setSetForm({ ...setForm, currency: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="CNY">CNY (¥)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Default Language</label>
            <select value={setForm.language || 'English (US)'} onChange={(e) => setSetForm({ ...setForm, language: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="English (US)">English (US)</option>
              <option value="Chinese (Simplified)">Chinese (Simplified)</option>
              <option value="French">French</option>
              <option value="Spanish">Spanish</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-slate-600 block mb-1">Calendly URL</label>
            <input value={setForm.calendlyUrl} onChange={(e) => setSetForm({ ...setForm, calendlyUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Default Zoom Meeting Link</label>
            <input value={setForm.zoomDefaultLink} onChange={(e) => setSetForm({ ...setForm, zoomDefaultLink: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">WhatsApp Business Number</label>
            <input value={setForm.whatsappBusinessNumber} onChange={(e) => setSetForm({ ...setForm, whatsappBusinessNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Email Integration Provider</label>
            <select value={setForm.emailProvider || 'Resend / SendGrid'} onChange={(e) => setSetForm({ ...setForm, emailProvider: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="Resend / SendGrid">Resend / SendGrid</option>
              <option value="Postmark">Postmark</option>
              <option value="Amazon SES">Amazon SES</option>
            </select>
          </div>

          <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.stripeEnabled} onChange={(e) => setSetForm({ ...setForm, stripeEnabled: e.target.checked })} /> Stripe Enabled
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.paypalEnabled} onChange={(e) => setSetForm({ ...setForm, paypalEnabled: e.target.checked })} /> PayPal Enabled
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.achEnabled} onChange={(e) => setSetForm({ ...setForm, achEnabled: e.target.checked })} /> ACH Transfer Enabled
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.notifyNewLead !== false} onChange={(e) => setSetForm({ ...setForm, notifyNewLead: e.target.checked })} /> Alert on New Lead
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.notifyPayment !== false} onChange={(e) => setSetForm({ ...setForm, notifyPayment: e.target.checked })} /> Alert on Payment
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={setForm.notifyAppointment !== false} onChange={(e) => setSetForm({ ...setForm, notifyAppointment: e.target.checked })} /> Alert on Appointment
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await saveAdminRecord(
              'settings',
              'global',
              setForm as unknown as Record<string, unknown>,
              actorRole,
              'Updated System Settings',
            );
            notify('Platform settings saved.');
          }}
          className="px-5 py-2.5 rounded-xl bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
        >
          Save All Settings
        </button>
      </div>
    );
  }

  // ---------------- ACTIVITY LOGS ----------------
  const filteredLogs = activityLogs.filter((log) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      log.actorEmail.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.targetCollection.toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-[#0A224E]">Immutable Admin Activity Audit Logs</h2>
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Filter logs by actor or action..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-3 py-1 rounded border border-slate-300 text-xs w-52"
          />
          <button type="button" onClick={() => exportToCsv('admin_activity_logs', filteredLogs as unknown as Record<string, unknown>[])} className="px-3 py-1 rounded border border-slate-300 text-xs font-bold cursor-pointer">
            Export CSV
          </button>
        </div>
      </div>
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
          <tr>
            <th className="py-3 px-4">Timestamp</th>
            <th className="py-3 px-4">Actor</th>
            <th className="py-3 px-4">Role</th>
            <th className="py-3 px-4">Action</th>
            <th className="py-3 px-4">Target</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filteredLogs.map((log) => (
            <tr key={log.id}>
              <td className="py-2.5 px-4 text-slate-500">{formatTimestamp(log.createdAt)}</td>
              <td className="py-2.5 px-4 font-semibold">{log.actorEmail}</td>
              <td className="py-2.5 px-4">{log.actorRole}</td>
              <td className="py-2.5 px-4 font-bold text-[#0A224E]">{log.action}</td>
              <td className="py-2.5 px-4 font-mono-tabular text-slate-500">{log.targetCollection}/{log.targetId}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
