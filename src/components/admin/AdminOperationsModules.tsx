import React, { useState } from 'react';
import {
  Bell,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Columns3,
  Download,
  Edit3,
  FileText,
  LayoutList,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  deleteAdminRecord,
  exportToCsv,
  formatTimestamp,
  generateCode,
  saveAdminRecord,
  sendAdminNotification,
  timestampToMillis,
  upsertCatalogDoc,
} from '../../lib/firestoreService.ts';
import type {
  AdminUser,
  Appointment,
  Customer,
  InvoiceRecord,
  Lead,
  LeadStatus,
  PaymentRecord,
  Project,
  ProjectStatus,
  SourcingRequest,
  Supplier,
  TranslationRate,
  TranslationRequest,
} from '../../types/platform.ts';

interface OperationsProps {
  section: 'customers' | 'leads' | 'appointments' | 'projects' | 'sourcing' | 'suppliers' | 'translation';
  actorRole: string;
  customers: Customer[];
  leads: Lead[];
  appointments: Appointment[];
  projects: Project[];
  sourcing: SourcingRequest[];
  suppliers: Supplier[];
  translationRates: TranslationRate[];
  translationRequests: TranslationRequest[];
  payments: PaymentRecord[];
  invoices: InvoiceRecord[];
  staffList: AdminUser[];
  calendlyUrl: string;
}

const PROJECT_STATUSES: ProjectStatus[] = [
  'New', 'Under Review', 'Planning', 'Sourcing', 'Supplier Verification',
  'Negotiation', 'Production', 'Quality Control', 'Shipping', 'Completed', 'On Hold',
];

const LEAD_STATUSES: LeadStatus[] = [
  'New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Converted', 'Lost',
];

const LEAD_SOURCES: Lead['source'][] = [
  'Contact Form',
  'Book Consultation',
  'Product Sourcing',
  'Package Inquiry',
  'WhatsApp',
  'Business Opportunity',
  'Manufacturing Line',
];

const AVATAR_TONES = [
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
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
  return (
    <span className={`w-8 h-8 rounded-lg ${tone} inline-flex items-center justify-center text-[11px] font-extrabold shrink-0`}>
      {initials}
    </span>
  );
};

export const AdminOperationsModules: React.FC<OperationsProps> = ({
  section,
  actorRole,
  customers,
  leads,
  appointments,
  projects,
  sourcing,
  suppliers,
  translationRates,
  translationRequests,
  payments,
  invoices,
  staffList,
  calendlyUrl,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [regDateFrom, setRegDateFrom] = useState('');
  const [regDateTo, setRegDateTo] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Customers state
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCountry, setCCountry] = useState('');
  const [cCompany, setCCompany] = useState('');
  const [cInterests, setCInterests] = useState('');
  const [cBudget, setCBudget] = useState('');
  const [cPkg, setCPkg] = useState('SILVER');
  const [cNotes, setCNotes] = useState('');

  // Leads state
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [newCommNote, setNewCommNote] = useState('');
  const [lName, setLName] = useState('');
  const [lEmail, setLEmail] = useState('');
  const [lPhone, setLPhone] = useState('');
  const [lCountry, setLCountry] = useState('');
  const [lSource, setLSource] = useState<Lead['source']>('Contact Form');
  const [lPriority, setLPriority] = useState<Lead['priority']>('Medium');
  const [lMessage, setLMessage] = useState('');
  const [lFollowUp, setLFollowUp] = useState('');

  // Appointments state
  const [reschedulingApt, setReschedulingApt] = useState<Appointment | null>(null);
  const [aptName, setAptName] = useState('');
  const [aptEmail, setAptEmail] = useState('');
  const [aptDate, setAptDate] = useState('');
  const [aptTz, setAptTz] = useState('UTC');
  const [aptTopic, setAptTopic] = useState('');
  const [aptLink, setAptLink] = useState('https://zoom.us/j/stocknsell-consult');
  const [aptConsultant, setAptConsultant] = useState('');
  const [aptNotes, setAptNotes] = useState('');

  // Projects state
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pCustomerName, setPCustomerName] = useState('');
  const [pCustomerUid, setPCustomerUid] = useState('');
  const [pPkg, setPPkg] = useState('GOLD');
  const [pDeadline, setPDeadline] = useState('');
  const [pConsultant, setPConsultant] = useState('');
  const [pTeam, setPTeam] = useState('');
  const [pMilestones, setPMilestones] = useState('Kickoff\nSourcing\nVerification\nDelivery');

  // Sourcing state
  const [editingSourcing, setEditingSourcing] = useState<SourcingRequest | null>(null);
  const [newSupplierQuoteText, setNewSupplierQuoteText] = useState('');
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sProduct, setSProduct] = useState('');
  const [sImg, setSImg] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sSpecs, setSSpecs] = useState('');
  const [sQty, setSQty] = useState('');
  const [sCountry, setSCountry] = useState('');
  const [sPort, setSPort] = useState('');
  const [sTargetPrice, setSTargetPrice] = useState('');
  const [sBudget, setSBudget] = useState('');

  // Suppliers state
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [newQuoteHistoryEntry, setNewQuoteHistoryEntry] = useState('');
  const [supCompany, setSupCompany] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCountry, setSupCountry] = useState('China');
  const [supAddress, setSupAddress] = useState('');
  const [supCats, setSupCats] = useState('');
  const [supRating, setSupRating] = useState(5);
  const [supDocNote, setSupDocNote] = useState('');

  // Translation state
  const [rateEdits, setRateEdits] = useState<Record<string, { rateAmount: number; unit: 'hour' | 'day'; active: boolean }>>({});
  const [editingTranslation, setEditingTranslation] = useState<TranslationRequest | null>(null);
  const [trName, setTrName] = useState('');
  const [trEmail, setTrEmail] = useState('');
  const [trServiceType, setTrServiceType] = useState(translationRates[0]?.serviceType || 'Online Chinese interpretation');
  const [trUnits, setTrUnits] = useState(2);
  const [trDate, setTrDate] = useState('');
  const [trNotes, setTrNotes] = useState('');

  // Enhanced workspace view & productivity states
  const [leadsViewMode, setLeadsViewMode] = useState<'table' | 'pipeline'>('table');
  const [projectsViewMode, setProjectsViewMode] = useState<'table' | 'board'>('table');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [calcFactoryRmb, setCalcFactoryRmb] = useState<number>(120);
  const [calcUnits, setCalcUnits] = useState<number>(100);
  const [calcFxRate, setCalcFxRate] = useState<number>(7.2);
  const [calcFreightUsd, setCalcFreightUsd] = useState<number>(650);
  const [calcMarginPct, setCalcMarginPct] = useState<number>(22);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  // ---------------- CUSTOMERS ----------------
  if (section === 'customers') {
    const countries = Array.from(new Set(customers.map((c) => c.country).filter(Boolean)));
    const fromMs = regDateFrom ? Date.parse(regDateFrom) : 0;
    const toMs = regDateTo ? Date.parse(regDateTo) + 86400000 : Number.MAX_SAFE_INTEGER;

    const filtered = customers.filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchesQ =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q);
      const matchesCountry = !countryFilter || c.country === countryFilter;
      const matchesStatus = !statusFilter || c.status === statusFilter;
      const createdMs = timestampToMillis(c.createdAt);
      const matchesDate = createdMs === 0 || (createdMs >= fromMs && createdMs <= toMs);
      return matchesQ && matchesCountry && matchesStatus && matchesDate;
    });

    const handleAddCustomer = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'customers',
        null,
        {
          fullName: cName,
          email: cEmail,
          phone: cPhone,
          country: cCountry || 'United States',
          companyName: cCompany,
          businessInterests: cInterests,
          investmentBudget: cBudget,
          selectedPackage: cPkg,
          internalNotes: cNotes,
          status: 'Active',
        },
        actorRole,
        'Added Customer',
      );
      setShowAddForm(false);
      setCName(''); setCEmail(''); setCPhone(''); setCCountry(''); setCCompany(''); setCInterests(''); setCBudget(''); setCNotes('');
      notify('Customer added successfully.');
    };

    const handleSaveEditCustomer = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingCustomer) return;
      await saveAdminRecord(
        'customers',
        editingCustomer.id,
        {
          fullName: editingCustomer.fullName,
          email: editingCustomer.email,
          phone: editingCustomer.phone || '',
          country: editingCustomer.country,
          companyName: editingCustomer.companyName || '',
          businessInterests: editingCustomer.businessInterests || '',
          investmentBudget: editingCustomer.investmentBudget || '',
          selectedPackage: editingCustomer.selectedPackage || '',
          assignedConsultantName: editingCustomer.assignedConsultantName || '',
          internalNotes: editingCustomer.internalNotes || '',
          status: editingCustomer.status,
        },
        actorRole,
        `Edited Customer ${editingCustomer.fullName}`,
      );
      if (selectedCustomer?.id === editingCustomer.id) {
        setSelectedCustomer(editingCustomer);
      }
      setEditingCustomer(null);
      notify('Customer details updated.');
    };

    const custMatches = (recordEmail?: string, recordUid?: string) => {
      if (!selectedCustomer) return false;
      return (
        (recordEmail && recordEmail.toLowerCase() === selectedCustomer.email.toLowerCase()) ||
        (selectedCustomer.uid && recordUid && recordUid === selectedCustomer.uid)
      );
    };

    const customerPayments = selectedCustomer ? payments.filter((p) => custMatches(p.customerEmail, p.customerUid)) : [];
    const customerInvoices = selectedCustomer ? invoices.filter((i) => custMatches(i.customerEmail, i.customerUid)) : [];
    const customerAppointments = selectedCustomer ? appointments.filter((a) => custMatches(a.customerEmail, a.customerUid)) : [];
    const customerProjects = selectedCustomer
      ? projects.filter((p) => (selectedCustomer.uid && p.customerUid === selectedCustomer.uid) || p.customerName === selectedCustomer.fullName)
      : [];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search name, email, company..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-56"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">All Countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Inactive">Inactive</option>
            </select>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500 font-semibold">Joined:</span>
              <input
                type="date"
                value={regDateFrom}
                onChange={(e) => setRegDateFrom(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 text-xs"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={regDateTo}
                onChange={(e) => setRegDateTo(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 text-xs"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportToCsv('customers_export', filtered as unknown as Record<string, unknown>[])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Customer
            </button>
          </div>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddCustomer} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Full Name *" value={cName} onChange={(e) => setCName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input required type="email" placeholder="Email *" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input placeholder="Phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input required placeholder="Country *" value={cCountry} onChange={(e) => setCCountry(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input placeholder="Company Name" value={cCompany} onChange={(e) => setCCompany(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input placeholder="Investment Budget (e.g. $25,000)" value={cBudget} onChange={(e) => setCBudget(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <select value={cPkg} onChange={(e) => setCPkg(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="SILVER">SILVER</option>
              <option value="GOLD">GOLD</option>
              <option value="PLATINUM">PLATINUM</option>
              <option value="CUSTOM">CUSTOM</option>
            </select>
            <input placeholder="Business Interests" value={cInterests} onChange={(e) => setCInterests(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <input placeholder="Internal Notes" value={cNotes} onChange={(e) => setCNotes(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-lg border text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-bold cursor-pointer">Save Customer</button>
            </div>
          </form>
        )}

        {editingCustomer && (
          <form onSubmit={handleSaveEditCustomer} className="bg-white p-5 rounded-xl border-2 border-[#EA580C] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Edit Customer: {editingCustomer.fullName}</h3>
              <button type="button" onClick={() => setEditingCustomer(null)} className="text-slate-500 hover:text-slate-900 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input required placeholder="Full Name" value={editingCustomer.fullName} onChange={(e) => setEditingCustomer({ ...editingCustomer, fullName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required type="email" placeholder="Email" value={editingCustomer.email} onChange={(e) => setEditingCustomer({ ...editingCustomer, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Phone" value={editingCustomer.phone || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Country" value={editingCustomer.country} onChange={(e) => setEditingCustomer({ ...editingCustomer, country: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Company Name" value={editingCustomer.companyName || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, companyName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Investment Budget" value={editingCustomer.investmentBudget || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, investmentBudget: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <select value={editingCustomer.selectedPackage || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, selectedPackage: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="">No Package</option>
                <option value="SILVER">SILVER</option>
                <option value="GOLD">GOLD</option>
                <option value="PLATINUM">PLATINUM</option>
              </select>
              <select value={editingCustomer.status} onChange={(e) => setEditingCustomer({ ...editingCustomer, status: e.target.value as Customer['status'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Inactive">Inactive</option>
              </select>
              <input placeholder="Business Interests" value={editingCustomer.businessInterests || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, businessInterests: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <textarea rows={2} placeholder="Internal Notes" value={editingCustomer.internalNotes || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, internalNotes: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCustomer(null)} className="px-4 py-1.5 rounded-lg border text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer">Save Changes</button>
            </div>
          </form>
        )}

        {selectedCustomer && (
          <div className="bg-white rounded-xl border-2 border-[#0A224E] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold text-[#0A224E]">{selectedCustomer.fullName}</h3>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-[#0A224E]">{selectedCustomer.status}</span>
                </div>
                <p className="text-xs text-slate-600">
                  {selectedCustomer.email} {selectedCustomer.phone ? `· ${selectedCustomer.phone}` : ''} · {selectedCustomer.country} {selectedCustomer.companyName ? `· ${selectedCustomer.companyName}` : ''}
                </p>
                {selectedCustomer.businessInterests && (
                  <p className="text-xs text-slate-500 mt-1">Interests: {selectedCustomer.businessInterests}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(selectedCustomer)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0A224E] text-[#0A224E] text-xs font-bold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Details
                </button>
                <button type="button" onClick={() => setSelectedCustomer(null)} className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer">
                  Close Profile
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold block text-slate-500">Package &amp; Budget</span>
                <span className="font-bold text-[#0A224E]">{selectedCustomer.selectedPackage || 'None'} · {selectedCustomer.investmentBudget || 'N/A'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold block text-slate-500">Assigned Consultant</span>
                <select
                  value={selectedCustomer.assignedConsultantName || ''}
                  onChange={async (e) => {
                    await saveAdminRecord('customers', selectedCustomer.id, { assignedConsultantName: e.target.value }, actorRole, 'Assigned Consultant');
                    setSelectedCustomer({ ...selectedCustomer, assignedConsultantName: e.target.value });
                    notify('Consultant assigned.');
                  }}
                  className="mt-1 w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                >
                  <option value="">Unassigned</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.name}>{s.name} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold block text-slate-500">Account Activity</span>
                <span className="font-bold text-emerald-700">
                  {customerPayments.length} Payments · {customerInvoices.length} Invoices · {customerAppointments.length} Appts · {customerProjects.length} Projects
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Internal Notes (auto-saves on blur)</label>
              <input
                type="text"
                defaultValue={selectedCustomer.internalNotes || ''}
                onBlur={async (e) => {
                  await saveAdminRecord('customers', selectedCustomer.id, { internalNotes: e.target.value }, actorRole, 'Updated Customer Notes');
                  notify('Notes saved.');
                }}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            {/* Detailed History Grids */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <h4 className="font-bold text-[#0A224E]">Purchase &amp; Payment History</h4>
                {customerPayments.length === 0 ? (
                  <p className="text-slate-400">No package purchases or payments recorded.</p>
                ) : (
                  <div className="space-y-1.5">
                    {customerPayments.map((pay) => (
                      <div key={pay.id} className="flex justify-between items-center py-1 border-b border-slate-100">
                        <div>
                          <p className="font-semibold text-slate-800">{pay.packageName || 'Service'} ({pay.provider})</p>
                          <p className="text-[11px] text-slate-500">{pay.transactionId} · {formatTimestamp(pay.createdAt)}</p>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <p className="font-bold text-emerald-700">${pay.paidAmount.toLocaleString()} paid</p>
                          <p className="text-[11px] text-slate-500">{pay.status} (Bal: ${pay.balanceDue.toLocaleString()})</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <h4 className="font-bold text-[#0A224E]">Invoices &amp; Billing</h4>
                {customerInvoices.length === 0 ? (
                  <p className="text-slate-400">No invoices generated.</p>
                ) : (
                  <div className="space-y-1.5">
                    {customerInvoices.map((inv) => (
                      <div key={inv.id} className="flex justify-between items-center py-1 border-b border-slate-100">
                        <div>
                          <p className="font-semibold text-slate-800">{inv.invoiceNumber} · {inv.packageName}</p>
                          <p className="text-[11px] text-slate-500">Due: {inv.dueDate || '—'}</p>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <p className="font-bold">${inv.totalAmount.toLocaleString()}</p>
                          <p className="text-[11px] text-slate-500">{inv.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <h4 className="font-bold text-[#0A224E]">Appointments</h4>
                {customerAppointments.length === 0 ? (
                  <p className="text-slate-400">No appointments booked.</p>
                ) : (
                  <div className="space-y-1.5">
                    {customerAppointments.map((apt) => (
                      <div key={apt.id} className="flex justify-between items-center py-1 border-b border-slate-100">
                        <div>
                          <p className="font-semibold text-slate-800">{apt.topic || 'Consultation'}</p>
                          <p className="text-[11px] text-slate-500">{apt.scheduledAt} ({apt.timezone})</p>
                        </div>
                        <span className="font-bold text-[#0A224E]">{apt.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                <h4 className="font-bold text-[#0A224E]">Projects</h4>
                {customerProjects.length === 0 ? (
                  <p className="text-slate-400">No active consulting projects.</p>
                ) : (
                  <div className="space-y-1.5">
                    {customerProjects.map((prj) => (
                      <div key={prj.id} className="flex justify-between items-center py-1 border-b border-slate-100">
                        <div>
                          <p className="font-semibold text-slate-800">{prj.title}</p>
                          <p className="text-[11px] text-slate-500">Consultant: {prj.consultantName || 'Unassigned'}</p>
                        </div>
                        <span className="font-bold text-[#EA580C]">{prj.status} ({prj.progressPercent}%)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {selectedCustomerIds.length > 0 && (
          <div className="bg-[#071842] text-white px-4 py-2.5 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold font-mono-tabular">{selectedCustomerIds.length} customers selected</span>
            <div className="flex flex-wrap items-center gap-2">
              {(['Active', 'Pending', 'Inactive'] as const).map((nextSt) => (
                <button
                  key={nextSt}
                  type="button"
                  onClick={async () => {
                    await Promise.all(
                      selectedCustomerIds.map((cid) =>
                        saveAdminRecord('customers', cid, { status: nextSt }, actorRole, 'Bulk Updated Customer Status'),
                      ),
                    );
                    setSelectedCustomerIds([]);
                    notify(`Updated ${selectedCustomerIds.length} customers to ${nextSt}.`);
                  }}
                  className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  Mark {nextSt}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const chosen = filtered.filter((c) => selectedCustomerIds.includes(c.id));
                  exportToCsv('selected_customers_export', chosen as unknown as Record<string, unknown>[]);
                }}
                className="px-2.5 py-1 rounded bg-[#EA580C] font-bold cursor-pointer"
              >
                Export Selected
              </button>
              <button type="button" onClick={() => setSelectedCustomerIds([])} className="text-blue-200 hover:text-white cursor-pointer">
                Clear
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedCustomerIds.length === filtered.length}
                    onChange={(e) => setSelectedCustomerIds(e.target.checked ? filtered.map((c) => c.id) : [])}
                  />
                </th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Country &amp; Company</th>
                <th className="py-3 px-4">Package / Budget</th>
                <th className="py-3 px-4">Consultant</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No customers found.</td></tr>
              ) : filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3">
                    <input
                      type="checkbox"
                      checked={selectedCustomerIds.includes(c.id)}
                      onChange={(e) =>
                        setSelectedCustomerIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id),
                        )
                      }
                    />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar name={c.fullName} />
                      <div className="min-w-0">
                        <p className="font-bold text-[#0A224E] truncate">{c.fullName}</p>
                        <p className="text-slate-500 truncate">{c.email} {c.phone ? `· ${c.phone}` : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p>{c.country}</p>
                    {c.companyName && <p className="text-slate-500">{c.companyName}</p>}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-bold">{c.selectedPackage || '—'}</span>
                    {c.investmentBudget && <p className="text-slate-500">{c.investmentBudget}</p>}
                  </td>
                  <td className="py-3 px-4">{c.assignedConsultantName || 'Unassigned'}</td>
                  <td className="py-3 px-4">
                    <select
                      value={c.status}
                      onChange={async (e) => {
                        await saveAdminRecord('customers', c.id, { status: e.target.value }, actorRole, 'Updated Customer Status');
                        notify('Status updated.');
                      }}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      <option value="Active">Active</option>
                      <option value="Pending">Pending</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{formatTimestamp(c.createdAt)}</td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => setSelectedCustomer(c)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">Profile</button>
                    <button type="button" onClick={() => setEditingCustomer(c)} className="font-bold text-[#0A224E] hover:underline cursor-pointer">Edit</button>
                    <button type="button" onClick={() => deleteAdminRecord('customers', c.id, actorRole, 'Deleted Customer')} className="text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------- LEADS & CRM ----------------
  if (section === 'leads') {
    const filtered = leads.filter((l) => {
      const q = searchQuery.toLowerCase();
      const matchesQ =
        !q ||
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.message || '').toLowerCase().includes(q);
      const matchesStatus = !statusFilter || l.status === statusFilter;
      const matchesSource = !sourceFilter || l.source === sourceFilter;
      const matchesPriority = !priorityFilter || l.priority === priorityFilter;
      return matchesQ && matchesStatus && matchesSource && matchesPriority;
    });

    const handleAddLead = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'leads',
        null,
        {
          fullName: lName,
          email: lEmail,
          phone: lPhone,
          country: lCountry,
          source: lSource,
          priority: lPriority,
          message: lMessage,
          followUpDate: lFollowUp,
          status: 'New',
        },
        actorRole,
        'Created Lead',
      );
      setShowAddForm(false);
      setLName(''); setLEmail(''); setLPhone(''); setLCountry(''); setLMessage(''); setLFollowUp('');
      notify('Lead added to CRM.');
    };

    const handleSaveEditLead = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingLead) return;
      const timestampedEntry = newCommNote.trim()
        ? `[${new Date().toISOString().slice(0, 16).replace('T', ' ')}] ${newCommNote.trim()}`
        : '';
      const combinedNotes = [editingLead.notes || '', timestampedEntry].filter(Boolean).join('\n').slice(0, 2000);
      await saveAdminRecord(
        'leads',
        editingLead.id,
        {
          fullName: editingLead.fullName,
          email: editingLead.email,
          phone: editingLead.phone || '',
          country: editingLead.country || '',
          source: editingLead.source,
          priority: editingLead.priority,
          status: editingLead.status,
          followUpDate: editingLead.followUpDate || '',
          assignedToName: editingLead.assignedToName || '',
          message: editingLead.message || '',
          notes: combinedNotes,
        },
        actorRole,
        `Updated Lead ${editingLead.fullName}`,
      );
      setEditingLead(null);
      setNewCommNote('');
      notify('Lead & communication history saved.');
    };

    const handleConvertToCustomer = async (lead: Lead) => {
      const customerId = await saveAdminRecord(
        'customers',
        null,
        {
          fullName: lead.fullName,
          email: lead.email,
          phone: lead.phone || '',
          country: lead.country || 'International',
          businessInterests: lead.message || '',
          status: 'Active',
        },
        actorRole,
        'Converted Lead to Customer',
      );
      await saveAdminRecord(
        'leads',
        lead.id,
        { status: 'Converted', convertedCustomerId: customerId },
        actorRole,
        'Marked Lead Converted',
      );
      notify(`${lead.fullName} converted to registered customer!`);
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search leads..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
            />
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Sources</option>
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Statuses</option>
              {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setLeadsViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  leadsViewMode === 'table' ? 'bg-white text-[#0A224E] shadow-sm' : 'text-slate-600'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setLeadsViewMode('pipeline')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  leadsViewMode === 'pipeline' ? 'bg-white text-[#0A224E] shadow-sm' : 'text-slate-600'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Pipeline
              </button>
            </div>
            <button
              type="button"
              onClick={() => exportToCsv('leads_crm_export', filtered as unknown as Record<string, unknown>[])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Leads
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Lead
            </button>
          </div>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddLead} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Full Name *" value={lName} onChange={(e) => setLName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="email" placeholder="Email *" value={lEmail} onChange={(e) => setLEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Phone / WhatsApp" value={lPhone} onChange={(e) => setLPhone(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Country" value={lCountry} onChange={(e) => setLCountry(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={lSource} onChange={(e) => setLSource(e.target.value as Lead['source'])} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={lPriority} onChange={(e) => setLPriority(e.target.value as Lead['priority'])} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="Low">Low Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="High">High Priority</option>
              <option value="Urgent">Urgent Priority</option>
            </select>
            <input type="date" value={lFollowUp} onChange={(e) => setLFollowUp(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Inquiry / Message" value={lMessage} onChange={(e) => setLMessage(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-lg border text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Lead</button>
            </div>
          </form>
        )}

        {editingLead && (
          <form onSubmit={handleSaveEditLead} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Manage Lead &amp; Communication Log: {editingLead.fullName}</h3>
              <button type="button" onClick={() => setEditingLead(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={editingLead.fullName} onChange={(e) => setEditingLead({ ...editingLead, fullName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required type="email" value={editingLead.email} onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Phone" value={editingLead.phone || ''} onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <select value={editingLead.source} onChange={(e) => setEditingLead({ ...editingLead, source: e.target.value as Lead['source'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={editingLead.priority} onChange={(e) => setEditingLead({ ...editingLead, priority: e.target.value as Lead['priority'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
              <input type="date" value={editingLead.followUpDate || ''} onChange={(e) => setEditingLead({ ...editingLead, followUpDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Inquiry Summary</label>
              <textarea rows={2} value={editingLead.message || ''} onChange={(e) => setEditingLead({ ...editingLead, message: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Communication History &amp; Reminder Notes</label>
              <textarea rows={3} value={editingLead.notes || ''} onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })} placeholder="Recorded calls, proposals sent, WhatsApp chats..." className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-50" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Append New Call / Follow-Up Log Entry</label>
              <input
                type="text"
                value={newCommNote}
                onChange={(e) => setNewCommNote(e.target.value)}
                placeholder="e.g. Spoke via WhatsApp, requested Gold Package proposal by Friday"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingLead(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Lead Updates</button>
            </div>
          </form>
        )}

        {selectedLeadIds.length > 0 && (
          <div className="bg-[#071842] text-white px-4 py-2.5 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold font-mono-tabular">{selectedLeadIds.length} leads selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                defaultValue=""
                onChange={async (e) => {
                  const nextStatus = e.target.value;
                  if (!nextStatus) return;
                  await Promise.all(
                    selectedLeadIds.map((lid) =>
                      saveAdminRecord('leads', lid, { status: nextStatus }, actorRole, 'Bulk Updated Lead Status'),
                    ),
                  );
                  setSelectedLeadIds([]);
                  notify(`Moved ${selectedLeadIds.length} leads to ${nextStatus}.`);
                }}
                className="px-2.5 py-1 rounded bg-white text-[#0A224E] font-bold text-xs"
              >
                <option value="">Bulk Move Status...</option>
                {LEAD_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <select
                defaultValue=""
                onChange={async (e) => {
                  const rep = e.target.value;
                  if (!rep) return;
                  await Promise.all(
                    selectedLeadIds.map((lid) =>
                      saveAdminRecord('leads', lid, { assignedToName: rep }, actorRole, 'Bulk Assigned Lead Rep'),
                    ),
                  );
                  setSelectedLeadIds([]);
                  notify(`Assigned ${selectedLeadIds.length} leads to ${rep}.`);
                }}
                className="px-2.5 py-1 rounded bg-white text-[#0A224E] font-bold text-xs"
              >
                <option value="">Bulk Assign Rep...</option>
                {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
              <button
                type="button"
                onClick={() => {
                  const chosen = filtered.filter((l) => selectedLeadIds.includes(l.id));
                  exportToCsv('selected_leads_export', chosen as unknown as Record<string, unknown>[]);
                }}
                className="px-2.5 py-1 rounded bg-[#EA580C] font-bold cursor-pointer"
              >
                Export Selected
              </button>
              <button type="button" onClick={() => setSelectedLeadIds([])} className="text-blue-200 hover:text-white cursor-pointer">
                Clear
              </button>
            </div>
          </div>
        )}

        {leadsViewMode === 'pipeline' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {LEAD_STATUSES.filter((st) => st !== 'Lost').map((stage) => {
              const stageLeads = filtered.filter((l) => l.status === stage);
              const nextStageIdx = LEAD_STATUSES.indexOf(stage) + 1;
              const nextStage = nextStageIdx < LEAD_STATUSES.length - 1 ? LEAD_STATUSES[nextStageIdx] : null;
              return (
                <div key={stage} className="bg-slate-50 rounded-xl border border-slate-200 p-3 flex flex-col gap-2.5 min-h-[260px]">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-extrabold text-[#0A224E]">{stage}</span>
                    <span className="text-xs font-mono-tabular font-bold text-slate-500">{stageLeads.length}</span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {stageLeads.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-6">No leads</p>
                    ) : (
                      stageLeads.map((l) => (
                        <div key={l.id} className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5 shadow-xs">
                          <div className="flex items-start justify-between gap-1">
                            <p className="text-xs font-bold text-[#0A224E] leading-snug">{l.fullName}</p>
                            <span className={`text-[10px] font-bold shrink-0 ${l.priority === 'Urgent' ? 'text-red-600' : l.priority === 'High' ? 'text-[#EA580C]' : 'text-slate-500'}`}>
                              {l.priority}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">{l.source} · {l.country || 'Global'}</p>
                          {l.assignedToName && (
                            <p className="text-[10px] text-slate-600">Rep: {l.assignedToName}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLead(l);
                                setNewCommNote('');
                              }}
                              className="text-[11px] font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              Open
                            </button>
                            {nextStage && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveAdminRecord('leads', l.id, { status: nextStage }, actorRole, `Advanced Lead to ${nextStage}`);
                                  notify(`${l.fullName} moved to ${nextStage}.`);
                                }}
                                className="text-[11px] font-bold text-[#EA580C] hover:underline cursor-pointer"
                              >
                                → {nextStage}
                              </button>
                            )}
                            {l.status !== 'Converted' && (
                              <button
                                type="button"
                                onClick={() => handleConvertToCustomer(l)}
                                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                              >
                                Convert
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedLeadIds.length === filtered.length}
                    onChange={(e) => setSelectedLeadIds(e.target.checked ? filtered.map((l) => l.id) : [])}
                  />
                </th>
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Assigned Rep</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Follow-Up</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No leads found.</td></tr>
              ) : filtered.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3">
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.includes(l.id)}
                      onChange={(e) =>
                        setSelectedLeadIds((prev) =>
                          e.target.checked ? [...prev, l.id] : prev.filter((id) => id !== l.id),
                        )
                      }
                    />
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="flex items-start gap-2.5">
                      <PersonAvatar name={l.fullName} />
                      <div className="min-w-0">
                        <p className="font-bold text-[#0A224E] truncate">{l.fullName}</p>
                        <p className="text-slate-500 truncate">{l.email} {l.phone ? `· ${l.phone}` : ''}</p>
                        {l.message && <p className="text-[11px] text-slate-600 truncate mt-0.5">{l.message}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium">{l.source}</td>
                  <td className="py-3 px-4">
                    <select
                      value={l.priority}
                      onChange={(e) => saveAdminRecord('leads', l.id, { priority: e.target.value }, actorRole, 'Updated Lead Priority')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={l.assignedToName || ''}
                      onChange={(e) => saveAdminRecord('leads', l.id, { assignedToName: e.target.value }, actorRole, 'Assigned Lead')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="">Unassigned</option>
                      {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={l.status}
                      onChange={(e) => saveAdminRecord('leads', l.id, { status: e.target.value }, actorRole, 'Updated Lead Status')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="date"
                      defaultValue={l.followUpDate || ''}
                      onChange={(e) => saveAdminRecord('leads', l.id, { followUpDate: e.target.value }, actorRole, 'Scheduled Lead Follow-Up')}
                      className="px-2 py-1 rounded border border-slate-300 text-xs"
                    />
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLead(l);
                        setNewCommNote('');
                      }}
                      className="font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Log / Edit
                    </button>
                    {l.status !== 'Converted' && (
                      <button
                        type="button"
                        onClick={() => handleConvertToCustomer(l)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3" /> Convert
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteAdminRecord('leads', l.id, actorRole, 'Deleted Lead')}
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
        )}
      </div>
    );
  }

  // ---------------- APPOINTMENTS ----------------
  if (section === 'appointments') {
    const filteredApts = appointments.filter((a) => {
      const q = searchQuery.toLowerCase();
      const matchesQ = !q || a.customerName.toLowerCase().includes(q) || a.customerEmail.toLowerCase().includes(q) || (a.topic || '').toLowerCase().includes(q);
      const matchesStatus = !statusFilter || a.status === statusFilter;
      return matchesQ && matchesStatus;
    });

    const handleAddApt = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'appointments',
        null,
        {
          customerName: aptName,
          customerEmail: aptEmail,
          scheduledAt: aptDate,
          timezone: aptTz,
          topic: aptTopic,
          meetingLink: aptLink,
          consultantName: aptConsultant,
          notes: aptNotes,
          calendlyEventUrl: calendlyUrl,
          status: 'Confirmed',
        },
        actorRole,
        'Created Appointment',
      );
      setShowAddForm(false);
      setAptName(''); setAptEmail(''); setAptTopic(''); setAptNotes('');
      notify('Appointment scheduled.');
    };

    const handleRescheduleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!reschedulingApt) return;
      await saveAdminRecord(
        'appointments',
        reschedulingApt.id,
        {
          scheduledAt: reschedulingApt.scheduledAt,
          timezone: reschedulingApt.timezone,
          meetingLink: reschedulingApt.meetingLink || '',
          notes: reschedulingApt.notes || '',
          status: 'Rescheduled',
        },
        actorRole,
        `Rescheduled Appointment for ${reschedulingApt.customerName}`,
      );
      setReschedulingApt(null);
      notify('Appointment rescheduled.');
    };

    const handleSendAptReminder = async (apt: Appointment) => {
      await sendAdminNotification(
        {
          channel: 'Email',
          templateType: 'Appointment Reminder',
          recipientName: apt.customerName,
          recipientAddress: apt.customerEmail,
          subject: `Reminder: Stock'n Sell LLC Consultation (${apt.scheduledAt} ${apt.timezone})`,
          message: `Hello ${apt.customerName}, reminder for your consultation "${apt.topic || 'Business & China Sourcing'}" scheduled at ${apt.scheduledAt} (${apt.timezone}). Meeting Link: ${apt.meetingLink || calendlyUrl}`,
          deliveryStatus: 'Sent',
        },
        actorRole,
      );
      notify(`Email reminder sent to ${apt.customerEmail}.`);
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search client or topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Statuses</option>
              {['Pending', 'Confirmed', 'Completed', 'Rescheduled', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Appointment
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddApt} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Customer Name *" value={aptName} onChange={(e) => setAptName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="email" placeholder="Customer Email *" value={aptEmail} onChange={(e) => setAptEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Date & Time (e.g. 2026-12-15 10:00)" value={aptDate} onChange={(e) => setAptDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Timezone" value={aptTz} onChange={(e) => setAptTz(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Topic" value={aptTopic} onChange={(e) => setAptTopic(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={aptConsultant} onChange={(e) => setAptConsultant(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="">Assign Consultant</option>
              {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <input placeholder="Zoom Meeting Link" value={aptLink} onChange={(e) => setAptLink(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Appointment Notes" value={aptNotes} onChange={(e) => setAptNotes(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Appointment</button>
            </div>
          </form>
        )}

        {reschedulingApt && (
          <form onSubmit={handleRescheduleSubmit} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Reschedule / Edit Appointment: {reschedulingApt.customerName}</h3>
              <button type="button" onClick={() => setReschedulingApt(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="New Date & Time" value={reschedulingApt.scheduledAt} onChange={(e) => setReschedulingApt({ ...reschedulingApt, scheduledAt: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Timezone" value={reschedulingApt.timezone} onChange={(e) => setReschedulingApt({ ...reschedulingApt, timezone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Zoom Meeting Link" value={reschedulingApt.meetingLink || ''} onChange={(e) => setReschedulingApt({ ...reschedulingApt, meetingLink: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <textarea rows={2} placeholder="Session Notes" value={reschedulingApt.notes || ''} onChange={(e) => setReschedulingApt({ ...reschedulingApt, notes: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReschedulingApt(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Confirm Reschedule</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Scheduled Time</th>
                <th className="py-3 px-4">Topic</th>
                <th className="py-3 px-4">Consultant</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredApts.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">No appointments yet.</td></tr>
              ) : filteredApts.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#0A224E]">{a.customerName}</p>
                    <p className="text-slate-500">{a.customerEmail}</p>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular">{a.scheduledAt} ({a.timezone})</td>
                  <td className="py-3 px-4">
                    <p>{a.topic || 'Consultation'}</p>
                    {a.meetingLink && (
                      <p className="text-[11px] text-slate-500 font-mono-tabular truncate max-w-[220px]">
                        {a.meetingLink}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={a.consultantName || ''}
                      onChange={(e) => saveAdminRecord('appointments', a.id, { consultantName: e.target.value }, actorRole, 'Assigned Appointment Consultant')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="">Unassigned</option>
                      {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={a.status}
                      onChange={(e) => saveAdminRecord('appointments', a.id, { status: e.target.value }, actorRole, 'Updated Appointment Status')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {['Pending', 'Confirmed', 'Completed', 'Rescheduled', 'Cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setReschedulingApt(a)}
                      className="inline-flex items-center gap-1 text-[#0A224E] font-bold hover:underline cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendAptReminder(a)}
                      className="inline-flex items-center gap-1 text-[#1D4ED8] font-bold hover:underline cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5" /> Remind
                    </button>
                    {a.status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await saveAdminRecord('appointments', a.id, { status: 'Cancelled' }, actorRole, 'Cancelled Appointment');
                          notify('Appointment cancelled.');
                        }}
                        className="text-red-600 font-bold hover:underline cursor-pointer"
                      >
                        Cancel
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

  // ---------------- PROJECTS ----------------
  if (section === 'projects') {
    const handleAddProject = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'projects',
        null,
        {
          title: pTitle,
          customerName: pCustomerName,
          ...(pCustomerUid ? { customerUid: pCustomerUid } : {}),
          packageName: pPkg,
          consultantName: pConsultant,
          teamMembers: pTeam.split(',').map((t) => t.trim()).filter(Boolean),
          status: 'New',
          progressPercent: 10,
          deadline: pDeadline,
          milestones: pMilestones.split('\n').map((m) => m.trim()).filter(Boolean),
          documentLinks: [],
          clientUpdate: 'Project initialized by consulting team.',
        },
        actorRole,
        'Created Project',
      );
      setShowAddForm(false);
      setPTitle(''); setPCustomerName(''); setPTeam('');
      notify('Project created and synced.');
    };

    const handleSaveEditProject = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingProject) return;
      await saveAdminRecord(
        'projects',
        editingProject.id,
        {
          title: editingProject.title,
          customerName: editingProject.customerName,
          packageName: editingProject.packageName || '',
          consultantName: editingProject.consultantName || '',
          teamMembers: editingProject.teamMembers || [],
          status: editingProject.status,
          progressPercent: Number(editingProject.progressPercent),
          deadline: editingProject.deadline || '',
          milestones: editingProject.milestones || [],
          documentLinks: editingProject.documentLinks || [],
          internalNotes: editingProject.internalNotes || '',
          clientUpdate: editingProject.clientUpdate || '',
        },
        actorRole,
        `Updated Project ${editingProject.title}`,
      );
      setEditingProject(null);
      notify('Project updated and synced with client portal.');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">All Project Statuses</option>
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setProjectsViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  projectsViewMode === 'table' ? 'bg-white text-[#0A224E] shadow-sm' : 'text-slate-600'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setProjectsViewMode('board')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  projectsViewMode === 'board' ? 'bg-white text-[#0A224E] shadow-sm' : 'text-slate-600'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Stage Board
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Project
            </button>
          </div>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddProject} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Project Title *" value={pTitle} onChange={(e) => setPTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select
              value={pCustomerUid}
              onChange={(e) => {
                const cust = customers.find((c) => (c.uid || c.id) === e.target.value);
                setPCustomerUid(cust?.uid || '');
                setPCustomerName(cust?.fullName || '');
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value="">Select Customer (Optional)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.uid || c.id}>{c.fullName} ({c.email})</option>
              ))}
            </select>
            <input required placeholder="Customer Display Name *" value={pCustomerName} onChange={(e) => setPCustomerName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Package (SILVER / GOLD / PLATINUM)" value={pPkg} onChange={(e) => setPPkg(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <select value={pConsultant} onChange={(e) => setPConsultant(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="">Assign Lead Consultant</option>
              {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <input type="date" value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Team Members (comma separated)" value={pTeam} onChange={(e) => setPTeam(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <textarea rows={2} placeholder="Milestones (one per line)" value={pMilestones} onChange={(e) => setPMilestones(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Create Project</button>
            </div>
          </form>
        )}

        {editingProject && (
          <form onSubmit={handleSaveEditProject} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Edit Project Details: {editingProject.title}</h3>
              <button type="button" onClick={() => setEditingProject(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Project Title</label>
                <input required value={editingProject.title} onChange={(e) => setEditingProject({ ...editingProject, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Deadline</label>
                <input type="date" value={editingProject.deadline || ''} onChange={(e) => setEditingProject({ ...editingProject, deadline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Progress %</label>
                <input type="number" min={0} max={100} value={editingProject.progressPercent} onChange={(e) => setEditingProject({ ...editingProject, progressPercent: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Lead Consultant</label>
                <select value={editingProject.consultantName || ''} onChange={(e) => setEditingProject({ ...editingProject, consultantName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="">Unassigned</option>
                  {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Team Members (comma separated)</label>
                <input
                  value={(editingProject.teamMembers || []).join(', ')}
                  onChange={(e) => setEditingProject({ ...editingProject, teamMembers: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
                  placeholder="Alice Chen, David Wu"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Milestones (1 per line)</label>
                <textarea
                  rows={3}
                  value={(editingProject.milestones || []).join('\n')}
                  onChange={(e) => setEditingProject({ ...editingProject, milestones: e.target.value.split('\n').filter(Boolean) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Project Document URLs (1 per line)</label>
                <textarea
                  rows={3}
                  value={(editingProject.documentLinks || []).join('\n')}
                  onChange={(e) => setEditingProject({ ...editingProject, documentLinks: e.target.value.split('\n').filter(Boolean) })}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Internal Staff Notes</label>
                <textarea
                  rows={3}
                  value={editingProject.internalNotes || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, internalNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="font-bold text-slate-600 block mb-1">Client-Visible Update</label>
                <input
                  value={editingProject.clientUpdate || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, clientUpdate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingProject(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Project</button>
            </div>
          </form>
        )}

        {projectsViewMode === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { group: 'Intake & Review', statuses: ['New', 'Under Review', 'Planning'] },
              { group: 'China Sourcing', statuses: ['Sourcing', 'Supplier Verification'] },
              { group: 'Negotiation', statuses: ['Negotiation'] },
              { group: 'Production & QC', statuses: ['Production', 'Quality Control'] },
              { group: 'Shipping & Done', statuses: ['Shipping', 'Completed', 'On Hold'] },
            ].map((col) => {
              const items = projects.filter((p) => {
                const q = searchQuery.toLowerCase();
                const matchesQ = !q || p.title.toLowerCase().includes(q) || p.customerName.toLowerCase().includes(q);
                const matchesS = !statusFilter || p.status === statusFilter;
                return matchesQ && matchesS && col.statuses.includes(p.status);
              });
              return (
                <div key={col.group} className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2.5 min-h-[260px]">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-extrabold text-[#0A224E]">{col.group}</span>
                    <span className="text-xs font-mono-tabular font-bold text-slate-500">{items.length}</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-6">No projects</p>
                  ) : (
                    items.map((p) => (
                      <div key={p.id} className="bg-white rounded-lg border border-slate-200 p-3 space-y-2">
                        <div>
                          <p className="text-xs font-bold text-[#0A224E]">{p.title}</p>
                          <p className="text-[11px] text-slate-500">{p.customerName} · {p.status}</p>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-mono-tabular text-slate-600">
                            <span>Progress</span>
                            <span className="font-bold">{p.progressPercent}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#EA580C] rounded-full" style={{ width: `${p.progressPercent}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                          <span className="text-slate-500 truncate">{p.consultantName || 'Unassigned'}</span>
                          <button type="button" onClick={() => setEditingProject(p)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">
                            Edit
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Project &amp; Client</th>
                <th className="py-3 px-4">Consultant &amp; Deadline</th>
                <th className="py-3 px-4">Status (Synced to Client)</th>
                <th className="py-3 px-4">Progress %</th>
                <th className="py-3 px-4">Client Update Note</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects
                .filter((p) => {
                  const q = searchQuery.toLowerCase();
                  const matchesQ = !q || p.title.toLowerCase().includes(q) || p.customerName.toLowerCase().includes(q);
                  const matchesS = !statusFilter || p.status === statusFilter;
                  return matchesQ && matchesS;
                })
                .map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0A224E]">{p.title}</p>
                      <p className="text-slate-500">{p.customerName} · {p.packageName || 'Custom'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={p.consultantName || ''}
                        onChange={(e) => saveAdminRecord('projects', p.id, { consultantName: e.target.value }, actorRole, 'Assigned Project Consultant')}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                      </select>
                      {p.deadline && <p className="text-[11px] text-slate-500 mt-1">Due: {p.deadline}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={p.status}
                        onChange={(e) => {
                          const next = e.target.value as ProjectStatus;
                          const pctMap: Partial<Record<ProjectStatus, number>> = {
                            New: 10, 'Under Review': 20, Planning: 30, Sourcing: 45,
                            'Supplier Verification': 60, Negotiation: 70, Production: 80,
                            'Quality Control': 90, Shipping: 95, Completed: 100,
                          };
                          saveAdminRecord('projects', p.id, { status: next, progressPercent: pctMap[next] ?? p.progressPercent }, actorRole, 'Updated Project Status');
                          notify(`Project status updated to ${next}.`);
                        }}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-bold text-[#0A224E]"
                      >
                        {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular font-bold">{p.progressPercent}%</td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        defaultValue={p.clientUpdate || ''}
                        onBlur={(e) => saveAdminRecord('projects', p.id, { clientUpdate: e.target.value }, actorRole, 'Updated Client Progress Note')}
                        placeholder="Add visible client update..."
                        className="w-full min-w-[180px] px-2.5 py-1 rounded border border-slate-300 text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => setEditingProject(p)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">Edit</button>
                      <button type="button" onClick={() => deleteAdminRecord('projects', p.id, actorRole, 'Deleted Project')} className="text-red-600 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        )}
      </div>
    );
  }

  // ---------------- PRODUCT SOURCING ----------------
  if (section === 'sourcing') {
    const handleAddSourcing = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'sourcing_requests',
        null,
        {
          requestCode: generateCode('SRC'),
          customerName: sName,
          customerEmail: sEmail,
          productName: sProduct,
          productImageUrl: sImg,
          description: sDesc,
          specifications: sSpecs,
          requiredQuantity: sQty,
          destinationCountry: sCountry,
          destinationPort: sPort,
          targetPrice: sTargetPrice,
          customerBudget: sBudget,
          status: 'New',
        },
        actorRole,
        'Created Sourcing Request',
      );
      setShowAddForm(false);
      setSName(''); setSEmail(''); setSProduct(''); setSImg(''); setSDesc(''); setSSpecs(''); setSQty(''); setSBudget('');
      notify('Sourcing request created.');
    };

    const handleSaveSourcingDetails = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingSourcing) return;
      await saveAdminRecord(
        'sourcing_requests',
        editingSourcing.id,
        {
          productName: editingSourcing.productName,
          productImageUrl: editingSourcing.productImageUrl || '',
          description: editingSourcing.description || '',
          specifications: editingSourcing.specifications || '',
          requiredQuantity: editingSourcing.requiredQuantity,
          targetPrice: editingSourcing.targetPrice || '',
          customerBudget: editingSourcing.customerBudget || '',
          destinationCountry: editingSourcing.destinationCountry,
          destinationPort: editingSourcing.destinationPort || '',
          expectedDeliveryDate: editingSourcing.expectedDeliveryDate || '',
          sourcingManagerName: editingSourcing.sourcingManagerName || '',
          assignedSupplierName: editingSourcing.assignedSupplierName || '',
          supplierQuotes: editingSourcing.supplierQuotes || [],
          quotedPrice: editingSourcing.quotedPrice || '',
          quotationDocUrl: editingSourcing.quotationDocUrl || '',
          negotiationNotes: editingSourcing.negotiationNotes || '',
          status: editingSourcing.status,
        },
        actorRole,
        `Updated Sourcing ${editingSourcing.requestCode}`,
      );
      setEditingSourcing(null);
      notify('Sourcing quotes & details saved.');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search by product, client, or SRC code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-64"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Statuses</option>
              {['New', 'Reviewing', 'Sourcing', 'Quoted', 'Approved', 'Completed', 'Cancelled'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Sourcing Request
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddSourcing} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Customer Name *" value={sName} onChange={(e) => setSName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required type="email" placeholder="Customer Email *" value={sEmail} onChange={(e) => setSEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Product Name *" value={sProduct} onChange={(e) => setSProduct(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Required Quantity *" value={sQty} onChange={(e) => setSQty(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Destination Country *" value={sCountry} onChange={(e) => setSCountry(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Destination Port" value={sPort} onChange={(e) => setSPort(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Target Price" value={sTargetPrice} onChange={(e) => setSTargetPrice(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Customer Budget" value={sBudget} onChange={(e) => setSBudget(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Product Image URL" value={sImg} onChange={(e) => setSImg(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <textarea rows={2} placeholder="Product Description" value={sDesc} onChange={(e) => setSDesc(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <textarea rows={2} placeholder="Technical Specifications" value={sSpecs} onChange={(e) => setSSpecs(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Sourcing Request</button>
            </div>
          </form>
        )}

        {editingSourcing && (
          <form onSubmit={handleSaveSourcingDetails} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">
                Sourcing Workspace · {editingSourcing.requestCode} — {editingSourcing.productName}
              </h3>
              <button type="button" onClick={() => setEditingSourcing(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Product Name</label>
                <input value={editingSourcing.productName} onChange={(e) => setEditingSourcing({ ...editingSourcing, productName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Quantity &amp; Target Price</label>
                <input value={editingSourcing.requiredQuantity} onChange={(e) => setEditingSourcing({ ...editingSourcing, requiredQuantity: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Expected Delivery Date</label>
                <input type="date" value={editingSourcing.expectedDeliveryDate || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, expectedDeliveryDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Assigned Factory / Supplier</label>
                <select value={editingSourcing.assignedSupplierName || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, assignedSupplierName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="">Select Supplier</option>
                  {suppliers.map((sup) => <option key={sup.id} value={sup.companyName}>{sup.companyName} ({sup.status})</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Prepared Customer Quote</label>
                <input placeholder="e.g. $18,400 FOB Qingdao" value={editingSourcing.quotedPrice || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, quotedPrice: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-[#0A224E]" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Quotation Document URL</label>
                <input placeholder="https://..." value={editingSourcing.quotationDocUrl || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, quotationDocUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-600 block mb-1">Specifications &amp; Description</label>
                <textarea rows={2} value={editingSourcing.specifications || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, specifications: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Product Reference Image URL</label>
                <input placeholder="https://..." value={editingSourcing.productImageUrl || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, productImageUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
            </div>

            {/* Multiple Supplier Quotations Comparison */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <label className="font-bold text-[#0A224E] block">Supplier Quotations Comparison ({(editingSourcing.supplierQuotes || []).length})</label>
              <div className="space-y-1.5">
                {(editingSourcing.supplierQuotes || []).map((qItem, idx) => (
                  <div key={`${qItem}-${idx}`} className="flex items-center justify-between bg-white px-3 py-1.5 rounded border border-slate-200">
                    <span>{qItem}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSourcing({
                          ...editingSourcing,
                          supplierQuotes: (editingSourcing.supplierQuotes || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-600 font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newSupplierQuoteText}
                  onChange={(e) => setNewSupplierQuoteText(e.target.value)}
                  placeholder="Add supplier quote (e.g. Zhengzhou Machinery: $16,200 EXW · 25 days lead time)"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newSupplierQuoteText.trim()) return;
                    setEditingSourcing({
                      ...editingSourcing,
                      supplierQuotes: [...(editingSourcing.supplierQuotes || []), newSupplierQuoteText.trim()],
                    });
                    setNewSupplierQuoteText('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0A224E] text-white font-bold cursor-pointer"
                >
                  Add Quote
                </button>
              </div>
            </div>

            {/* China Landed Cost & Customer Quote Estimator */}
            <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0A224E] flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" /> China Landed Cost &amp; Quote Estimator
                </span>
                <span className="font-mono-tabular font-extrabold text-[#EA580C]">
                  Suggested Client Quote: $
                  {Math.round(
                    (((calcFactoryRmb * calcUnits) / Math.max(0.1, calcFxRate) + calcFreightUsd) *
                      (1 + calcMarginPct / 100)),
                  ).toLocaleString()}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Factory Unit (RMB)</label>
                  <input type="number" value={calcFactoryRmb} onChange={(e) => setCalcFactoryRmb(Number(e.target.value))} className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono-tabular" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Units</label>
                  <input type="number" value={calcUnits} onChange={(e) => setCalcUnits(Number(e.target.value))} className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono-tabular" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">FX (RMB / $1)</label>
                  <input type="number" step="0.05" value={calcFxRate} onChange={(e) => setCalcFxRate(Number(e.target.value))} className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono-tabular" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Freight &amp; Export ($)</label>
                  <input type="number" value={calcFreightUsd} onChange={(e) => setCalcFreightUsd(Number(e.target.value))} className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono-tabular" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Margin %</label>
                  <input type="number" value={calcMarginPct} onChange={(e) => setCalcMarginPct(Number(e.target.value))} className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-mono-tabular" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const est = Math.round(
                      ((calcFactoryRmb * calcUnits) / Math.max(0.1, calcFxRate) + calcFreightUsd) *
                        (1 + calcMarginPct / 100),
                    );
                    setEditingSourcing({
                      ...editingSourcing,
                      quotedPrice: `$${est.toLocaleString()} (${calcUnits} units CIF)`,
                    });
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0A224E] text-white font-bold cursor-pointer"
                >
                  Apply Quote
                </button>
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-600 block mb-1">Negotiation Notes</label>
              <textarea rows={2} value={editingSourcing.negotiationNotes || ''} onChange={(e) => setEditingSourcing({ ...editingSourcing, negotiationNotes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingSourcing(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Sourcing Workspace</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Product &amp; Customer</th>
                <th className="py-3 px-4">Destination</th>
                <th className="py-3 px-4">Target / Quoted Price</th>
                <th className="py-3 px-4">Manager &amp; Supplier</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sourcing
                .filter((s) => {
                  const q = searchQuery.toLowerCase();
                  const matchesQ = !q || s.productName.toLowerCase().includes(q) || s.requestCode.toLowerCase().includes(q) || s.customerName.toLowerCase().includes(q);
                  const matchesS = !statusFilter || s.status === statusFilter;
                  return matchesQ && matchesS;
                })
                .map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-tabular font-bold text-[#0A224E]">{s.requestCode}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{s.productName} ({s.requiredQuantity})</p>
                      <p className="text-slate-500">{s.customerName} · {s.customerEmail}</p>
                    </td>
                    <td className="py-3 px-4">{s.destinationCountry} {s.destinationPort ? `(${s.destinationPort})` : ''}</td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        defaultValue={s.quotedPrice || ''}
                        placeholder={`Target: ${s.targetPrice || 'N/A'}`}
                        onBlur={(e) => saveAdminRecord('sourcing_requests', s.id, { quotedPrice: e.target.value }, actorRole, 'Updated Customer Quote')}
                        className="px-2 py-1 rounded border border-slate-300 text-xs w-36"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={s.sourcingManagerName || ''}
                        onChange={(e) => saveAdminRecord('sourcing_requests', s.id, { sourcingManagerName: e.target.value }, actorRole, 'Assigned Sourcing Manager')}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((st) => <option key={st.id} value={st.name}>{st.name}</option>)}
                      </select>
                      {s.assignedSupplierName && <p className="text-[11px] text-slate-500 mt-0.5">{s.assignedSupplierName}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={s.status}
                        onChange={(e) => saveAdminRecord('sourcing_requests', s.id, { status: e.target.value }, actorRole, 'Updated Sourcing Status')}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-bold"
                      >
                        {['New', 'Reviewing', 'Sourcing', 'Quoted', 'Approved', 'Completed', 'Cancelled'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => setEditingSourcing(s)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">Quotes / Details</button>
                      <button type="button" onClick={() => deleteAdminRecord('sourcing_requests', s.id, actorRole, 'Deleted Sourcing Request')} className="text-red-600 cursor-pointer">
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

  // ---------------- SUPPLIERS ----------------
  if (section === 'suppliers') {
    const filteredSuppliers = suppliers.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesQ =
        !q ||
        s.companyName.toLowerCase().includes(q) ||
        s.contactName.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        (s.categories || []).join(' ').toLowerCase().includes(q);
      const matchesS = !statusFilter || s.status === statusFilter;
      return matchesQ && matchesS;
    });

    const handleAddSupplier = async (e: React.FormEvent) => {
      e.preventDefault();
      await saveAdminRecord(
        'suppliers',
        null,
        {
          companyName: supCompany,
          contactName: supContact,
          email: supEmail,
          phone: supPhone,
          country: supCountry,
          factoryAddress: supAddress,
          categories: supCats.split(',').map((x) => x.trim()).filter(Boolean),
          rating: Number(supRating) || 5,
          verificationDocNote: supDocNote,
          status: 'New',
        },
        actorRole,
        'Added Supplier',
      );
      setShowAddForm(false);
      setSupCompany(''); setSupContact(''); setSupEmail(''); setSupAddress(''); setSupDocNote('');
      notify('Supplier added to verified directory.');
    };

    const handleSaveEditSupplier = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingSupplier) return;
      await saveAdminRecord(
        'suppliers',
        editingSupplier.id,
        {
          companyName: editingSupplier.companyName,
          contactName: editingSupplier.contactName,
          email: editingSupplier.email || '',
          phone: editingSupplier.phone || '',
          country: editingSupplier.country,
          factoryAddress: editingSupplier.factoryAddress || '',
          categories: editingSupplier.categories || [],
          rating: Number(editingSupplier.rating) || 5,
          verificationDocNote: editingSupplier.verificationDocNote || '',
          communicationNotes: editingSupplier.communicationNotes || '',
          quotationHistory: editingSupplier.quotationHistory || [],
          status: editingSupplier.status,
        },
        actorRole,
        `Updated Supplier ${editingSupplier.companyName}`,
      );
      setEditingSupplier(null);
      notify('Supplier profile and verification records updated.');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search company, contact, category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-60"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
              <option value="">All Verification Statuses</option>
              {['New', 'Under Verification', 'Verified', 'Rejected', 'Inactive'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Supplier
          </button>
        </div>

        {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

        {showAddForm && (
          <form onSubmit={handleAddSupplier} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required placeholder="Factory / Company Name *" value={supCompany} onChange={(e) => setSupCompany(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Contact Person *" value={supContact} onChange={(e) => setSupContact(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Phone / WeChat" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="Country *" value={supCountry} onChange={(e) => setSupCountry(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Categories (comma separated)" value={supCats} onChange={(e) => setSupCats(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Factory Address" value={supAddress} onChange={(e) => setSupAddress(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
            <input type="number" min={1} max={5} step="0.5" value={supRating} onChange={(e) => setSupRating(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Business License / Verification Record" value={supDocNote} onChange={(e) => setSupDocNote(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Supplier</button>
            </div>
          </form>
        )}

        {editingSupplier && (
          <form onSubmit={handleSaveEditSupplier} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A224E]">Edit Supplier &amp; Verification Record: {editingSupplier.companyName}</h3>
              <button type="button" onClick={() => setEditingSupplier(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="Company Name" value={editingSupplier.companyName} onChange={(e) => setEditingSupplier({ ...editingSupplier, companyName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Contact Person" value={editingSupplier.contactName} onChange={(e) => setEditingSupplier({ ...editingSupplier, contactName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Email" value={editingSupplier.email || ''} onChange={(e) => setEditingSupplier({ ...editingSupplier, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Phone / WeChat" value={editingSupplier.phone || ''} onChange={(e) => setEditingSupplier({ ...editingSupplier, phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Country" value={editingSupplier.country} onChange={(e) => setEditingSupplier({ ...editingSupplier, country: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input type="number" min={1} max={5} step="0.5" placeholder="Rating (1-5)" value={editingSupplier.rating || 5} onChange={(e) => setEditingSupplier({ ...editingSupplier, rating: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Factory Address" value={editingSupplier.factoryAddress || ''} onChange={(e) => setEditingSupplier({ ...editingSupplier, factoryAddress: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Categories (comma separated)" value={(editingSupplier.categories || []).join(', ')} onChange={(e) => setEditingSupplier({ ...editingSupplier, categories: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} className="px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder="Verification Documents / Audit Link" value={editingSupplier.verificationDocNote || ''} onChange={(e) => setEditingSupplier({ ...editingSupplier, verificationDocNote: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
              <textarea rows={2} placeholder="Communication History & Audit Notes" value={editingSupplier.communicationNotes || ''} onChange={(e) => setEditingSupplier({ ...editingSupplier, communicationNotes: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <label className="font-bold text-[#0A224E] block">Quotation History</label>
              {(editingSupplier.quotationHistory || []).map((q, i) => (
                <div key={`${q}-${i}`} className="flex items-center justify-between bg-white px-3 py-1.5 rounded border border-slate-200">
                  <span>{q}</span>
                  <button
                    type="button"
                    onClick={() => setEditingSupplier({ ...editingSupplier, quotationHistory: (editingSupplier.quotationHistory || []).filter((_, idx) => idx !== i) })}
                    className="text-red-600 font-bold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  value={newQuoteHistoryEntry}
                  onChange={(e) => setNewQuoteHistoryEntry(e.target.value)}
                  placeholder="Add historical quote (e.g. Dec 2026: Cassava Dryer $14,500 FOB)"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newQuoteHistoryEntry.trim()) return;
                    setEditingSupplier({
                      ...editingSupplier,
                      quotationHistory: [...(editingSupplier.quotationHistory || []), newQuoteHistoryEntry.trim()],
                    });
                    setNewQuoteHistoryEntry('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0A224E] text-white font-bold cursor-pointer"
                >
                  Add Entry
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingSupplier(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Supplier</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Location &amp; Verification</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">No suppliers found.</td></tr>
              ) : filteredSuppliers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#0A224E]">{s.companyName}</p>
                    <p className="text-slate-500">{(s.categories || []).join(', ')}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p>{s.contactName}</p>
                    <p className="text-slate-500">{s.phone || s.email || ''}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p>{s.country} {s.factoryAddress ? `· ${s.factoryAddress}` : ''}</p>
                    {s.verificationDocNote && <p className="text-[11px] text-emerald-700 truncate max-w-xs">{s.verificationDocNote}</p>}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular font-bold">{s.rating || 5}/5</td>
                  <td className="py-3 px-4">
                    <select
                      value={s.status}
                      onChange={(e) => saveAdminRecord('suppliers', s.id, { status: e.target.value }, actorRole, 'Updated Supplier Status')}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {['New', 'Under Verification', 'Verified', 'Rejected', 'Inactive'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => setEditingSupplier(s)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">Edit / Audit</button>
                    <button type="button" onClick={() => deleteAdminRecord('suppliers', s.id, actorRole, 'Deleted Supplier')} className="text-red-600 cursor-pointer">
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

  // ---------------- TRANSLATION MANAGEMENT ----------------
  const handleAddTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedRate = translationRates.find((r) => r.serviceType === trServiceType);
    const unitRate = matchedRate?.rateAmount ?? 40;
    const totalAmount = Number((unitRate * Number(trUnits)).toFixed(2));
    await saveAdminRecord(
      'translation_requests',
      null,
      {
        customerName: trName,
        customerEmail: trEmail,
        serviceType: trServiceType,
        hoursOrDays: Number(trUnits),
        unitRate,
        totalAmount,
        quoteAmount: totalAmount,
        scheduledDate: trDate,
        notes: trNotes,
        paymentStatus: 'Pending',
        status: 'New',
      },
      actorRole,
      'Created Translation Request',
    );
    setShowAddForm(false);
    setTrName(''); setTrEmail(''); setTrDate(''); setTrNotes('');
    notify('Translation booking created.');
  };

  const handleSaveTranslationEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTranslation) return;
    await saveAdminRecord(
      'translation_requests',
      editingTranslation.id,
      {
        serviceType: editingTranslation.serviceType,
        hoursOrDays: Number(editingTranslation.hoursOrDays),
        totalAmount: Number(editingTranslation.totalAmount),
        quoteAmount: Number(editingTranslation.quoteAmount ?? editingTranslation.totalAmount),
        scheduledDate: editingTranslation.scheduledDate || '',
        translatorName: editingTranslation.translatorName || '',
        documentUrl: editingTranslation.documentUrl || '',
        notes: editingTranslation.notes || '',
        paymentStatus: editingTranslation.paymentStatus,
        status: editingTranslation.status,
      },
      actorRole,
      `Updated Translation Request (${editingTranslation.customerName})`,
    );
    setEditingTranslation(null);
    notify('Translation assignment, hours, and quotation saved.');
  };

  return (
    <div className="space-y-6">
      {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{feedback}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#0A224E]">Chinese Translation &amp; Interpretation Service Pricing</h2>
            <p className="text-xs text-slate-500">Changes saved here reflect automatically on the public Chinese Translation modal.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A224E] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Translation Booking
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {translationRates.map((rate) => {
            const draft = rateEdits[rate.id] || { rateAmount: rate.rateAmount, unit: rate.unit, active: rate.active };
            return (
              <div key={rate.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0A224E]">{rate.serviceType}</p>
                  <label className="flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) => setRateEdits({ ...rateEdits, [rate.id]: { ...draft, active: e.target.checked } })}
                    />
                    Active
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">$</span>
                  <input
                    type="number"
                    value={draft.rateAmount}
                    onChange={(e) => setRateEdits({ ...rateEdits, [rate.id]: { ...draft, rateAmount: Number(e.target.value) } })}
                    className="w-20 px-2 py-1 rounded border border-slate-300 bg-white text-xs font-mono-tabular font-bold"
                  />
                  <select
                    value={draft.unit}
                    onChange={(e) => setRateEdits({ ...rateEdits, [rate.id]: { ...draft, unit: e.target.value as 'hour' | 'day' } })}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                  >
                    <option value="hour">/ hour</option>
                    <option value="day">/ day</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertCatalogDoc(
                        'translation_rates',
                        rate.id,
                        {
                          serviceType: rate.serviceType,
                          rateAmount: Number(draft.rateAmount),
                          unit: draft.unit,
                          description: rate.description || '',
                          active: draft.active,
                          displayOrder: rate.displayOrder,
                        },
                        actorRole,
                        'Updated Translation Rate',
                      );
                      notify(`Updated ${rate.serviceType} to $${draft.rateAmount}/${draft.unit}.`);
                    }}
                    className="ml-auto px-2.5 py-1 rounded bg-[#0A224E] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddTranslation} className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input required placeholder="Client Name *" value={trName} onChange={(e) => setTrName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
          <input required type="email" placeholder="Client Email *" value={trEmail} onChange={(e) => setTrEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
          <select value={trServiceType} onChange={(e) => setTrServiceType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
            {translationRates.map((r) => <option key={r.id} value={r.serviceType}>{r.serviceType} (${r.rateAmount}/{r.unit})</option>)}
          </select>
          <input required type="number" min={1} placeholder="Hours / Days *" value={trUnits} onChange={(e) => setTrUnits(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-slate-300" />
          <input placeholder="Scheduled Date / Time" value={trDate} onChange={(e) => setTrDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
          <input placeholder="Notes / Document Language" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300" />
          <div className="sm:col-span-3 flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Booking</button>
          </div>
        </form>
      )}

      {editingTranslation && (
        <form onSubmit={handleSaveTranslationEdit} className="bg-white p-5 rounded-xl border-2 border-[#0A224E] space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0A224E]">Manage Translation Session &amp; Quotation: {editingTranslation.customerName}</h3>
            <button type="button" onClick={() => setEditingTranslation(null)} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-600 block mb-1">Scheduled Date</label>
              <input value={editingTranslation.scheduledDate || ''} onChange={(e) => setEditingTranslation({ ...editingTranslation, scheduledDate: e.target.value })} placeholder="e.g. 2026-12-20 09:30 CST" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Working Hours / Days</label>
              <input type="number" min={1} value={editingTranslation.hoursOrDays} onChange={(e) => setEditingTranslation({ ...editingTranslation, hoursOrDays: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Quotation Amount ($)</label>
              <input type="number" min={0} value={editingTranslation.quoteAmount ?? editingTranslation.totalAmount} onChange={(e) => setEditingTranslation({ ...editingTranslation, quoteAmount: Number(e.target.value), totalAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold" />
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Assigned Translator</label>
              <input value={editingTranslation.translatorName || ''} onChange={(e) => setEditingTranslation({ ...editingTranslation, translatorName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-600 block mb-1">Translated Document / Deliverable URL</label>
              <input value={editingTranslation.documentUrl || ''} onChange={(e) => setEditingTranslation({ ...editingTranslation, documentUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <textarea rows={2} placeholder="Session notes & instructions" value={editingTranslation.notes || ''} onChange={(e) => setEditingTranslation({ ...editingTranslation, notes: e.target.value })} className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div className="flex flex-wrap justify-between items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await sendAdminNotification(
                  {
                    channel: 'Email',
                    templateType: 'Translation Quotation',
                    recipientName: editingTranslation.customerName,
                    recipientAddress: editingTranslation.customerEmail,
                    subject: `Translation Quotation — ${editingTranslation.serviceType}`,
                    message: `Dear ${editingTranslation.customerName}, your quotation for ${editingTranslation.serviceType} (${editingTranslation.hoursOrDays} units) is $${editingTranslation.quoteAmount ?? editingTranslation.totalAmount}.`,
                    deliveryStatus: 'Sent',
                  },
                  actorRole,
                );
                notify(`Quotation emailed to ${editingTranslation.customerEmail}.`);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0A224E] text-[#0A224E] font-bold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Send Quotation Email
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditingTranslation(null)} className="px-4 py-1.5 rounded-lg border cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#EA580C] text-white font-bold cursor-pointer">Save Translation Update</button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-[#0A224E] flex items-center justify-between">
          <span>Translation Bookings &amp; Assignments</span>
          <span className="text-xs font-normal text-slate-500">{translationRequests.length} records</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="py-3 px-4">Client</th>
              <th className="py-3 px-4">Service &amp; Schedule</th>
              <th className="py-3 px-4">Hours / Quote</th>
              <th className="py-3 px-4">Translator</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {translationRequests.length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-slate-400">No translation bookings yet.</td></tr>
            ) : translationRequests.map((tr) => (
              <tr key={tr.id}>
                <td className="py-3 px-4">
                  <p className="font-bold text-[#0A224E]">{tr.customerName}</p>
                  <p className="text-slate-500">{tr.customerEmail}</p>
                </td>
                <td className="py-3 px-4">
                  <p className="font-semibold">{tr.serviceType}</p>
                  <p className="text-[11px] text-slate-500">{tr.scheduledDate || 'Schedule pending'}</p>
                </td>
                <td className="py-3 px-4 font-mono-tabular font-bold">
                  {tr.hoursOrDays} units · ${(tr.quoteAmount ?? tr.totalAmount).toLocaleString()}
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    defaultValue={tr.translatorName || ''}
                    placeholder="Assign translator"
                    onBlur={(e) => saveAdminRecord('translation_requests', tr.id, { translatorName: e.target.value }, actorRole, 'Assigned Translator')}
                    className="px-2 py-1 rounded border border-slate-300 text-xs w-32"
                  />
                </td>
                <td className="py-3 px-4">
                  <select
                    value={tr.paymentStatus}
                    onChange={(e) => saveAdminRecord('translation_requests', tr.id, { paymentStatus: e.target.value }, actorRole, 'Updated Translation Payment')}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Partial">Partial</option>
                    <option value="Paid">Paid</option>
                  </select>
                </td>
                <td className="py-3 px-4">
                  <select
                    value={tr.status}
                    onChange={(e) => saveAdminRecord('translation_requests', tr.id, { status: e.target.value }, actorRole, 'Updated Translation Status')}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {['New', 'Assigned', 'In Progress', 'Completed', 'Cancelled'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button type="button" onClick={() => setEditingTranslation(tr)} className="font-bold text-[#1D4ED8] hover:underline cursor-pointer">
                    Manage
                  </button>
                  <button type="button" onClick={() => deleteAdminRecord('translation_requests', tr.id, actorRole, 'Deleted Translation Request')} className="text-red-600 cursor-pointer">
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
};
