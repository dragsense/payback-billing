/** Exact copy from payback/frontend public home landing. */

export const NAV_ITEMS = [
  { label: "Features", href: "#features" },
  { label: "FBR", href: "#fbr" },
  { label: "Pricing", href: "#pricing" },
  { label: "Contact", href: "#contact" },
] as const;

export const HERO = {
  badge: "Pakistan's Billing Management Platform",
  titleBefore: "Manage clients, billing &",
  titleAccent: "Digital invoicing",
  titleAfter: "— all in one place",
  support:
    "The complete billing infrastructure for Pakistani businesses — multi-currency invoicing, seamless payment tracking, and fully automated FBR-compliant invoicing with NTN & SRO support.",
  ctaPrimary: { label: "Get access", href: "#contact" },
  ctaSecondary: { label: "See FBR integration", href: "#fbr" },
  stats: [
    { value: "50+", label: "Active businesses" },
    { value: "Partial", label: "Payments supported" },
    { value: "FBR", label: "Fully integrated" },
  ],
} as const;

export const MARQUEE_ITEMS = [
  "FBR DI API Integration",
  "NTN / STRN Support",
  "Multi-currency Billing",
  "Client Subscriptions",
  "Staff Management",
  "Import Billings",
  "Billing Backup & Export",
] as const;

export const FBR = {
  eyebrow: "FBR Integration",
  title: "Pakistan's only reliable platform with built-in Digital invoicing",
  support:
    "Every billing transaction is automatically submitted to FBR's DI API. Sales tax, SRO schedule, HS codes, NTN/CNIC — all handled for you. No manual work, no compliance risk.",
  points: [
    {
      title: "Auto invoice submission",
      desc: "Billings are pushed to FBR DI API on creation — Sale Invoices, Credit Notes, Debit Notes & STWH",
    },
    {
      title: "Sales tax, SRO & HS codes",
      desc: "Configured per subscription plan — SRO no., item no., extra tax, further tax & ST withheld",
    },
    {
      title: "FBR status badge on every bill",
      desc: "Submitted / Failed / Skipped tracked with full history log and timestamps",
    },
  ],
  feeTitle: "One-time Integration Fee",
  feeBody:
    "A one-time FBR setup fee is charged at onboarding to connect your business to the FBR DI API. Affordable, quick, and handled entirely by our team.",
} as const;

export const FEATURES = {
  eyebrow: "Platform features",
  title: "Everything your business needs",
  items: [
    {
      title: "Client Subscriptions",
      desc: "Flexible plans with signup fees, prorate billing, recurrence (weekly/monthly/quarterly).",
      icon: "credit-card" as const,
    },
    {
      title: "Multi-currency billing & payments",
      desc: "Create invoices in multi-currency with automatic conversion.",
      icon: "banknote" as const,
    },
    {
      title: "Roles & Permissions",
      desc: "Staff & Client — granular access per resource and action.",
      icon: "shield" as const,
    },
    {
      title: "Staff Management",
      desc: "Add staff members, collect payments and staff can manage their account independently on its portal.",
      icon: "user-plus" as const,
    },
    {
      title: "Activity & Audit Logs",
      desc: "Full audit trail on every action — logins, creates, updates, exports, FBR submissions, and background jobs.",
      icon: "activity" as const,
    },
    {
      title: "Client Portal",
      desc: "View subscription status, billing history, and manage their account independently.",
      icon: "layout" as const,
    },
  ],
} as const;

export const PRICING = {
  eyebrow: "Pricing",
  title: "Simple pricing",
  support: "All plans include a one-time FBR DI API integration fee at setup.",
  plans: [
    {
      tier: "Starter",
      desc: "For small businesses getting started with digital billing and FBR compliance.",
      features: [
        "FBR invoicing",
        "Multi-currency billing",
        "Conversions",
        "Client portal",
      ],
      cta: "Get started",
      featured: false,
    },
    {
      tier: "Pro",
      desc: "Growing businesses with Portal customization, and FBR compliance needs.",
      features: [
        "FBR invoicing",
        "Multi-currency billing",
        "Conversions",
        "Client portal",
        "Portal customization",
      ],
      cta: "Get started",
      featured: true,
    },
    {
      tier: "Enterprise",
      desc: "Large teams, with staff, subscriptions, and FBR compliance needs.",
      features: [
        "FBR invoicing",
        "Multi-currency billing",
        "Conversions",
        "Client portal",
        "Portal customization",
        "Client Subscriptions",
        "Staff Management and portal",
      ],
      cta: "Get started",
      featured: false,
    },
  ],
} as const;

export const CONTACT = {
  eyebrow: "Get access",
  title: "Ready to get started?",
  support:
    "We onboard businesses manually to ensure a smooth setup. Reach out and our team will have you up and running — including FBR integration — within 48 hours.",
  points: [
    {
      title: "Manual onboarding",
      desc: "No self-signup — we set up your account and FBR connection personally",
    },
    {
      title: "FBR connected in 48 hours",
      desc: "We handle the entire FBR DI API connection.",
    },
    {
      title: "Dedicated support",
      desc: "Direct contact with our team throughout onboarding and beyond",
    },
  ],
  formTitle: "Send us a message",
  formDesc: "We'll get back to you within 24 hours.",
  plans: [
    { value: "starter", label: "Starter" },
    { value: "pro", label: "Pro" },
    { value: "enterprise", label: "Enterprise" },
    { value: "custom", label: "Custom" },
  ],
} as const;
