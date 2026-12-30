import {
  CURRENT_SCHEMA_VERSION,
  type ActivityItem,
  type AutomationRule,
  type CrmGoal,
  type CrmModuleId,
  type CrmRecord,
  type DashboardWidget,
  type FieldDefinition,
  type HealthScoreRuleConfig,
  type IndustryType,
  type LeadConversionConfig,
  type LtvRuleConfig,
  type ObjectDefinition,
  type PipelineStage,
  type SavedView,
  type SegmentDefinition,
  type TaskItem,
  type TeamMember,
  type TeamSize,
  type Workspace,
  type WorkspaceBundle,
} from '@/types/crm';
import { calculateLineItemTotal, generateId } from '@/lib/formatters';

export interface OnboardingGoalOption {
  id: CrmModuleId;
  label: string;
  description: string;
}

export const ONBOARDING_GOALS: OnboardingGoalOption[] = [
  {
    id: 'operational',
    label: 'Manage daily sales & support',
    description: 'Sales pipeline, support tickets, and simple if-this-then-that automations.',
  },
  {
    id: 'analytical',
    label: 'Analyse customers & revenue',
    description: 'Dashboards, conversion funnel, revenue trends, and custom chart widgets.',
  },
  {
    id: 'collaborative',
    label: 'Coordinate with my team',
    description: 'Shared activity timeline, @mentions, assignees, and team roles.',
  },
  {
    id: 'strategic',
    label: 'Build long-term loyalty',
    description: 'Customer segments, Lifetime Value (LTV), health scores, and goals.',
  },
];

export const INDUSTRY_OPTIONS: { id: IndustryType; label: string; tagline: string }[] = [
  { id: 'real_estate', label: 'Real Estate', tagline: 'Properties, site visits, buyers & bookings' },
  { id: 'education', label: 'Education / Coaching', tagline: 'Enquiries, students, courses & admissions' },
  { id: 'clinic', label: 'Clinic / Healthcare', tagline: 'Patients, appointments, treatments & billing' },
  { id: 'retail', label: 'Retail / E-commerce', tagline: 'Customers, orders, catalog & support' },
  { id: 'manufacturing', label: 'Manufacturing / B2B', tagline: 'Accounts, RFQs, quotes & distributors' },
  { id: 'services', label: 'Services / Agency', tagline: 'Clients, projects, retainers & deliverables' },
  { id: 'other', label: 'Other', tagline: 'Custom-labelled workspace tailored to your field' },
];

export interface TemplatePreviewSummary {
  workspaceName: string;
  industryLabel: string;
  objects: { singular: string; plural: string; hasPipeline: boolean }[];
  modules: CrmModuleId[];
}

interface IndustryPreset {
  defaultWorkspaceName: string;
  accentColor: string;
  contactSingular: string;
  contactPlural: string;
  companySingular: string;
  companyPlural: string;
  dealSingular: string;
  dealPlural: string;
  leadSingular: string;
  leadPlural: string;
  productSingular: string;
  productPlural: string;
  dealStages: PipelineStage[];
  customObject?: {
    idSuffix: string;
    slug: string;
    singularName: string;
    pluralName: string;
    icon: string;
    fields: FieldDefinition[];
    records: Record<string, unknown>[];
  };
  sampleContacts: Record<string, unknown>[];
  sampleCompanies: Record<string, unknown>[];
  sampleLeads: Record<string, unknown>[];
  sampleDeals: Record<string, unknown>[];
  sampleProducts: Record<string, unknown>[];
  sampleTickets: Record<string, unknown>[];
}

const DEFAULT_LEAD_STAGES: PipelineStage[] = [
  { id: 'new', label: 'New', color: '#6366f1', order: 0 },
  { id: 'contacted', label: 'Contacted', color: '#0ea5e9', order: 1 },
  { id: 'qualified', label: 'Qualified', color: '#10b981', order: 2 },
  { id: 'converted', label: 'Converted', color: '#8b5cf6', order: 3, isWon: true },
  { id: 'lost', label: 'Unqualified', color: '#64748b', order: 4, isLost: true },
];

const DEFAULT_TICKET_STAGES: PipelineStage[] = [
  { id: 'open', label: 'Open', color: '#ef4444', order: 0 },
  { id: 'in_progress', label: 'In Progress', color: '#f59e0b', order: 1 },
  { id: 'waiting', label: 'Waiting on Customer', color: '#6366f1', order: 2 },
  { id: 'resolved', label: 'Resolved', color: '#10b981', order: 3, isWon: true },
];

const INDUSTRY_PRESETS: Record<IndustryType, IndustryPreset> = {
  real_estate: {
    defaultWorkspaceName: 'Aashiyana Realty CRM',
    accentColor: '#0F766E',
    contactSingular: 'Buyer',
    contactPlural: 'Buyers',
    companySingular: 'Developer',
    companyPlural: 'Developers',
    dealSingular: 'Site Visit & Booking',
    dealPlural: 'Bookings',
    leadSingular: 'Enquiry',
    leadPlural: 'Enquiries',
    productSingular: 'Unit Package',
    productPlural: 'Unit Packages',
    dealStages: [
      { id: 'shortlisted', label: 'Shortlisted', color: '#6366f1', order: 0 },
      { id: 'visit_scheduled', label: 'Site Visit Scheduled', color: '#0ea5e9', order: 1 },
      { id: 'negotiation', label: 'Price Negotiation', color: '#f59e0b', order: 2 },
      { id: 'token_paid', label: 'Token Paid (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'dropped', label: 'Dropped', color: '#64748b', order: 4, isLost: true },
    ],
    customObject: {
      idSuffix: 'properties',
      slug: 'properties',
      singularName: 'Property',
      pluralName: 'Properties',
      icon: 'Building2',
      fields: [
        { id: 'f_prop_name', key: 'name', label: 'Property Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
        { id: 'f_prop_city', key: 'city', label: 'City / Locality', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
        { id: 'f_prop_type', key: 'property_type', label: 'Type', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2, options: [
          { id: '3bhk', label: '3 BHK Apartment', color: '#0ea5e9' },
          { id: 'villa', label: 'Villa', color: '#8b5cf6' },
          { id: 'commercial', label: 'Commercial', color: '#f59e0b' },
        ] },
        { id: 'f_prop_price', key: 'asking_price', label: 'Asking Price', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
        { id: 'f_prop_rera', key: 'rera_verified', label: 'RERA Verified', type: 'checkbox', showInTable: true, showInDetail: true, showInCreateForm: true, order: 4 },
      ],
      records: [
        { name: 'Skyline Crest 3BHK - Indiranagar', city: 'Bengaluru', property_type: '3bhk', asking_price: 18500000, rera_verified: true },
        { name: 'Emerald Greens Villa - Baner', city: 'Pune', property_type: 'villa', asking_price: 32000000, rera_verified: true },
        { name: 'Solitaire Business Hub', city: 'Mumbai', property_type: 'commercial', asking_price: 24500000, rera_verified: true },
      ],
    },
    sampleContacts: [
      { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', phone: '+91 98000 10001', city: 'Bengaluru', source: '99acres' },
      { name: 'Priya Nair', email: 'priya.nair@example.com', phone: '+91 98000 10002', city: 'Pune', source: 'Referral' },
      { name: 'Rohan Kulkarni', email: 'rohan.k@example.com', phone: '+91 98000 10003', city: 'Mumbai', source: 'Website' },
    ],
    sampleCompanies: [
      { name: 'Prestige Horizon Buildcon', city: 'Bengaluru', industry: 'Residential', website: 'https://example.com' },
      { name: 'Sahyadri Infra Group', city: 'Pune', industry: 'Townships', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Ananya Iyer', email: 'ananya.iyer@example.com', phone: '+91 98000 20001', source: 'MagicBricks', budget: 17500000, stage: 'new' },
      { name: 'Vikramaditya Rao', email: 'vikram.rao@example.com', phone: '+91 98000 20002', source: 'Walk-in', budget: 29000000, stage: 'qualified' },
    ],
    sampleDeals: [
      { name: 'Indiranagar 3BHK Booking - Aarav', amount: 18500000, stage: 'negotiation', close_date: '2027-01-15' },
      { name: 'Baner Villa Token - Priya', amount: 32000000, stage: 'token_paid', close_date: '2026-12-20' },
      { name: 'BKC Office Suite - Rohan', amount: 24500000, stage: 'visit_scheduled', close_date: '2027-02-05' },
    ],
    sampleProducts: [
      { name: '3 BHK Premium Flooring Upgrade', sku: 'RE-UPG-01', price: 450000, category: 'Upgrade' },
      { name: 'Covered EV Parking Bay', sku: 'RE-PRK-02', price: 350000, category: 'Amenity' },
    ],
    sampleTickets: [
      { name: 'RERA Agreement Copy Request', priority: 'medium', stage: 'open' },
      { name: 'Possession Handover Checklist', priority: 'high', stage: 'in_progress' },
    ],
  },

  education: {
    defaultWorkspaceName: 'VidyaPath Academy CRM',
    accentColor: '#4F46E5',
    contactSingular: 'Student',
    contactPlural: 'Students',
    companySingular: 'Partner School',
    companyPlural: 'Partner Schools',
    dealSingular: 'Admission',
    dealPlural: 'Admissions',
    leadSingular: 'Enquiry',
    leadPlural: 'Enquiries',
    productSingular: 'Course',
    productPlural: 'Courses',
    dealStages: [
      { id: 'counselled', label: 'Counselled', color: '#6366f1', order: 0 },
      { id: 'demo_attended', label: 'Demo Attended', color: '#0ea5e9', order: 1 },
      { id: 'docs_submitted', label: 'Docs Submitted', color: '#f59e0b', order: 2 },
      { id: 'enrolled', label: 'Enrolled (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'withdrawn', label: 'Withdrawn', color: '#64748b', order: 4, isLost: true },
    ],
    customObject: {
      idSuffix: 'batches',
      slug: 'batches',
      singularName: 'Batch',
      pluralName: 'Batches',
      icon: 'GraduationCap',
      fields: [
        { id: 'f_bat_name', key: 'name', label: 'Batch Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
        { id: 'f_bat_mode', key: 'mode', label: 'Mode', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1, options: [
          { id: 'online', label: 'Live Online', color: '#0ea5e9' },
          { id: 'hybrid', label: 'Hybrid', color: '#8b5cf6' },
          { id: 'offline', label: 'Classroom', color: '#10b981' },
        ] },
        { id: 'f_bat_start', key: 'start_date', label: 'Start Date', type: 'date', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
        { id: 'f_bat_seats', key: 'seats', label: 'Max Seats', type: 'number', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
      ],
      records: [
        { name: 'JEE Foundation Jan 2027', mode: 'hybrid', start_date: '2027-01-10', seats: 60 },
        { name: 'Full-Stack Cohort 14', mode: 'online', start_date: '2027-01-20', seats: 40 },
      ],
    },
    sampleContacts: [
      { name: 'Siddharth Verma', email: 'siddharth.v@example.com', phone: '+91 98000 30001', city: 'Jaipur', source: 'YouTube' },
      { name: 'Meera Deshmukh', email: 'meera.d@example.com', phone: '+91 98000 30002', city: 'Pune', source: 'Referral' },
      { name: 'Kavita Patel', email: 'kavita.p@example.com', phone: '+91 98000 30003', city: 'Ahmedabad', source: 'Instagram' },
    ],
    sampleCompanies: [
      { name: 'Nalanda Junior College', city: 'Pune', industry: 'K-12', website: 'https://example.com' },
      { name: 'Saraswati Vidya Mandir', city: 'Jaipur', industry: 'High School', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Nikhil Joshi', email: 'nikhil.j@example.com', phone: '+91 98000 31001', source: 'Scholarship Test', budget: 85000, stage: 'contacted' },
      { name: 'Divya Menon', email: 'divya.m@example.com', phone: '+91 98000 31002', source: 'Webinar', budget: 65000, stage: 'new' },
    ],
    sampleDeals: [
      { name: 'JEE 2-Year Program - Siddharth', amount: 145000, stage: 'enrolled', close_date: '2026-12-24' },
      { name: 'Data Science Bootcamp - Meera', amount: 78000, stage: 'docs_submitted', close_date: '2027-01-08' },
      { name: 'NEET Crash Course - Kavita', amount: 42000, stage: 'demo_attended', close_date: '2027-01-12' },
    ],
    sampleProducts: [
      { name: 'JEE 2-Year Classroom + Online', sku: 'EDU-JEE-2Y', price: 145000, category: 'Test Prep' },
      { name: 'Full-Stack Web Cohort', sku: 'EDU-FSW-01', price: 78000, category: 'Upskilling' },
    ],
    sampleTickets: [
      { name: 'LMS Login Password Reset', priority: 'low', stage: 'resolved' },
      { name: 'Fee Instalment Receipt Missing', priority: 'high', stage: 'open' },
    ],
  },

  clinic: {
    defaultWorkspaceName: 'Swasthya Care Clinic CRM',
    accentColor: '#0284C7',
    contactSingular: 'Patient',
    contactPlural: 'Patients',
    companySingular: 'Corporate Partner',
    companyPlural: 'Corporate Partners',
    dealSingular: 'Treatment Plan',
    dealPlural: 'Treatment Plans',
    leadSingular: 'Appointment Request',
    leadPlural: 'Appointment Requests',
    productSingular: 'Procedure / Service',
    productPlural: 'Procedures',
    dealStages: [
      { id: 'consulted', label: 'Consultation Done', color: '#6366f1', order: 0 },
      { id: 'plan_shared', label: 'Plan Shared', color: '#0ea5e9', order: 1 },
      { id: 'scheduled', label: 'Procedure Scheduled', color: '#f59e0b', order: 2 },
      { id: 'completed', label: 'Completed (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'cancelled', label: 'Cancelled', color: '#64748b', order: 4, isLost: true },
    ],
    sampleContacts: [
      { name: 'Rajeshwari Iyer', email: 'rajeshwari.i@example.com', phone: '+91 98000 40001', city: 'Chennai', source: 'Practo' },
      { name: 'Arjun Malhotra', email: 'arjun.m@example.com', phone: '+91 98000 40002', city: 'Gurugram', source: 'Walk-in' },
      { name: 'Sneha Reddy', email: 'sneha.r@example.com', phone: '+91 98000 40003', city: 'Hyderabad', source: 'Referral' },
    ],
    sampleCompanies: [
      { name: 'TechPark Wellness Tie-up', city: 'Hyderabad', industry: 'IT Corporate', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Karan Kapoor', email: 'karan.k@example.com', phone: '+91 98000 41001', source: 'Google Maps', budget: 18000, stage: 'new' },
    ],
    sampleDeals: [
      { name: 'Dental Implant Plan - Rajeshwari', amount: 48000, stage: 'completed', close_date: '2026-12-22' },
      { name: 'Physiotherapy 12-Session Pack - Arjun', amount: 18000, stage: 'scheduled', close_date: '2027-01-05' },
    ],
    sampleProducts: [
      { name: 'Comprehensive Health Checkup', sku: 'CLN-CHK-01', price: 4500, category: 'Diagnostics' },
      { name: 'Dental Implant Package', sku: 'CLN-DNT-02', price: 48000, category: 'Dental' },
    ],
    sampleTickets: [
      { name: 'Lab Report PDF Request', priority: 'medium', stage: 'open' },
    ],
  },

  retail: {
    defaultWorkspaceName: 'BazaarCraft Retail CRM',
    accentColor: '#D97706',
    contactSingular: 'Customer',
    contactPlural: 'Customers',
    companySingular: 'Wholesale Buyer',
    companyPlural: 'Wholesale Buyers',
    dealSingular: 'Order',
    dealPlural: 'Orders',
    leadSingular: 'Subscriber',
    leadPlural: 'Subscribers',
    productSingular: 'Product',
    productPlural: 'Products',
    dealStages: [
      { id: 'cart', label: 'Cart / Quote', color: '#6366f1', order: 0 },
      { id: 'confirmed', label: 'Confirmed', color: '#0ea5e9', order: 1 },
      { id: 'dispatched', label: 'Dispatched', color: '#f59e0b', order: 2 },
      { id: 'delivered', label: 'Delivered (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'returned', label: 'Returned', color: '#64748b', order: 4, isLost: true },
    ],
    sampleContacts: [
      { name: 'Pooja Agarwal', email: 'pooja.a@example.com', phone: '+91 98000 50001', city: 'Jaipur', source: 'Instagram' },
      { name: 'Manish Tiwari', email: 'manish.t@example.com', phone: '+91 98000 50002', city: 'Lucknow', source: 'Website' },
      { name: 'Neha Bansal', email: 'neha.b@example.com', phone: '+91 98000 50003', city: 'Delhi', source: 'WhatsApp' },
    ],
    sampleCompanies: [
      { name: 'Kala Emporium Boutique', city: 'Jaipur', industry: 'Apparel', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Ritu Saxena', email: 'ritu.s@example.com', phone: '+91 98000 51001', source: 'Festive Sale', budget: 12000, stage: 'qualified' },
    ],
    sampleDeals: [
      { name: 'Festive Gift Hamper Bulk Order - Pooja', amount: 125000, stage: 'delivered', close_date: '2026-12-18' },
      { name: 'Handloom Saree Collection - Neha', amount: 34500, stage: 'dispatched', close_date: '2027-01-03' },
    ],
    sampleProducts: [
      { name: 'Jaipuri Block-Print Gift Box', sku: 'RTL-GFT-01', price: 2500, category: 'Gifting' },
      { name: 'Chanderi Silk Stole', sku: 'RTL-STL-04', price: 3200, category: 'Apparel' },
    ],
    sampleTickets: [
      { name: 'Size Exchange Request #1042', priority: 'medium', stage: 'in_progress' },
    ],
  },

  manufacturing: {
    defaultWorkspaceName: 'BharatForge B2B CRM',
    accentColor: '#2563EB',
    contactSingular: 'Buyer Contact',
    contactPlural: 'Buyer Contacts',
    companySingular: 'Account',
    companyPlural: 'Accounts',
    dealSingular: 'RFQ / Order',
    dealPlural: 'RFQs & Orders',
    leadSingular: 'Trade Lead',
    leadPlural: 'Trade Leads',
    productSingular: 'SKU / Part',
    productPlural: 'SKUs & Parts',
    dealStages: [
      { id: 'rfq', label: 'RFQ Received', color: '#6366f1', order: 0 },
      { id: 'sample', label: 'Sample Approved', color: '#0ea5e9', order: 1 },
      { id: 'po_review', label: 'PO Negotiation', color: '#f59e0b', order: 2 },
      { id: 'po_won', label: 'PO Issued (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'closed_lost', label: 'Lost', color: '#64748b', order: 4, isLost: true },
    ],
    sampleContacts: [
      { name: 'Suresh Deshpande', email: 'suresh.d@example.com', phone: '+91 98000 60001', city: 'Pune', source: 'IndiaMART' },
      { name: 'Harishchandra Mehta', email: 'harish.m@example.com', phone: '+91 98000 60002', city: 'Ahmedabad', source: 'Trade Expo' },
    ],
    sampleCompanies: [
      { name: 'Deccan Auto Components Pvt Ltd', city: 'Pune', industry: 'Automotive', website: 'https://example.com' },
      { name: 'Gujarat Precision Valves', city: 'Ahmedabad', industry: 'Industrial', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Prakash Nair', email: 'prakash.n@example.com', phone: '+91 98000 61001', source: 'TradeIndia', budget: 1850000, stage: 'contacted' },
    ],
    sampleDeals: [
      { name: 'Q1 CNC Bracket Supply - Deccan Auto', amount: 2400000, stage: 'po_won', close_date: '2026-12-26' },
      { name: 'SS316 Valve Batch - Gujarat Precision', amount: 950000, stage: 'po_review', close_date: '2027-01-18' },
    ],
    sampleProducts: [
      { name: 'CNC Machined Aluminium Bracket', sku: 'MFG-CNC-101', price: 1200, category: 'Components' },
      { name: 'SS316 Industrial Valve 2-inch', sku: 'MFG-VLV-204', price: 4750, category: 'Valves' },
    ],
    sampleTickets: [
      { name: 'MTC Certificate Needed for Batch #88', priority: 'high', stage: 'open' },
    ],
  },

  services: {
    defaultWorkspaceName: 'KaryaStudio Agency CRM',
    accentColor: '#7C3AED',
    contactSingular: 'Client Contact',
    contactPlural: 'Client Contacts',
    companySingular: 'Client',
    companyPlural: 'Clients',
    dealSingular: 'Project',
    dealPlural: 'Projects',
    leadSingular: 'Inbound Lead',
    leadPlural: 'Inbound Leads',
    productSingular: 'Service Retainer',
    productPlural: 'Services',
    dealStages: [
      { id: 'discovery', label: 'Discovery', color: '#6366f1', order: 0 },
      { id: 'proposal', label: 'Proposal Sent', color: '#0ea5e9', order: 1 },
      { id: 'review', label: 'Contract Review', color: '#f59e0b', order: 2 },
      { id: 'active', label: 'Signed (Won)', color: '#10b981', order: 3, isWon: true },
      { id: 'lost', label: 'Lost', color: '#64748b', order: 4, isLost: true },
    ],
    sampleContacts: [
      { name: 'Aditi Rao', email: 'aditi.r@example.com', phone: '+91 98000 70001', city: 'Bengaluru', source: 'LinkedIn' },
      { name: 'Varun Chopra', email: 'varun.c@example.com', phone: '+91 98000 70002', city: 'Mumbai', source: 'Referral' },
    ],
    sampleCompanies: [
      { name: 'FinEdge Payments India', city: 'Bengaluru', industry: 'Fintech', website: 'https://example.com' },
      { name: 'D2C Brew Co.', city: 'Mumbai', industry: 'Consumer Brand', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Tanvi Shah', email: 'tanvi.s@example.com', phone: '+91 98000 71001', source: 'LinkedIn', budget: 450000, stage: 'qualified' },
    ],
    sampleDeals: [
      { name: 'Brand & Web Revamp - FinEdge', amount: 850000, stage: 'active', close_date: '2026-12-21' },
      { name: 'Performance Marketing Q1 - D2C Brew', amount: 360000, stage: 'proposal', close_date: '2027-01-10' },
    ],
    sampleProducts: [
      { name: 'UI/UX Design Sprint (4 Weeks)', sku: 'SRV-DES-01', price: 350000, category: 'Design' },
      { name: 'Growth Retainer (Monthly)', sku: 'SRV-GRW-02', price: 120000, category: 'Marketing' },
    ],
    sampleTickets: [
      { name: 'Staging Server Access for QA', priority: 'medium', stage: 'open' },
    ],
  },

  other: {
    defaultWorkspaceName: 'My Business CRM',
    accentColor: '#4F46E5',
    contactSingular: 'Contact',
    contactPlural: 'Contacts',
    companySingular: 'Company',
    companyPlural: 'Companies',
    dealSingular: 'Deal',
    dealPlural: 'Deals',
    leadSingular: 'Lead',
    leadPlural: 'Leads',
    productSingular: 'Product',
    productPlural: 'Products',
    dealStages: [
      { id: 'qualified', label: 'Qualified', color: '#6366f1', order: 0 },
      { id: 'proposal', label: 'Proposal', color: '#0ea5e9', order: 1 },
      { id: 'negotiation', label: 'Negotiation', color: '#f59e0b', order: 2 },
      { id: 'won', label: 'Won', color: '#10b981', order: 3, isWon: true },
      { id: 'lost', label: 'Lost', color: '#64748b', order: 4, isLost: true },
    ],
    sampleContacts: [
      { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', phone: '+91 98000 80001', city: 'Bengaluru', source: 'Website' },
      { name: 'Priya Nair', email: 'priya.nair@example.com', phone: '+91 98000 80002', city: 'Mumbai', source: 'Referral' },
    ],
    sampleCompanies: [
      { name: 'IndusTech Solutions Pvt Ltd', city: 'Bengaluru', industry: 'Technology', website: 'https://example.com' },
    ],
    sampleLeads: [
      { name: 'Rohan Kulkarni', email: 'rohan.k@example.com', phone: '+91 98000 81001', source: 'Inbound', budget: 250000, stage: 'new' },
    ],
    sampleDeals: [
      { name: 'Annual Service Contract - IndusTech', amount: 450000, stage: 'won', close_date: '2026-12-23' },
      { name: 'Pilot Deployment - Priya', amount: 180000, stage: 'negotiation', close_date: '2027-01-14' },
    ],
    sampleProducts: [
      { name: 'Standard Annual Plan', sku: 'GEN-STD-01', price: 150000, category: 'Subscription' },
    ],
    sampleTickets: [
      { name: 'Onboarding Walkthrough Request', priority: 'low', stage: 'open' },
    ],
  },
};

export function computeRecommendedModules(
  goals: CrmModuleId[],
  teamSize: TeamSize
): Record<CrmModuleId, boolean> {
  const set = new Set(goals);
  return {
    operational: set.has('operational') || goals.length === 0,
    analytical: set.has('analytical'),
    // "Just me" hides team features by default unless user explicitly enables later
    collaborative: teamSize === 'just_me' ? false : set.has('collaborative'),
    strategic: set.has('strategic'),
  };
}

export function getTemplatePreview(
  industry: IndustryType,
  customIndustryLabel: string | undefined,
  goals: CrmModuleId[],
  teamSize: TeamSize
): TemplatePreviewSummary {
  const preset = INDUSTRY_PRESETS[industry];
  const modulesMap = computeRecommendedModules(goals, teamSize);
  const enabledList = (Object.keys(modulesMap) as CrmModuleId[]).filter((k) => modulesMap[k]);

  const industryLabel =
    industry === 'other' && customIndustryLabel?.trim()
      ? customIndustryLabel.trim()
      : INDUSTRY_OPTIONS.find((i) => i.id === industry)?.label ?? 'Custom';

  const objects: TemplatePreviewSummary['objects'] = [
    { singular: preset.leadSingular, plural: preset.leadPlural, hasPipeline: true },
    { singular: preset.contactSingular, plural: preset.contactPlural, hasPipeline: false },
    { singular: preset.companySingular, plural: preset.companyPlural, hasPipeline: false },
    { singular: preset.dealSingular, plural: preset.dealPlural, hasPipeline: true },
    { singular: preset.productSingular, plural: preset.productPlural, hasPipeline: false },
    { singular: 'Quote', plural: 'Quotes', hasPipeline: false },
    { singular: 'Ticket', plural: 'Tickets', hasPipeline: true },
  ];

  if (preset.customObject) {
    objects.splice(2, 0, {
      singular: preset.customObject.singularName,
      plural: preset.customObject.pluralName,
      hasPipeline: false,
    });
  }

  return {
    workspaceName:
      industry === 'other' && customIndustryLabel?.trim()
        ? `${customIndustryLabel.trim()} CRM`
        : preset.defaultWorkspaceName,
    industryLabel,
    objects,
    modules: enabledList,
  };
}

/**
 * Creates a strictly minimal blank workspace:
 * ONLY Contacts object, NO dummy records, NO additional enabled modules.
 */
export function createBlankWorkspaceBundle(params: {
  workspaceName?: string;
  industry?: IndustryType;
  customIndustryLabel?: string;
  teamSize?: TeamSize;
  ownerName?: string;
  ownerEmail?: string;
}): WorkspaceBundle {
  const now = new Date().toISOString();
  const workspaceId = generateId('ws');
  const contactsObjId = `obj_contacts_${workspaceId}`;

  const contactsObj: ObjectDefinition = {
    id: contactsObjId,
    workspaceId,
    slug: 'contacts',
    singularName: 'Contact',
    pluralName: 'Contacts',
    icon: 'Users',
    isSystem: true,
    hidden: false,
    navOrder: 0,
    primaryFieldKey: 'name',
    hasPipeline: false,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'email', label: 'Email', type: 'email', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'phone', label: 'Phone', type: 'phone', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: generateId('fld'), key: 'city', label: 'City', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
    ],
  };

  const workspace: Workspace = {
    id: workspaceId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name: params.workspaceName?.trim() || 'Blank Workspace',
    logoText: (params.workspaceName?.trim() || 'B')[0].toUpperCase(),
    accentColor: '#4F46E5',
    themeMode: 'light',
    industry: params.industry ?? 'other',
    customIndustryLabel: params.customIndustryLabel,
    teamSize: params.teamSize ?? 'just_me',
    enabledModules: {
      operational: false,
      analytical: false,
      collaborative: false,
      strategic: false,
    },
    createdAt: now,
    updatedAt: now,
  };

  const owner: TeamMember = {
    id: generateId('mem'),
    workspaceId,
    name: params.ownerName || 'Workspace Owner',
    email: params.ownerEmail || 'owner@example.com',
    role: 'admin',
    title: 'Owner',
    avatarColor: '#4F46E5',
    active: true,
    createdAt: now,
  };

  const defaultView: SavedView = {
    id: generateId('view'),
    workspaceId,
    objectId: contactsObjId,
    name: 'All Contacts',
    type: 'table',
    filters: [],
    isDefault: true,
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    workspace,
    teamMembers: [owner],
    objects: [contactsObj],
    views: [defaultView],
    widgets: [],
    records: [],
    activities: [],
    tasks: [],
    automations: [],
    goals: [],
    segments: [],
  };
}

/**
 * Builds a complete, realistic Indian-seeded WorkspaceBundle for an industry template.
 */
export function createTemplateWorkspaceBundle(params: {
  industry: IndustryType;
  customIndustryLabel?: string;
  goals: CrmModuleId[];
  teamSize: TeamSize;
  ownerName?: string;
  ownerEmail?: string;
}): WorkspaceBundle {
  const now = new Date().toISOString();
  const preset = INDUSTRY_PRESETS[params.industry];
  const workspaceId = generateId('ws');
  const enabledModules = computeRecommendedModules(params.goals, params.teamSize);

  const workspaceName =
    params.industry === 'other' && params.customIndustryLabel?.trim()
      ? `${params.customIndustryLabel.trim()} CRM`
      : preset.defaultWorkspaceName;

  const workspace: Workspace = {
    id: workspaceId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name: workspaceName,
    logoText: workspaceName[0].toUpperCase(),
    accentColor: preset.accentColor,
    themeMode: 'light',
    industry: params.industry,
    customIndustryLabel: params.customIndustryLabel,
    teamSize: params.teamSize,
    enabledModules,
    createdAt: now,
    updatedAt: now,
  };

  // Team members
  const ownerId = generateId('mem');
  const teamMembers: TeamMember[] = [
    {
      id: ownerId,
      workspaceId,
      name: params.ownerName || 'Raghavendra Menon',
      email: params.ownerEmail || 'raghav@example.com',
      role: 'admin',
      title: 'Founder / Admin',
      avatarColor: preset.accentColor,
      active: true,
      createdAt: now,
    },
  ];

  let secondMemberId = ownerId;
  if (params.teamSize !== 'just_me') {
    secondMemberId = generateId('mem');
    teamMembers.push(
      {
        id: secondMemberId,
        workspaceId,
        name: 'Shruti Kulkarni',
        email: 'shruti@example.com',
        role: 'manager',
        title: 'Sales Manager',
        avatarColor: '#0EA5E9',
        active: true,
        createdAt: now,
      },
      {
        id: generateId('mem'),
        workspaceId,
        name: 'Karthik Subramanian',
        email: 'karthik@example.com',
        role: 'member',
        title: 'Customer Success',
        avatarColor: '#10B981',
        active: true,
        createdAt: now,
      }
    );
  }

  // Object IDs
  const leadsId = `obj_leads_${workspaceId}`;
  const contactsId = `obj_contacts_${workspaceId}`;
  const companiesId = `obj_companies_${workspaceId}`;
  const dealsId = `obj_deals_${workspaceId}`;
  const productsId = `obj_products_${workspaceId}`;
  const quotesId = `obj_quotes_${workspaceId}`;
  const ticketsId = `obj_tickets_${workspaceId}`;

  const leadsObj: ObjectDefinition = {
    id: leadsId,
    workspaceId,
    slug: 'leads',
    singularName: preset.leadSingular,
    pluralName: preset.leadPlural,
    icon: 'UserPlus',
    isSystem: true,
    hidden: false,
    navOrder: 0,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    stages: DEFAULT_LEAD_STAGES,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'email', label: 'Email', type: 'email', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'phone', label: 'Phone', type: 'phone', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: generateId('fld'), key: 'source', label: 'Lead Source', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
      { id: generateId('fld'), key: 'budget', label: 'Est. Value', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: true, order: 4 },
      { id: generateId('fld'), key: 'stage', label: 'Status', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 5, options: DEFAULT_LEAD_STAGES.map((s) => ({ id: s.id, label: s.label, color: s.color })) },
    ],
  };

  const contactsObj: ObjectDefinition = {
    id: contactsId,
    workspaceId,
    slug: 'contacts',
    singularName: preset.contactSingular,
    pluralName: preset.contactPlural,
    icon: 'Users',
    isSystem: true,
    hidden: false,
    navOrder: 1,
    primaryFieldKey: 'name',
    hasPipeline: false,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'email', label: 'Email', type: 'email', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'phone', label: 'Phone', type: 'phone', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: generateId('fld'), key: 'city', label: 'City', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
      { id: generateId('fld'), key: 'source', label: 'Source', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 4 },
      { id: generateId('fld'), key: 'company', label: preset.companySingular, type: 'relation', relationObjectId: companiesId, showInTable: true, showInDetail: true, showInCreateForm: true, order: 5 },
    ],
  };

  const companiesObj: ObjectDefinition = {
    id: companiesId,
    workspaceId,
    slug: 'companies',
    singularName: preset.companySingular,
    pluralName: preset.companyPlural,
    icon: 'Building',
    isSystem: true,
    hidden: false,
    navOrder: 2,
    primaryFieldKey: 'name',
    hasPipeline: false,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'city', label: 'City', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'industry', label: 'Segment', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: generateId('fld'), key: 'website', label: 'Website', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
    ],
  };

  const dealsObj: ObjectDefinition = {
    id: dealsId,
    workspaceId,
    slug: 'deals',
    singularName: preset.dealSingular,
    pluralName: preset.dealPlural,
    icon: 'Briefcase',
    isSystem: true,
    hidden: false,
    navOrder: 3,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    stages: preset.dealStages,
    dateFieldKey: 'close_date',
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Title', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'amount', label: 'Value', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'stage', label: 'Stage', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2, options: preset.dealStages.map((s) => ({ id: s.id, label: s.label, color: s.color })) },
      { id: generateId('fld'), key: 'close_date', label: 'Expected Close', type: 'date', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
      { id: generateId('fld'), key: 'contact', label: preset.contactSingular, type: 'relation', relationObjectId: contactsId, showInTable: true, showInDetail: true, showInCreateForm: true, order: 4 },
    ],
  };

  const productsObj: ObjectDefinition = {
    id: productsId,
    workspaceId,
    slug: 'products',
    singularName: preset.productSingular,
    pluralName: preset.productPlural,
    icon: 'Package',
    isSystem: true,
    hidden: false,
    navOrder: 4,
    primaryFieldKey: 'name',
    hasPipeline: false,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Name', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'sku', label: 'SKU', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'price', label: 'Unit Price', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: generateId('fld'), key: 'category', label: 'Category', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
    ],
  };

  const quotesObj: ObjectDefinition = {
    id: quotesId,
    workspaceId,
    slug: 'quotes',
    singularName: 'Quote',
    pluralName: 'Quotes',
    icon: 'FileText',
    isSystem: true,
    hidden: false,
    navOrder: 5,
    primaryFieldKey: 'name',
    hasPipeline: false,
    dateFieldKey: 'valid_until',
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Quote Title', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'contact', label: preset.contactSingular, type: 'relation', relationObjectId: contactsId, showInTable: true, showInDetail: true, showInCreateForm: true, order: 1 },
      { id: generateId('fld'), key: 'total_amount', label: 'Grand Total', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: false, order: 2 },
      { id: generateId('fld'), key: 'valid_until', label: 'Valid Until', type: 'date', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
    ],
  };

  const ticketsObj: ObjectDefinition = {
    id: ticketsId,
    workspaceId,
    slug: 'tickets',
    singularName: 'Ticket',
    pluralName: 'Tickets',
    icon: 'LifeBuoy',
    isSystem: true,
    hidden: false,
    navOrder: 6,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    stages: DEFAULT_TICKET_STAGES,
    fields: [
      { id: generateId('fld'), key: 'name', label: 'Subject', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 0, isSystem: true },
      { id: generateId('fld'), key: 'priority', label: 'Priority', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 1, options: [
        { id: 'low', label: 'Low', color: '#64748b' },
        { id: 'medium', label: 'Medium', color: '#f59e0b' },
        { id: 'high', label: 'High', color: '#ef4444' },
      ] },
      { id: generateId('fld'), key: 'stage', label: 'Status', type: 'select', showInTable: true, showInDetail: true, showInCreateForm: true, order: 2, options: DEFAULT_TICKET_STAGES.map((s) => ({ id: s.id, label: s.label, color: s.color })) },
      { id: generateId('fld'), key: 'contact', label: preset.contactSingular, type: 'relation', relationObjectId: contactsId, showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
    ],
  };

  const objects: ObjectDefinition[] = [
    leadsObj,
    contactsObj,
    companiesObj,
    dealsObj,
    productsObj,
    quotesObj,
    ticketsObj,
  ];

  // Optional industry-specific custom object
  const records: CrmRecord[] = [];
  if (preset.customObject) {
    const customObjId = `obj_${preset.customObject.idSuffix}_${workspaceId}`;
    objects.push({
      id: customObjId,
      workspaceId,
      slug: preset.customObject.slug,
      singularName: preset.customObject.singularName,
      pluralName: preset.customObject.pluralName,
      icon: preset.customObject.icon,
      isSystem: false,
      hidden: false,
      navOrder: 2.5,
      primaryFieldKey: 'name',
      hasPipeline: false,
      fields: preset.customObject.fields,
    });
    for (const data of preset.customObject.records) {
      records.push({
        id: generateId('rec'),
        workspaceId,
        objectId: customObjId,
        data,
        assigneeId: ownerId,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Seed companies
  const companyIds: string[] = [];
  for (const data of preset.sampleCompanies) {
    const id = generateId('rec');
    companyIds.push(id);
    records.push({
      id,
      workspaceId,
      objectId: companiesId,
      data,
      assigneeId: ownerId,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Seed contacts
  const contactIds: string[] = [];
  preset.sampleContacts.forEach((data, idx) => {
    const id = generateId('rec');
    contactIds.push(id);
    records.push({
      id,
      workspaceId,
      objectId: contactsId,
      data: {
        ...data,
        company: companyIds[idx % companyIds.length],
      },
      assigneeId: idx % 2 === 0 ? ownerId : secondMemberId,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Seed leads
  preset.sampleLeads.forEach((data, idx) => {
    records.push({
      id: generateId('rec'),
      workspaceId,
      objectId: leadsId,
      data,
      assigneeId: idx % 2 === 0 ? ownerId : secondMemberId,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Seed deals
  preset.sampleDeals.forEach((data, idx) => {
    records.push({
      id: generateId('rec'),
      workspaceId,
      objectId: dealsId,
      data: {
        ...data,
        contact: contactIds[idx % contactIds.length],
      },
      assigneeId: idx % 2 === 0 ? ownerId : secondMemberId,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Seed products
  const productRecs: CrmRecord[] = [];
  preset.sampleProducts.forEach((data) => {
    const rec: CrmRecord = {
      id: generateId('rec'),
      workspaceId,
      objectId: productsId,
      data,
      createdAt: now,
      updatedAt: now,
    };
    productRecs.push(rec);
    records.push(rec);
  });

  // Seed 1 sample Quote with QuoteLineItems
  if (productRecs.length > 0 && contactIds.length > 0) {
    const p0 = productRecs[0];
    const unitPrice = Number(p0.data.price ?? 10000);
    const lineItem = {
      id: generateId('qli'),
      productRecordId: p0.id,
      productName: String(p0.data.name ?? 'Item'),
      quantity: 2,
      unitPrice,
      discountPercent: 5,
      taxPercent: 18,
      total: calculateLineItemTotal({
        quantity: 2,
        unitPrice,
        discountPercent: 5,
        taxPercent: 18,
      }),
    };
    records.push({
      id: generateId('rec'),
      workspaceId,
      objectId: quotesId,
      data: {
        name: `QT-2027-001 — ${preset.sampleContacts[0].name}`,
        contact: contactIds[0],
        total_amount: lineItem.total,
        valid_until: '2027-01-31',
      },
      lineItems: [lineItem],
      assigneeId: ownerId,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Seed tickets
  preset.sampleTickets.forEach((data, idx) => {
    records.push({
      id: generateId('rec'),
      workspaceId,
      objectId: ticketsId,
      data: {
        ...data,
        contact: contactIds[idx % contactIds.length],
      },
      assigneeId: secondMemberId,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Default Saved Views
  const views: SavedView[] = objects.map((obj) => ({
    id: generateId('view'),
    workspaceId,
    objectId: obj.id,
    name: `All ${obj.pluralName}`,
    type: obj.hasPipeline ? 'kanban' : 'table',
    filters: [],
    isDefault: true,
  }));

  // Dashboard Widgets
  const widgets: DashboardWidget[] = [
    {
      id: generateId('wid'),
      workspaceId,
      title: `Total ${preset.dealPlural}`,
      type: 'kpi',
      objectId: dealsId,
      metric: 'sum',
      metricFieldKey: 'amount',
      order: 0,
      width: 'half',
    },
    {
      id: generateId('wid'),
      workspaceId,
      title: `Active ${preset.leadPlural}`,
      type: 'kpi',
      objectId: leadsId,
      metric: 'count',
      order: 1,
      width: 'half',
    },
    {
      id: generateId('wid'),
      workspaceId,
      title: `${preset.dealSingular} Pipeline Funnel`,
      type: 'funnel',
      objectId: dealsId,
      metric: 'sum',
      metricFieldKey: 'amount',
      groupByFieldKey: 'stage',
      order: 2,
      width: 'half',
      moduleRequired: 'analytical',
    },
    {
      id: generateId('wid'),
      workspaceId,
      title: `${preset.leadPlural} by Source`,
      type: 'pie',
      objectId: leadsId,
      metric: 'count',
      groupByFieldKey: 'source',
      order: 3,
      width: 'half',
      moduleRequired: 'analytical',
    },
  ];

  // Activities & Tasks
  const activities: ActivityItem[] = contactIds[0]
    ? [
        {
          id: generateId('act'),
          workspaceId,
          recordId: contactIds[0],
          objectId: contactsId,
          type: 'call',
          title: 'Introductory discovery call',
          body: 'Discussed requirements and shared initial brochure.',
          createdBy: ownerId,
          createdAt: now,
        },
      ]
    : [];

  const tasks: TaskItem[] = [
    {
      id: generateId('tsk'),
      workspaceId,
      title: `Follow up with ${preset.sampleContacts[0]?.name ?? 'client'}`,
      dueDate: '2027-01-05',
      completed: false,
      priority: 'high',
      linkedRecordId: contactIds[0],
      linkedObjectId: contactsId,
      assigneeId: ownerId,
      createdAt: now,
    },
  ];

  // Operational Automation
  const wonStage = preset.dealStages.find((s) => s.isWon);
  const automations: AutomationRule[] = wonStage
    ? [
        {
          id: generateId('auto'),
          workspaceId,
          name: `Create onboarding task when ${preset.dealSingular} is ${wonStage.label}`,
          enabled: true,
          trigger: { type: 'stage_changed', objectId: dealsId, stageId: wonStage.id },
          action: { type: 'create_task', taskTitle: `Send welcome kit & invoice` },
        },
      ]
    : [];

  // Strategic Goals, Segments, LTV & Health Rules
  const goals: CrmGoal[] = [
    {
      id: generateId('goal'),
      workspaceId,
      title: `Q1 ${preset.dealSingular} Revenue Target`,
      objectId: dealsId,
      metric: 'sum',
      metricFieldKey: 'amount',
      targetValue: 5000000,
      dueDate: '2027-03-31',
    },
  ];

  const segments: SegmentDefinition[] = [
    {
      id: generateId('seg'),
      workspaceId,
      name: 'Referral Champions',
      objectId: contactsId,
      filters: [{ fieldKey: 'source', operator: 'equals', value: 'Referral' }],
      color: '#10b981',
      description: 'Customers acquired via word-of-mouth referrals.',
    },
  ];

  const ltvRule: LtvRuleConfig = {
    id: generateId('ltv'),
    workspaceId,
    targetObjectId: contactsId,
    mode: 'sum_related_records',
    sourceObjectId: dealsId,
    relationFieldKey: 'contact',
    amountFieldKey: 'amount',
    onlyWonStage: true,
  };

  const healthScoreRule: HealthScoreRuleConfig = {
    id: generateId('hlt'),
    workspaceId,
    targetObjectId: contactsId,
    baseScore: 50,
    recentActivityBonus: 25,
    recentActivityDays: 14,
    openTicketPenalty: 15,
    ticketObjectId: ticketsId,
    ticketRelationFieldKey: 'contact',
    ticketClosedStageIds: ['resolved'],
    highValueThreshold: 100000,
    highValueBonus: 25,
  };

  const leadConversionConfig: LeadConversionConfig = {
    id: generateId('lcv'),
    workspaceId,
    sourceObjectId: leadsId,
    targetContactObjectId: contactsId,
    targetDealObjectId: dealsId,
    contactFieldMappings: [
      { sourceFieldKey: 'name', targetFieldKey: 'name' },
      { sourceFieldKey: 'email', targetFieldKey: 'email' },
      { sourceFieldKey: 'phone', targetFieldKey: 'phone' },
      { sourceFieldKey: 'source', targetFieldKey: 'source' },
    ],
    dealFieldMappings: [
      { sourceFieldKey: 'name', targetFieldKey: 'name' },
      { sourceFieldKey: 'budget', targetFieldKey: 'amount' },
    ],
    statusFieldKey: 'stage',
    convertedStatusValue: 'converted',
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    workspace,
    teamMembers,
    objects,
    views,
    widgets,
    records,
    activities,
    tasks,
    automations,
    goals,
    segments,
    ltvRule,
    healthScoreRule,
    leadConversionConfig,
  };
}
