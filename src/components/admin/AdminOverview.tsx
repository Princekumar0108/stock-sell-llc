import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Database,
  DollarSign,
  Download,
  FilePlus2,
  FileSignature,
  FolderKanban,
  Plus,
  Search,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ensureInitialCatalogSeeded,
  exportToCsv,
  formatTimestamp,
  generateCode,
  saveAdminRecord,
  timestampToMillis,
} from '../../lib/firestoreService.ts';
import type {
  ActivityLog,
  AdminUser,
  Appointment,
  ConsultingPackage,
  ContractRecord,
  Customer,
  InvoiceRecord,
  Lead,
  PaymentRecord,
  Project,
  SourcingRequest,
  SystemSettings,
} from '../../types/platform.ts';
import {
  DonutBreakdownCard,
  HorizontalBreakdownCard,
  MiniSparkline,
  SimpleBarChart,
  SimpleLineChart,
  type ChartDatum,
} from './AdminCharts.tsx';
import type { AdminModuleKey } from './AdminShell.tsx';

export type DateFilterMode = 'today' | '7d' | '30d' | 'month' | 'custom';
type QuickModalMode = 'lead' | 'appointment' | 'invoice' | null;

const LEAD_SOURCES: Lead['source'][] = [
  'Contact Form',
  'Book Consultation',
  'Product Sourcing',
  'Package Inquiry',
  'WhatsApp',
  'Business Opportunity',
  'Manufacturing Line',
];

interface AdminOverviewProps {
  customers: Customer[];
  leads: Lead[];
  projects: Project[];
  payments: PaymentRecord[];
  appointments: Appointment[];
  sourcing: SourcingRequest[];
  invoices?: InvoiceRecord[];
  contracts?: ContractRecord[];
  activityLogs: ActivityLog[];
  staffList?: AdminUser[];
  packages?: ConsultingPackage[];
  settings?: SystemSettings;
  calendlyUrl?: string;
  staffName?: string;
  staffRole?: string;
  onNavigateModule?: (moduleKey: AdminModuleKey) => void;
  onCatalogSeeded: () => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  customers,
  leads,
  projects,
  payments,
  appointments,
  sourcing,
  invoices = [],
  contracts = [],
  activityLogs,
  staffList = [],
  packages = [],
  settings,
  calendlyUrl = '',
  staffName = 'Executive Admin',
  staffRole = 'Super Admin',
  onNavigateModule,
  onCatalogSeeded,
}) => {
  const [dateFilter, setDateFilter] = useState<DateFilterMode>('30d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  // Quick Action Modal States
  const [quickModal, setQuickModal] = useState<QuickModalMode>(null);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{ text: string; target: AdminModuleKey; targetLabel: string } | null>(null);

  // Instant Lead Form
  const [qlName, setQlName] = useState('');
  const [qlEmail, setQlEmail] = useState('');
  const [qlPhone, setQlPhone] = useState('');
  const [qlCountry, setQlCountry] = useState('');
  const [qlSource, setQlSource] = useState<Lead['source']>('WhatsApp');
  const [qlPriority, setQlPriority] = useState<Lead['priority']>('High');
  const [qlAssignee, setQlAssignee] = useState('');
  const [qlFollowUp, setQlFollowUp] = useState('');
  const [qlMessage, setQlMessage] = useState('');

  // Instant Appointment Form
  const [qaName, setQaName] = useState('');
  const [qaEmail, setQaEmail] = useState('');
  const [qaDate, setQaDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return `${tomorrow.toISOString().slice(0, 10)} 10:00 AM`;
  });
  const [qaTz, setQaTz] = useState('EST (UTC-5)');
  const [qaTopic, setQaTopic] = useState('Business & China Sourcing Consultation');
  const [qaConsultant, setQaConsultant] = useState('');
  const [qaLink, setQaLink] = useState(() => settings?.zoomDefaultLink || '');
  const [qaNotes, setQaNotes] = useState('');

  // Instant Invoice Form
  const [qiCustomer, setQiCustomer] = useState('');
  const [qiEmail, setQiEmail] = useState('');
  const [qiPackage, setQiPackage] = useState('Gold Package');
  const [qiSubtotal, setQiSubtotal] = useState<number>(1500);
  const [qiDueDate, setQiDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));

  const inRange = useMemo(() => {
    const now = new Date();
    let startMs = 0;
    let endMs = Date.now() + 86400000;

    if (dateFilter === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      startMs = start.getTime();
    } else if (dateFilter === '7d') {
      startMs = Date.now() - 7 * 86400000;
    } else if (dateFilter === '30d') {
      startMs = Date.now() - 30 * 86400000;
    } else if (dateFilter === 'month') {
      startMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    } else if (dateFilter === 'custom') {
      startMs = customStart ? Date.parse(customStart) : 0;
      endMs = customEnd ? Date.parse(customEnd) + 86400000 : Date.now() + 86400000;
    }

    return (ts: unknown): boolean => {
      const ms = timestampToMillis(ts);
      if (ms === 0) return true;
      return ms >= startMs && ms <= endMs;
    };
  }, [dateFilter, customStart, customEnd]);

  const fCustomers = useMemo(() => customers.filter((c) => inRange(c.createdAt)), [customers, inRange]);
  const fLeads = useMemo(() => leads.filter((l) => inRange(l.createdAt)), [leads, inRange]);
  const fProjects = useMemo(() => projects.filter((p) => inRange(p.createdAt)), [projects, inRange]);
  const fPayments = useMemo(() => payments.filter((p) => inRange(p.createdAt)), [payments, inRange]);
  const fAppointments = useMemo(() => appointments.filter((a) => inRange(a.createdAt)), [appointments, inRange]);
  const fSourcing = useMemo(() => sourcing.filter((s) => inRange(s.createdAt)), [sourcing, inRange]);

  const totalRevenue = fPayments
    .filter((p) => p.status === 'Successful' || p.status === 'Partially Paid')
    .reduce((acc, p) => acc + (p.paidAmount || 0), 0);

  const pendingPayments = fPayments
    .filter((p) => p.status === 'Pending' || p.status === 'Partially Paid')
    .reduce((acc, p) => acc + (p.balanceDue || p.totalAmount || 0), 0);

  const activeProjectsCount = fProjects.filter(
    (p) => p.status !== 'Completed' && p.status !== 'On Hold',
  ).length;
  const completedProjectsCount = fProjects.filter((p) => p.status === 'Completed').length;

  const upcomingAppointmentsCount = fAppointments.filter(
    (a) => a.status === 'Pending' || a.status === 'Confirmed' || a.status === 'Rescheduled',
  ).length;

  const newSourcingCount = fSourcing.filter(
    (s) => s.status === 'New' || s.status === 'Reviewing',
  ).length;

  const convertedLeadsCount = fLeads.filter((l) => l.status === 'Converted').length;
  const conversionRate =
    fLeads.length > 0 ? Math.round((convertedLeadsCount / fLeads.length) * 100) : 0;

  // Collection efficiency ratio for hero gauge
  const totalInvoicedOrPaid = Math.max(1, totalRevenue + pendingPayments);
  const collectionRatio = Math.min(100, Math.round((totalRevenue / totalInvoicedOrPaid) * 100));

  // Lead-to-Project Conversion Funnel
  const conversionFunnel = useMemo(() => {
    const totalInq = leads.length;
    const engaged = leads.filter((l) => ['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Converted'].includes(l.status)).length;
    const proposals = leads.filter((l) => ['Proposal Sent', 'Negotiation', 'Converted'].includes(l.status)).length;
    const won = leads.filter((l) => l.status === 'Converted').length;
    const activeDelivery = projects.filter((p) => p.status !== 'Completed' && p.status !== 'On Hold').length;
    const maxVal = Math.max(1, totalInq, activeDelivery);

    return [
      { stage: 'Total Inquiries', count: totalInq, pct: Math.round((totalInq / maxVal) * 100), color: '#1D4ED8', target: 'leads' as AdminModuleKey },
      { stage: 'Contacted & Qualified', count: engaged, pct: Math.round((engaged / maxVal) * 100), color: '#0284C7', target: 'leads' as AdminModuleKey },
      { stage: 'Proposal & Negotiation', count: proposals, pct: Math.round((proposals / maxVal) * 100), color: '#D97706', target: 'leads' as AdminModuleKey },
      { stage: 'Converted Clients', count: won, pct: Math.round((won / maxVal) * 100), color: '#EA580C', target: 'customers' as AdminModuleKey },
      { stage: 'Active Projects', count: activeDelivery, pct: Math.round((activeDelivery / maxVal) * 100), color: '#16A34A', target: 'projects' as AdminModuleKey },
    ];
  }, [leads, projects]);

  const actionQueue = useMemo(() => {
    const newLeads = leads.filter((l) => l.status === 'New');
    const pendingApts = appointments.filter((a) => a.status === 'Pending');
    const unquotedSourcing = sourcing.filter((s) => s.status === 'New' || s.status === 'Reviewing');
    const unpaidInvoices = invoices.filter((i) => i.status === 'Unpaid' || i.status === 'Partially Paid');
    const unsignedContracts = contracts.filter((c) => c.status === 'Sent' || c.status === 'Draft');

    return [
      {
        title: 'New Incoming Leads',
        count: newLeads.length,
        detail: newLeads.length > 0 ? `${newLeads[0].fullName} (${newLeads[0].source})` : 'All leads triaged',
        target: 'leads' as AdminModuleKey,
        urgent: newLeads.length > 0,
      },
      {
        title: 'Pending Consultations',
        count: pendingApts.length,
        detail: pendingApts.length > 0 ? `Next: ${pendingApts[0].customerName}` : 'Calendar up to date',
        target: 'appointments' as AdminModuleKey,
        urgent: pendingApts.length > 0,
      },
      {
        title: 'Sourcing to Quote',
        count: unquotedSourcing.length,
        detail: unquotedSourcing.length > 0 ? `${unquotedSourcing[0].requestCode} · ${unquotedSourcing[0].productName}` : 'No unquoted sourcing',
        target: 'sourcing' as AdminModuleKey,
        urgent: unquotedSourcing.length > 0,
      },
      {
        title: 'Outstanding Invoices',
        count: unpaidInvoices.length,
        detail:
          unpaidInvoices.length > 0
            ? `$${unpaidInvoices.reduce((a, i) => a + Math.max(0, (i.totalAmount || 0) - (i.paidAmount || 0)), 0).toLocaleString()} receivable`
            : 'All invoices settled',
        target: 'invoices' as AdminModuleKey,
        urgent: unpaidInvoices.length > 0,
      },
      {
        title: 'Pending Agreements',
        count: unsignedContracts.length,
        detail: unsignedContracts.length > 0 ? `${unsignedContracts[0].contractNumber} awaiting signature` : 'All sent contracts signed',
        target: 'contracts' as AdminModuleKey,
        urgent: false,
      },
    ];
  }, [leads, appointments, sourcing, invoices, contracts]);

  const monthlyRevenueData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fPayments
      .filter((p) => p.status === 'Successful' || p.status === 'Partially Paid')
      .forEach((p) => {
        const ms = timestampToMillis(p.createdAt) || Date.now();
        const label = new Date(ms).toLocaleDateString('en-US', { month: 'short' });
        map.set(label, (map.get(label) || 0) + (p.paidAmount || 0));
      });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value, color: '#1D4ED8' }));
  }, [fPayments]);

  const weeklyLeadsData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fLeads.forEach((l) => {
      const ms = timestampToMillis(l.createdAt) || Date.now();
      const label = new Date(ms).toLocaleDateString('en-US', { weekday: 'short' });
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value, color: '#EA580C' }));
  }, [fLeads]);

  const packageSalesData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fPayments
      .filter((p) => p.status !== 'Failed' && p.status !== 'Refunded')
      .forEach((p) => {
        const name = p.packageName || 'Custom';
        map.set(name, (map.get(name) || 0) + (p.paidAmount || 0));
      });
    const colors = ['#1D4ED8', '#EA580C', '#0A224E', '#D97706'];
    return Array.from(map.entries()).map(([label, value], i) => ({
      label,
      value,
      color: colors[i % colors.length],
    }));
  }, [fPayments]);

  const customerGrowthData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fCustomers.forEach((c) => {
      const ms = timestampToMillis(c.createdAt) || Date.now();
      const label = new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).slice(-7).map(([label, value]) => ({ label, value }));
  }, [fCustomers]);

  const projectStatusData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fProjects.forEach((p) => {
      map.set(p.status, (map.get(p.status) || 0) + 1);
    });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value, color: '#0284C7' }));
  }, [fProjects]);

  const paymentAnalyticsData: ChartDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    fPayments.forEach((p) => {
      map.set(p.status, (map.get(p.status) || 0) + 1);
    });
    const colorMap: Record<string, string> = {
      Successful: '#16A34A',
      'Partially Paid': '#D97706',
      Pending: '#0284C7',
      Failed: '#DC2626',
      Refunded: '#64748B',
    };
    return Array.from(map.entries()).map(([label, value]) => ({
      label,
      value,
      color: colorMap[label] || '#1D4ED8',
    }));
  }, [fPayments]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setSeedMessage('');
    try {
      const didSeed = await ensureInitialCatalogSeeded();
      setSeedMessage(
        didSeed
          ? 'Default packages, services, manufacturing lines, translation rates, and CMS config initialized in Firestore.'
          : 'Live website catalog is already initialized in Firestore.',
      );
      onCatalogSeeded();
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'Unable to initialize catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportExecutiveSnapshot = () => {
    exportToCsv('stocknsell_executive_summary', [
      {
        periodFilter: dateFilter,
        generatedAt: new Date().toISOString(),
        totalCustomers: fCustomers.length,
        totalLeads: fLeads.length,
        convertedLeads: convertedLeadsCount,
        conversionRatePercent: conversionRate,
        activeProjects: activeProjectsCount,
        completedProjects: completedProjectsCount,
        totalRevenueUSD: totalRevenue,
        pendingPaymentsUSD: pendingPayments,
        upcomingAppointments: upcomingAppointmentsCount,
        newSourcingRequests: newSourcingCount,
      },
    ]);
  };

  const kpis = [
    {
      label: 'Total Customers',
      value: fCustomers.length.toLocaleString(),
      subtext: `${customers.filter((c) => c.status === 'Active').length} active accounts`,
      target: 'customers' as AdminModuleKey,
      icon: <Users className="w-4 h-4 text-[#0A224E] admin-dark:text-blue-300" />,
      tint: 'bg-blue-50 admin-dark:bg-blue-950/60',
      spark: [2, 3, 4, 4, 6, Math.max(2, fCustomers.length)],
      sparkColor: '#1D4ED8',
    },
    {
      label: 'Total Leads',
      value: fLeads.length.toLocaleString(),
      subtext: `${leads.filter((l) => l.status === 'New').length} awaiting outreach`,
      target: 'leads' as AdminModuleKey,
      icon: <UserPlus className="w-4 h-4 text-[#EA580C]" />,
      tint: 'bg-orange-50 admin-dark:bg-orange-950/50',
      spark: [3, 5, 4, 7, 6, Math.max(2, fLeads.length)],
      sparkColor: '#EA580C',
    },
    {
      label: 'Active Projects',
      value: activeProjectsCount.toLocaleString(),
      subtext: `${completedProjectsCount} delivered in period`,
      target: 'projects' as AdminModuleKey,
      icon: <FolderKanban className="w-4 h-4 text-[#1D4ED8] admin-dark:text-indigo-300" />,
      tint: 'bg-indigo-50 admin-dark:bg-indigo-950/50',
      spark: [1, 2, 2, 3, 4, Math.max(1, activeProjectsCount)],
      sparkColor: '#4F46E5',
    },
    {
      label: 'Total Revenue',
      value: `$${totalRevenue.toLocaleString()}`,
      subtext: `${fPayments.filter((p) => p.status === 'Successful').length} settled payments`,
      target: 'payments' as AdminModuleKey,
      icon: <DollarSign className="w-4 h-4 text-emerald-700 admin-dark:text-emerald-400" />,
      tint: 'bg-emerald-50 admin-dark:bg-emerald-950/50',
      spark: [500, 1200, 1500, 2200, 2800, Math.max(500, totalRevenue)],
      sparkColor: '#16A34A',
    },
    {
      label: 'Pending Payments',
      value: `$${pendingPayments.toLocaleString()}`,
      subtext: `${fPayments.filter((p) => p.status === 'Pending' || p.status === 'Partially Paid').length} balances open`,
      target: 'invoices' as AdminModuleKey,
      icon: <DollarSign className="w-4 h-4 text-amber-700 admin-dark:text-amber-400" />,
      tint: 'bg-amber-50 admin-dark:bg-amber-950/50',
      spark: [400, 750, 500, 900, 650, Math.max(100, pendingPayments)],
      sparkColor: '#D97706',
    },
    {
      label: 'Upcoming Appointments',
      value: upcomingAppointmentsCount.toLocaleString(),
      subtext: `${appointments.filter((a) => a.status === 'Pending').length} unconfirmed`,
      target: 'appointments' as AdminModuleKey,
      icon: <Calendar className="w-4 h-4 text-[#0284C7]" />,
      tint: 'bg-sky-50 admin-dark:bg-sky-950/50',
      spark: [1, 3, 2, 4, 3, Math.max(1, upcomingAppointmentsCount)],
      sparkColor: '#0284C7',
    },
    {
      label: 'New Sourcing Requests',
      value: newSourcingCount.toLocaleString(),
      subtext: `${fSourcing.length} total sourcing briefs`,
      target: 'sourcing' as AdminModuleKey,
      icon: <Search className="w-4 h-4 text-[#EA580C]" />,
      tint: 'bg-orange-50 admin-dark:bg-orange-950/50',
      spark: [1, 2, 3, 2, 4, Math.max(1, newSourcingCount)],
      sparkColor: '#EA580C',
    },
    {
      label: 'Conversion Rate',
      value: `${conversionRate}%`,
      subtext: `${convertedLeadsCount} converted of ${fLeads.length} leads`,
      target: 'analytics' as AdminModuleKey,
      icon: <TrendingUp className="w-4 h-4 text-emerald-700 admin-dark:text-emerald-400" />,
      tint: 'bg-emerald-50 admin-dark:bg-emerald-950/50',
      spark: [12, 18, 22, 20, 26, Math.max(10, conversionRate)],
      sparkColor: '#16A34A',
    },
  ];

  const todayDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const gaugeRadius = 34;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeDash = (collectionRatio / 100) * gaugeCirc;

  const invoiceTaxPreview = Number(((qiSubtotal * (settings?.taxRatePercent || 0)) / 100).toFixed(2));
  const invoiceFeePreview = Number((settings?.processingFeeFlat || 0).toFixed(2));
  const invoiceTotalPreview = Number((qiSubtotal + invoiceTaxPreview + invoiceFeePreview).toFixed(2));

  const openQuickModal = (mode: QuickModalMode) => {
    setQuickFeedback(null);
    if (mode === 'appointment' && !qaLink && settings?.zoomDefaultLink) {
      setQaLink(settings.zoomDefaultLink);
    }
    setQuickModal(mode);
  };

  const handleQuickLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickSaving(true);
    try {
      await saveAdminRecord(
        'leads',
        null,
        {
          fullName: qlName.trim(),
          email: qlEmail.trim(),
          phone: qlPhone.trim(),
          country: qlCountry.trim(),
          source: qlSource,
          priority: qlPriority,
          assignedToName: qlAssignee,
          followUpDate: qlFollowUp,
          message: qlMessage.trim(),
          status: 'New',
        },
        staffRole,
        'Quick Created Lead from Dashboard',
      );
      setQuickFeedback({
        text: `Lead "${qlName.trim()}" added to the CRM pipeline.`,
        target: 'leads',
        targetLabel: 'Open Leads CRM',
      });
      setQlName('');
      setQlEmail('');
      setQlPhone('');
      setQlCountry('');
      setQlMessage('');
      setQlFollowUp('');
      setQuickModal(null);
    } finally {
      setQuickSaving(false);
    }
  };

  const handleQuickAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickSaving(true);
    try {
      await saveAdminRecord(
        'appointments',
        null,
        {
          customerName: qaName.trim(),
          customerEmail: qaEmail.trim(),
          scheduledAt: qaDate.trim(),
          timezone: qaTz.trim(),
          topic: qaTopic.trim(),
          consultantName: qaConsultant,
          meetingLink: qaLink.trim(),
          notes: qaNotes.trim(),
          calendlyEventUrl: calendlyUrl,
          status: 'Confirmed',
        },
        staffRole,
        'Quick Scheduled Appointment from Dashboard',
      );
      setQuickFeedback({
        text: `Consultation scheduled for "${qaName.trim()}" (${qaDate.trim()}).`,
        target: 'appointments',
        targetLabel: 'Open Appointments',
      });
      setQaName('');
      setQaEmail('');
      setQaNotes('');
      setQuickModal(null);
    } finally {
      setQuickSaving(false);
    }
  };

  const handleQuickInvoiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickSaving(true);
    try {
      const invNo = generateCode('INV');
      await saveAdminRecord(
        'invoices',
        null,
        {
          invoiceNumber: invNo,
          customerName: qiCustomer.trim(),
          customerEmail: qiEmail.trim(),
          packageName: qiPackage.trim(),
          subtotal: qiSubtotal,
          taxAmount: invoiceTaxPreview,
          feeAmount: invoiceFeePreview,
          totalAmount: invoiceTotalPreview,
          paidAmount: 0,
          status: 'Unpaid',
          dueDate: qiDueDate,
        },
        staffRole,
        'Quick Generated Invoice from Dashboard',
      );
      setQuickFeedback({
        text: `Invoice ${invNo} ($${invoiceTotalPreview.toLocaleString()}) generated for "${qiCustomer.trim()}".`,
        target: 'invoices',
        targetLabel: 'Open Invoices',
      });
      setQiCustomer('');
      setQiEmail('');
      setQuickModal(null);
    } finally {
      setQuickSaving(false);
    }
  };

  const quickActionCards = [
    {
      key: 'lead' as const,
      title: 'Instant Lead Creation',
      subtitle: 'Capture a prospect straight into CRM',
      stat: `${leads.filter((l) => l.status === 'New').length} new in queue`,
      cta: 'New Lead',
      icon: <UserPlus className="w-4 h-4 text-[#EA580C]" />,
      accentBg: 'bg-orange-50 admin-dark:bg-orange-950/50 border-orange-200/70 admin-dark:border-orange-800/50',
      ctaColor: 'text-[#EA580C]',
    },
    {
      key: 'appointment' as const,
      title: 'Schedule Appointment',
      subtitle: 'Book & confirm a client consultation',
      stat: `${upcomingAppointmentsCount} upcoming sessions`,
      cta: 'Book Session',
      icon: <CalendarPlus className="w-4 h-4 text-[#1D4ED8] admin-dark:text-blue-400" />,
      accentBg: 'bg-blue-50 admin-dark:bg-blue-950/50 border-blue-200/70 admin-dark:border-blue-800/50',
      ctaColor: 'text-[#1D4ED8] admin-dark:text-blue-400',
    },
    {
      key: 'invoice' as const,
      title: 'Generate Invoice',
      subtitle: 'Issue a billed statement with tax & fee',
      stat: `${invoices.filter((i) => i.status === 'Unpaid' || i.status === 'Partially Paid').length} open receivables`,
      cta: 'Create Invoice',
      icon: <FilePlus2 className="w-4 h-4 text-emerald-700 admin-dark:text-emerald-400" />,
      accentBg: 'bg-emerald-50 admin-dark:bg-emerald-950/50 border-emerald-200/70 admin-dark:border-emerald-800/50',
      ctaColor: 'text-emerald-700 admin-dark:text-emerald-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Welcome Hero with Trade Corridor Graphic & Collection Ring */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#050E26] via-[#091D4A] to-[#133888] rounded-2xl p-6 text-white shadow-[0_14px_34px_-14px_rgba(6,19,51,0.55)] ring-1 ring-white/15">
        {/* Subtle Decorative Global Trade Arc SVG */}
        <svg
          viewBox="0 0 600 220"
          className="absolute right-0 top-0 h-full w-auto opacity-25 pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="480" cy="110" r="140" fill="none" stroke="#60A5FA" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="480" cy="110" r="90" fill="none" stroke="#93C5FD" strokeWidth="1" />
          <path d="M120 190 Q 320 40 540 90" fill="none" stroke="#FBBF24" strokeWidth="2" />
          <circle cx="540" cy="90" r="5" fill="#EA580C" />
        </svg>

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-blue-200/90">
              {todayDisplay} · {staffRole}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome back, {staffName}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              Live command overview across international consulting, China factory sourcing, supplier verification, and trade billing.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => openQuickModal('lead')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#F97316] hover:from-[#C2410C] hover:to-[#EA580C] text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-md ring-1 ring-white/15"
              >
                <Plus className="w-3.5 h-3.5" /> New Lead
              </button>
              <button
                type="button"
                onClick={() => openQuickModal('appointment')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/14 hover:bg-white/24 backdrop-blur-md border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#FBBF24]" /> Schedule Call
              </button>
              <button
                type="button"
                onClick={() => openQuickModal('invoice')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/14 hover:bg-white/24 backdrop-blur-md border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-emerald-300" /> Generate Invoice
              </button>
              <button
                type="button"
                onClick={handleExportExecutiveSnapshot}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={handleSeedCatalog}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-blue-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? 'Syncing...' : 'Sync Default Catalog'}</span>
              </button>
            </div>
          </div>

          {/* Collection Efficiency Ring Summary */}
          <div className="flex items-center gap-4 bg-white/[0.09] backdrop-blur-xl border border-white/20 ring-1 ring-white/10 rounded-2xl px-5 py-4 shrink-0 shadow-xl">
            <div className="relative w-20 h-20 shrink-0">
              <svg viewBox="0 0 88 88" className="w-20 h-20 -rotate-90">
                <circle cx="44" cy="44" r={gaugeRadius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
                <circle
                  cx="44"
                  cy="44"
                  r={gaugeRadius}
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${gaugeDash} ${gaugeCirc}`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center font-mono-tabular text-sm font-extrabold text-white">
                {collectionRatio}%
              </div>
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-blue-100">Revenue Collection Rate</p>
              <p className="text-lg font-extrabold font-mono-tabular text-white">
                ${totalRevenue.toLocaleString()}
              </p>
              <p className="text-[11px] text-blue-200 font-mono-tabular">
                ${pendingPayments.toLocaleString()} pending balance
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Top-Bar Quick Action Shortcut Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {quickActionCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => openQuickModal(card.key)}
            className="text-left bg-white/85 admin-dark:bg-[#0D1832]/80 backdrop-blur-md rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/60 hover:border-[#EA580C]/60 admin-dark:hover:border-[#EA580C]/60 p-4 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(10,34,78,0.03),0_10px_26px_-16px_rgba(10,34,78,0.12)] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-150 cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-11 h-11 rounded-xl border ${card.accentBg} flex items-center justify-center shrink-0`}>
                {card.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0A224E] admin-dark:text-white truncate">{card.title}</p>
                <p className="text-xs text-slate-500 admin-dark:text-slate-400 truncate">{card.subtitle}</p>
                <p className="text-[11px] font-mono-tabular font-semibold text-slate-500 admin-dark:text-slate-400 mt-0.5">
                  {card.stat}
                </p>
              </div>
            </div>
            <div className={`inline-flex items-center gap-1 text-xs font-extrabold ${card.ctaColor} shrink-0`}>
              <span>{card.cta}</span>
              <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </button>
        ))}
      </div>

      {quickFeedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 admin-dark:bg-emerald-950/60 border border-emerald-200 admin-dark:border-emerald-800 text-xs font-semibold text-emerald-900 admin-dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 admin-dark:text-emerald-400 shrink-0" />
            <span>{quickFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigateModule?.(quickFeedback.target)}
            className="inline-flex items-center gap-1 font-extrabold text-emerald-800 admin-dark:text-emerald-300 hover:underline cursor-pointer"
          >
            <span>{quickFeedback.targetLabel}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Period Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/85 admin-dark:bg-[#0D1832]/80 backdrop-blur-md px-4 py-3 rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/60 shadow-[0_1px_2px_rgba(10,34,78,0.03),0_10px_26px_-16px_rgba(10,34,78,0.12)] transition-colors">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['today', 'Today'],
              ['7d', 'Last 7 Days'],
              ['30d', 'Last 30 Days'],
              ['month', 'This Month'],
              ['custom', 'Custom Range'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDateFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                dateFilter === id
                  ? 'bg-[#0A224E] admin-dark:bg-[#EA580C] text-white'
                  : 'bg-slate-100 admin-dark:bg-slate-800 text-slate-600 admin-dark:text-slate-300 hover:bg-slate-200 admin-dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
          {dateFilter === 'custom' && (
            <div className="flex items-center gap-2 ml-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 admin-dark:border-slate-700 admin-dark:bg-slate-800 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 admin-dark:border-slate-700 admin-dark:bg-slate-800 text-xs"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 admin-dark:text-slate-400">
          <span>Active Invoices: <strong className="font-mono-tabular text-[#0A224E] admin-dark:text-white">{invoices.length}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Contracts: <strong className="font-mono-tabular text-[#0A224E] admin-dark:text-white">{contracts.length}</strong></span>
        </div>
      </div>

      {seedMessage && (
        <div className="p-3.5 rounded-xl bg-blue-50 admin-dark:bg-blue-950/60 border border-blue-200 admin-dark:border-blue-800 text-xs font-semibold text-[#0A224E] admin-dark:text-blue-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-blue-700 admin-dark:text-blue-300" />
          <span>{seedMessage}</span>
        </div>
      )}

      {/* 8 Interactive KPI Cards with Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigateModule?.(k.target)}
            className="text-left bg-white/85 admin-dark:bg-[#0D1832]/80 backdrop-blur-md rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/60 hover:border-[#0A224E]/45 admin-dark:hover:border-slate-500 p-4 flex flex-col justify-between gap-3 transition-all duration-150 hover:-translate-y-0.5 shadow-[0_1px_2px_rgba(10,34,78,0.03),0_10px_26px_-16px_rgba(10,34,78,0.12)] hover:shadow-lg cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <div>
                <p className="text-xs font-semibold text-slate-500 admin-dark:text-slate-400">{k.label}</p>
                <p className="text-2xl font-extrabold text-[#0A224E] admin-dark:text-white tabular-nums mt-1">{k.value}</p>
              </div>
              <div className={`p-2.5 rounded-lg ${k.tint}`}>{k.icon}</div>
            </div>
            <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100 admin-dark:border-slate-800 w-full">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-[11px] text-slate-500 admin-dark:text-slate-400 truncate">{k.subtext}</span>
                <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-[#EA580C] shrink-0 transition-colors" />
              </div>
              <MiniSparkline values={k.spark} color={k.sparkColor} />
            </div>
          </button>
        ))}
      </div>

      {/* Conversion Funnel + Operational Action Queue Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Conversion Funnel */}
        <div className="xl:col-span-5 bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] p-5 space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0A224E] admin-dark:text-white">Pipeline Conversion Funnel</h2>
              <p className="text-xs text-slate-500 admin-dark:text-slate-400">Inquiries progressing to active trade projects</p>
            </div>
            <span className="font-mono-tabular text-xs font-extrabold text-[#EA580C]">{conversionRate}% Win</span>
          </div>
          <div className="space-y-3">
            {conversionFunnel.map((row) => (
              <button
                key={row.stage}
                type="button"
                onClick={() => onNavigateModule?.(row.target)}
                className="w-full text-left space-y-1.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 admin-dark:text-slate-300 group-hover:text-[#0A224E] admin-dark:group-hover:text-white">
                    {row.stage}
                  </span>
                  <span className="font-mono-tabular font-bold text-[#0A224E] admin-dark:text-slate-100">
                    {row.count}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 admin-dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(4, row.pct)}%`, backgroundColor: row.color }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Operational Action Queue */}
        <div className="xl:col-span-7 bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] p-5 space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0A224E] admin-dark:text-white">Operational Action Queue</h2>
              <p className="text-xs text-slate-500 admin-dark:text-slate-400">Live items across your desks requiring review or follow-up</p>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-slate-500 admin-dark:text-slate-400">
              {actionQueue.reduce((acc, item) => acc + item.count, 0)} open items
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {actionQueue.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onNavigateModule?.(item.target)}
                className="text-left p-3.5 rounded-xl border border-slate-200 admin-dark:border-slate-800 hover:border-[#EA580C]/60 bg-slate-50/70 admin-dark:bg-slate-800/60 hover:bg-white admin-dark:hover:bg-slate-800 transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0A224E] admin-dark:text-slate-100 truncate">{item.title}</span>
                  <span
                    className={`font-mono-tabular text-sm font-extrabold ${
                      item.count > 0 ? (item.urgent ? 'text-[#EA580C]' : 'text-[#0A224E] admin-dark:text-blue-300') : 'text-emerald-700 admin-dark:text-emerald-400'
                    }`}
                  >
                    {item.count}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 truncate">{item.detail}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 6 Executive Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SimpleBarChart title="Monthly Revenue" data={monthlyRevenueData} prefix="$" accentColor="#1D4ED8" />
        <SimpleBarChart title="Weekly Leads" data={weeklyLeadsData} accentColor="#EA580C" />
        <DonutBreakdownCard title="Package Revenue Mix" data={packageSalesData} prefix="$" />
        <SimpleLineChart title="Customer Growth" data={customerGrowthData} strokeColor="#1D4ED8" />
        <HorizontalBreakdownCard title="Project Status" data={projectStatusData} />
        <DonutBreakdownCard title="Payment Analytics" data={paymentAnalyticsData} />
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] p-5 space-y-3 transition-colors">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-white">Recent Registrations &amp; Purchases</h3>
            <button
              type="button"
              onClick={() => onNavigateModule?.('customers')}
              className="text-xs font-bold text-[#1D4ED8] admin-dark:text-blue-400 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {fCustomers.length === 0 && fPayments.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No recent registrations or package purchases.</p>
          ) : (
            <div className="divide-y divide-slate-100 admin-dark:divide-slate-800 text-xs">
              {fCustomers.slice(0, 4).map((c) => (
                <div key={c.id} className="flex justify-between items-center py-2.5 gap-2">
                  <span className="font-semibold text-slate-800 admin-dark:text-slate-200 truncate">{c.fullName} · {c.country}</span>
                  <span className="text-slate-500 admin-dark:text-slate-400 font-medium shrink-0">{c.selectedPackage || 'Registered'}</span>
                </div>
              ))}
              {fPayments.slice(0, 4).map((p) => (
                <div key={p.id} className="flex justify-between items-center py-2.5 gap-2">
                  <span className="text-slate-700 admin-dark:text-slate-300 truncate">{p.customerName} · {p.packageName}</span>
                  <span className="font-mono-tabular font-bold text-emerald-700 admin-dark:text-emerald-400 shrink-0">${(p.paidAmount || 0).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white/82 admin-dark:bg-[#0B1632]/78 backdrop-blur-xl rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_30px_-16px_rgba(10,34,78,0.15)] p-5 space-y-3 transition-colors">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-white">Inquiries, Sourcing &amp; Consultations</h3>
            <button
              type="button"
              onClick={() => onNavigateModule?.('leads')}
              className="text-xs font-bold text-[#1D4ED8] admin-dark:text-blue-400 hover:underline cursor-pointer"
            >
              Open CRM
            </button>
          </div>
          {fLeads.length === 0 && fSourcing.length === 0 && fAppointments.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No recent inquiries or sourcing requests.</p>
          ) : (
            <div className="divide-y divide-slate-100 admin-dark:divide-slate-800 text-xs">
              {fLeads.slice(0, 3).map((l) => (
                <div key={l.id} className="flex justify-between items-center py-2.5 gap-2">
                  <span className="font-semibold text-slate-800 admin-dark:text-slate-200 truncate">{l.fullName} · {l.source}</span>
                  <span className="text-[#EA580C] font-bold shrink-0">{l.status}</span>
                </div>
              ))}
              {fSourcing.slice(0, 3).map((s) => (
                <div key={s.id} className="flex justify-between items-center py-2.5 gap-2">
                  <span className="text-slate-700 admin-dark:text-slate-300 truncate">{s.requestCode} · {s.productName}</span>
                  <span className="text-[#0A224E] admin-dark:text-blue-300 font-bold shrink-0">{s.status}</span>
                </div>
              ))}
              {fAppointments.slice(0, 2).map((a) => (
                <div key={a.id} className="flex justify-between items-center py-2.5 gap-2">
                  <span className="text-slate-700 admin-dark:text-slate-300 truncate">{a.customerName} · {a.scheduledAt}</span>
                  <span className="text-emerald-700 admin-dark:text-emerald-400 font-bold shrink-0">{a.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white/85 admin-dark:bg-[#0D1832]/80 backdrop-blur-md rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/60 shadow-[0_1px_2px_rgba(10,34,78,0.03),0_10px_26px_-16px_rgba(10,34,78,0.12)] p-5 space-y-3 transition-colors">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0A224E] admin-dark:text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4" /> Recent Admin Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigateModule?.('activity-logs')}
              className="text-xs font-bold text-[#1D4ED8] admin-dark:text-blue-400 hover:underline cursor-pointer"
            >
              Audit Trail
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No administrative activities logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 admin-dark:divide-slate-800 text-xs">
              {activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-slate-800 admin-dark:text-slate-200 truncate">{log.action}</span>
                    <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                      {formatTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 admin-dark:text-slate-400 truncate mt-0.5">
                    {log.actorEmail} · {log.actorRole}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Shortcuts Footer Strip */}
      <div className="bg-white/85 admin-dark:bg-[#0D1832]/80 backdrop-blur-md rounded-2xl border border-slate-200/80 admin-dark:border-slate-700/60 shadow-[0_1px_2px_rgba(10,34,78,0.03),0_10px_26px_-16px_rgba(10,34,78,0.12)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors">
        <span className="text-xs font-semibold text-slate-600 admin-dark:text-slate-300 flex items-center gap-1.5">
          <FileSignature className="w-4 h-4 text-[#0A224E] admin-dark:text-blue-300" /> Direct Desk Shortcuts
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['sourcing', 'Product Sourcing'],
              ['suppliers', 'Supplier Verification'],
              ['translation', 'Chinese Translation'],
              ['invoices', 'Invoices & Receipts'],
              ['cms', 'Website CMS'],
              ['analytics', 'Analytics & Exports'],
            ] as [AdminModuleKey, string][]
          ).map(([mod, label]) => (
            <button
              key={mod}
              type="button"
              onClick={() => onNavigateModule?.(mod)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 admin-dark:border-slate-700 hover:border-[#0A224E] admin-dark:hover:border-slate-500 hover:bg-slate-50 admin-dark:hover:bg-slate-800 text-xs font-semibold text-[#0A224E] admin-dark:text-slate-200 transition-colors cursor-pointer"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Action Creation Modal */}
      {quickModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQuickModal(null)}
        >
          <div
            className="w-full max-w-xl bg-white/95 admin-dark:bg-[#0D1832]/95 backdrop-blur-2xl rounded-2xl border border-slate-200/90 admin-dark:border-slate-700/80 shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200/80 admin-dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {quickModal === 'lead' && <UserPlus className="w-4 h-4 text-[#EA580C]" />}
                {quickModal === 'appointment' && <CalendarPlus className="w-4 h-4 text-[#1D4ED8] admin-dark:text-blue-400" />}
                {quickModal === 'invoice' && <FilePlus2 className="w-4 h-4 text-emerald-700 admin-dark:text-emerald-400" />}
                <div>
                  <h3 className="text-sm font-extrabold text-[#0A224E] admin-dark:text-white">
                    {quickModal === 'lead'
                      ? 'Instant Lead Creation'
                      : quickModal === 'appointment'
                        ? 'Schedule Client Appointment'
                        : 'Generate Client Invoice'}
                  </h3>
                  <p className="text-[11px] text-slate-500 admin-dark:text-slate-400">
                    Saves directly to live Firestore records and activity logs.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 admin-dark:hover:text-white hover:bg-slate-100 admin-dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {quickModal === 'lead' && (
              <form onSubmit={handleQuickLeadSubmit} className="p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Full Name *</label>
                    <input
                      required
                      placeholder="e.g. Jean-Pierre Kabongo"
                      value={qlName}
                      onChange={(e) => setQlName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      placeholder="client@company.com"
                      value={qlEmail}
                      onChange={(e) => setQlEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Phone / WhatsApp</label>
                    <input
                      placeholder="+243 81 000 0000"
                      value={qlPhone}
                      onChange={(e) => setQlPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Country</label>
                    <input
                      placeholder="DR Congo / Nigeria / USA"
                      value={qlCountry}
                      onChange={(e) => setQlCountry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Lead Source</label>
                    <select
                      value={qlSource}
                      onChange={(e) => setQlSource(e.target.value as Lead['source'])}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    >
                      {LEAD_SOURCES.map((src) => <option key={src} value={src}>{src}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Priority</label>
                    <select
                      value={qlPriority}
                      onChange={(e) => setQlPriority(e.target.value as Lead['priority'])}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Assign Rep</label>
                    <select
                      value={qlAssignee}
                      onChange={(e) => setQlAssignee(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    >
                      <option value="">Unassigned</option>
                      {staffList.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.role})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Follow-Up Date</label>
                    <input
                      type="date"
                      value={qlFollowUp}
                      onChange={(e) => setQlFollowUp(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Inquiry / Sourcing Brief</label>
                  <textarea
                    rows={2}
                    placeholder="Interested in Gold Package + brick production line quote..."
                    value={qlMessage}
                    onChange={(e) => setQlMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickModal(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 text-slate-700 admin-dark:text-slate-300 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#F97316] text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    {quickSaving ? 'Saving...' : 'Create Lead'}
                  </button>
                </div>
              </form>
            )}

            {quickModal === 'appointment' && (
              <form onSubmit={handleQuickAppointmentSubmit} className="p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Client Name *</label>
                    <input
                      required
                      placeholder="Client full name"
                      value={qaName}
                      onChange={(e) => setQaName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Client Email *</label>
                    <input
                      required
                      type="email"
                      placeholder="client@company.com"
                      value={qaEmail}
                      onChange={(e) => setQaEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Date &amp; Time *</label>
                    <input
                      required
                      placeholder="e.g. 2026-12-15 10:00 AM"
                      value={qaDate}
                      onChange={(e) => setQaDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Timezone *</label>
                    <input
                      required
                      placeholder="EST (UTC-5)"
                      value={qaTz}
                      onChange={(e) => setQaTz(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Consultation Topic *</label>
                    <input
                      required
                      value={qaTopic}
                      onChange={(e) => setQaTopic(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Assign Consultant</label>
                    <select
                      value={qaConsultant}
                      onChange={(e) => setQaConsultant(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    >
                      <option value="">Auto-assign</option>
                      {staffList.map((s) => <option key={s.id} value={s.name}>{s.name} ({s.role})</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Zoom / Meeting Link</label>
                  <input
                    placeholder="https://zoom.us/j/..."
                    value={qaLink}
                    onChange={(e) => setQaLink(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Agenda Notes</label>
                  <textarea
                    rows={2}
                    placeholder="Agenda items or China supplier shortlist review..."
                    value={qaNotes}
                    onChange={(e) => setQaNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickModal(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 text-slate-700 admin-dark:text-slate-300 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="px-5 py-2 rounded-lg bg-[#0A224E] hover:bg-[#123675] text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    {quickSaving ? 'Scheduling...' : 'Confirm Appointment'}
                  </button>
                </div>
              </form>
            )}

            {quickModal === 'invoice' && (
              <form onSubmit={handleQuickInvoiceSubmit} className="p-5 space-y-3">
                {customers.length > 0 && (
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Quick-Fill Existing Customer (optional)</label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const match = customers.find((c) => c.id === e.target.value);
                        if (match) {
                          setQiCustomer(match.fullName);
                          setQiEmail(match.email);
                          if (match.selectedPackage) setQiPackage(match.selectedPackage);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    >
                      <option value="">Select customer to auto-fill...</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.fullName} ({c.email})</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Client Name *</label>
                    <input
                      required
                      placeholder="Client or Company Name"
                      value={qiCustomer}
                      onChange={(e) => setQiCustomer(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Client Email *</label>
                    <input
                      required
                      type="email"
                      placeholder="billing@company.com"
                      value={qiEmail}
                      onChange={(e) => setQiEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Package / Service Line Item *</label>
                    <div className="flex flex-wrap gap-2 mb-1.5">
                      {packages.filter((p) => p.active).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setQiPackage(`${p.name} — ${p.subtitle}`);
                            setQiSubtotal(p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.price);
                          }}
                          className="px-2.5 py-1 rounded-md border border-slate-200 admin-dark:border-slate-700 hover:border-[#EA580C] text-[11px] font-semibold text-[#0A224E] admin-dark:text-slate-200 cursor-pointer"
                        >
                          {p.name} (${(p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.price).toLocaleString()})
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      value={qiPackage}
                      onChange={(e) => setQiPackage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Subtotal USD *</label>
                    <input
                      required
                      type="number"
                      min={1}
                      step="0.01"
                      value={qiSubtotal}
                      onChange={(e) => setQiSubtotal(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white font-mono-tabular font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 admin-dark:text-slate-300 mb-1">Due Date *</label>
                    <input
                      required
                      type="date"
                      value={qiDueDate}
                      onChange={(e) => setQiDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 bg-white admin-dark:bg-slate-900 text-slate-900 admin-dark:text-white"
                    />
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 admin-dark:bg-slate-800/70 border border-slate-200 admin-dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                  <span className="text-slate-600 admin-dark:text-slate-300">
                    Tax ({settings?.taxRatePercent || 0}%): ${invoiceTaxPreview.toLocaleString()} · Fee: ${invoiceFeePreview.toLocaleString()}
                  </span>
                  <span className="text-sm font-extrabold text-emerald-700 admin-dark:text-emerald-400">
                    Total: ${invoiceTotalPreview.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickModal(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 admin-dark:border-slate-700 text-slate-700 admin-dark:text-slate-300 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={quickSaving}
                    className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    {quickSaving ? 'Generating...' : 'Generate Invoice'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
