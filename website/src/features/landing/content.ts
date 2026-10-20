/** Landing page copy. Tax content stays authority-neutral: integrations are pluggable. */

export const NAV_ITEMS = [
  { label: "Features", href: "/#features" },
  { label: "Tax integrations", href: "/#tax-integrations" },
  { label: "Pricing", href: "/#pricing" },
  { label: "Contact", href: "/#contact" },
] as const;

export const HERO = {
  badge: "Billing, subscriptions & digital invoicing platform",
  titleBefore: "Billing software with",
  titleAccent: "tax authority integration",
  titleAfter: "and inventory built in",
  support:
    "One platform for invoicing, recurring client subscriptions, payments and inventory, with digital invoices submitted directly to your tax authorities. Multi-currency billing, a branded client portal and a billing API for your own systems.",
  ctaPrimary: { label: "Get access", href: "/#contact" },
  ctaSecondary: { label: "See tax integrations", href: "/#tax-integrations" },
  stats: [
    { value: "50+", label: "Active businesses" },
    { value: "Multi", label: "Tax authority integrations" },
    { value: "API", label: "Billing API access" },
  ],
} as const;

export const MARQUEE_ITEMS = [
  "Digital Invoicing",
  "Tax Authority Integrations",
  "Sales Tax Compliance",
  "Recurring Billing",
  "Client Subscriptions",
  "Inventory Management",
  "Billing API Keys",
  "Multi-currency Invoicing",
  "Branded Client Portal",
  "Receivables & Payables",
] as const;

export const TAX_INTEGRATIONS = {
  eyebrow: "Tax authority integrations",
  title: "Digital invoicing that files itself with your tax authorities",
  support:
    "Connect your business to one or more tax authorities and every invoice is submitted as a compliant digital invoice automatically. Sales tax, HS codes, buyer tax IDs and invoice types are handled for you, per line item and per authority. No manual uploads, no compliance risk.",
  points: [
    {
      title: "Multiple tax authorities, one invoice",
      desc: "Register with more than one authority. Each line item is filed with the right one, federal or provincial, goods or services.",
    },
    {
      title: "Automatic e-invoice submission",
      desc: "Sale invoices, credit notes and debit notes are submitted on creation, with sales tax, extra tax, further tax and withholding calculated for you.",
    },
    {
      title: "Submission status on every bill",
      desc: "Submitted, failed or skipped, tracked per authority with a full history log and timestamps.",
    },
  ],
} as const;

export const FEATURES = {
  eyebrow: "Platform features",
  title: "Everything your business needs to bill, collect and stay compliant",
  items: [
    {
      title: "Invoicing & digital invoices",
      desc: "Sale invoices, credit and debit notes with line items, tax breakdowns, custom numbering, PDF printing and email delivery.",
      icon: "receipt" as const,
    },
    {
      title: "Client subscriptions & recurring billing",
      desc: "Subscription plans with signup fees, proration and weekly, monthly or quarterly recurrence. Invoices are generated automatically.",
      icon: "credit-card" as const,
    },
    {
      title: "Inventory management",
      desc: "Products, warehouses, purchases, returns, opening stock and stock adjustments, with live stock levels and inventory reports.",
      icon: "package" as const,
    },
    {
      title: "Payments & receivables",
      desc: "Client receipts with partial payments and advances, supplier payments, cash accounts and a clear view of what you are owed and what you owe.",
      icon: "banknote" as const,
    },
    {
      title: "API keys & billing API",
      desc: "Create API keys and connect your website, app or ERP to create clients and billings programmatically.",
      icon: "key" as const,
    },
    {
      title: "Client portal customization",
      desc: "Your logo, colours and theme on a branded client portal where customers view invoices, subscriptions and payment history.",
      icon: "layout" as const,
    },
    {
      title: "Multi-currency billing",
      desc: "Invoice in any currency with automatic exchange-rate conversion to your base currency.",
      icon: "globe" as const,
    },
    {
      title: "Staff, roles & permissions",
      desc: "Add staff with granular access per resource and action. Staff collect payments and manage their work from their own portal.",
      icon: "shield" as const,
    },
    {
      title: "Imports, backups & audit logs",
      desc: "Import invoices, clients, products and suppliers from spreadsheets, export billing backups, and keep a full audit trail of every action.",
      icon: "activity" as const,
    },
  ],
} as const;

export const PRICING = {
  eyebrow: "Pricing",
  title: "Simple pricing",
  support:
    "Every plan includes digital invoicing and a tax authority integration. Pro connects to multiple tax authorities.",
  feeTitle: "One-time integration setup",
  feeBody:
    "Each tax authority integration has a one-time setup fee at onboarding. Our team handles credentials, testing and go-live for you.",
  plans: [
    {
      tier: "Starter",
      desc: "For small businesses moving to digital invoicing and tax compliance.",
      features: [
        "Digital invoicing & one tax authority integration",
        "Multi-currency billing",
        "Currency conversion",
        "Client portal",
        "Portal customization",
        "Payments, receivables & payables",
        "Data imports & billing backups",
      ],
      cta: "Get started",
      featured: false,
    },
    {
      tier: "Pro",
      desc: "For growing businesses with recurring revenue, stock, staff and system integrations to manage.",
      features: [
        "Everything in Starter",
        "Multiple tax authority integrations",
        "Client subscriptions & recurring billing",
        "Inventory management & payables",
        "API keys",
        "Staff management & staff portal",
        "Roles & permissions",
      ],
      cta: "Get started",
      featured: true,
    },
    {
      tier: "Custom",
      desc: "Pick exactly the features your business needs and pay only for those.",
      features: [
        "Choose any features, individually",
        "Pricing tailored to your selection",
        "Add or remove features as you grow",
      ],
      cta: "Contact us",
      featured: false,
    },
  ],
} as const;

export const CONTACT = {
  eyebrow: "Get access",
  title: "Ready to get started?",
  support:
    "We onboard businesses personally for a smooth setup. Reach out and our team will have you invoicing within 48 hours, tax authority integration included.",
  points: [
    {
      title: "Guided onboarding",
      desc: "No self-signup: we set up your account, invoice settings and tax integrations for you",
    },
    {
      title: "Live in 48 hours",
      desc: "We connect and test your tax authority integrations end to end.",
    },
    {
      title: "Dedicated support",
      desc: "Direct contact with our team throughout onboarding and beyond",
    },
  ],
  details: [
    {
      label: "Call or WhatsApp",
      value: "0346-5021686",
      href: "tel:+923465021686",
      icon: "phone" as const,
    },
    {
      label: "Office",
      value: "Office 06, 3rd Floor, Haq Center, Commercial Market, Rawalpindi",
      href: "https://www.google.com/maps/search/?api=1&query=Haq+Center+Commercial+Market+Rawalpindi",
      icon: "map" as const,
    },
  ],
  formTitle: "Send us a message",
  formDesc: "We'll get back to you within 24 hours.",
  plans: [
    { value: "starter", label: "Starter" },
    { value: "pro", label: "Pro" },
    { value: "custom", label: "Custom" },
  ],
} as const;
