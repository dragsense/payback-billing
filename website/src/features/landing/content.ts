/** Landing page copy. Tax content stays authority-neutral: integrations are pluggable. */

export const NAV_ITEMS = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/#contact" },
] as const;

export const HERO = {
  badge: "Billing and business management platform",
  titleBefore: "Run your",
  titleAccent: "billing, payments and stock",
  titleAfter: "from one place",
  support:
    "Invoice clients, collect payments, pay suppliers and track stock in one system, with your staff and clients each getting their own portal.",
  ctaPrimary: { label: "Get access", href: "/#contact" },
  ctaSecondary: { label: "See features", href: "/#features" },
  avatars: ["AT", "CT", "MF", "50+"],
  trust: { value: "50+ businesses", label: "already bill with Payback Billing" },
  highlights: [
    { icon: "shield" as const, label: "Tax-authority ready" },
    { icon: "currency" as const, label: "Multi-currency billing" },
    { icon: "support" as const, label: "Real human support" },
  ],
} as const;

/** Placeholder business and figures for the hero laptop — not a real customer. */
export const HERO_DASHBOARD = {
  product: "Payback Billing",
  business: { name: "Acme Traders", initials: "AT", email: "accounts@acme.pk" },
  nav: [
    { title: "Overview", items: ["Dashboard"] },
    { title: "Sales", items: ["Billings", "Clients", "Subscriptions"] },
    { title: "Finance", items: ["Cash and bank", "Receivables", "Receipts"] },
    { title: "Inventory", items: ["Products", "Purchases"] },
    { title: "System", items: ["Integrations", "API docs"] },
  ],
  activeNav: "Dashboard",
  search: "Search pages...",
  notifications: "3",
  title: "Business dashboard",
  subtitle: "Clients, staff, inventory, and billing at a glance",
  currency: "PKR",
  range: "Sep 21 – Oct 20, 2026",
  collectedCard: {
    label: "Collected",
    value: "PKR 3,462,500",
    note: "of PKR 4,820,000 billed across 64 billings",
    rateLabel: "Collection rate",
    rate: 71.8,
  },
  cards: [
    { label: "Pending", value: "PKR 1.14M", note: "32 awaiting payment", tone: "pending" },
    { label: "Overdue", value: "PKR 214K", note: "6 past due", tone: "overdue" },
  ],
  chart: {
    title: "Revenue trend",
    subtitle: "Billed and collected per day",
    billed: "Billed",
    collected: "Collected",
    yTicks: ["400K", "300K", "200K", "100K", "0"],
    xTicks: ["Sep 21", "Sep 26", "Oct 1", "Oct 6", "Oct 11", "Oct 16", "Oct 20"],
  },
  billed: [140, 150, 165, 160, 175, 190, 185, 200, 215, 210, 225, 240, 235, 250, 262, 258, 270, 285, 280, 295, 310, 305, 318, 330, 326, 340, 352, 348, 362, 375],
  collected: [90, 98, 108, 112, 120, 128, 132, 140, 150, 154, 162, 170, 174, 182, 190, 194, 202, 212, 216, 224, 232, 236, 244, 252, 256, 264, 272, 276, 284, 292],
  float: { title: "+ PKR 186,400", sub: "Payment received" },
  performance: {
    title: "Performance",
    rates: [
      { label: "Payment success rate", value: 81.3, note: "52 of 64 billings paid" },
      { label: "Client engagement", value: 92.0, note: "23 of 25 clients active" },
    ],
    rows: [
      { label: "Revenue this month", value: "PKR 4.82M" },
      { label: "Average billing", value: "PKR 75,300" },
      { label: "Filed with tax authorities", value: "61 of 64" },
    ],
  },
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

export const FEATURES = {
  eyebrow: "Platform features",
  title: "Everything in one place",
  support:
    "Billing, collections, inventory and compliance in one platform, so your team stops juggling spreadsheets.",
  cards: [
    {
      key: "invoicing",
      title: "Invoicing & sales documents",
      desc: "Every sales document you need, numbered your way and ready to send.",
      points: [
        "Invoices, receipts, credit notes, debit notes and sales returns",
        "Custom number series for each document type",
        "Print, PDF and email straight from the invoice",
        "Import from spreadsheets and back up your data",
      ],
    },
    {
      key: "tax",
      title: "Tax authority filing",
      desc: "Invoices filed with your tax authorities as they are raised.",
      points: [
        "Connect one or more authorities",
        "Each invoice line routed to the right one",
        "Filing status and history on every invoice",
      ],
    },
    {
      key: "subscriptions",
      title: "Subscriptions & client portal",
      desc: "Recurring plans that bill themselves, and a branded portal for your clients.",
      points: [
        "Weekly, monthly or quarterly cycles with proration",
        "Clients view invoices and payments under your branding",
        "Pause, resume or cancel any time",
      ],
    },
    {
      key: "receivables",
      title: "Payments, receivables & currencies",
      desc: "Know who owes you, in any currency.",
      points: [
        "Partial payments, advances and refunds",
        "Ageing by 30, 60 and 90+ days",
        "Bill in any currency, report in your base currency",
      ],
    },
    {
      key: "inventory",
      title: "Inventory",
      desc: "Stock that updates itself with every sale and purchase.",
      points: [
        "Opening stock, movements and adjustments",
        "Batch and expiry tracking",
        "Reorder, stock valuation and dead-stock reports",
      ],
    },
    {
      key: "reporting",
      title: "Team, reports & API",
      desc: "Your staff, your numbers and your other systems, all connected.",
      points: [
        "A staff portal with roles and permissions down to each action",
        "Dashboards for revenue, dues and stock",
        "Billing API with scoped keys for your website, app or ERP",
      ],
    },
  ],
} as const;

export const FAQ = {
  eyebrow: "FAQ",
  title: "Questions, answered",
  support: "Anything else? Send us a message and we will get back within a day.",
  items: [
    {
      q: "Which tax authorities are supported?",
      a: "Today we file with FBR (Federal Board of Revenue) for goods and PRA (Punjab Revenue Authority) for services, and more provincial authorities are being added. One business can be registered with several authorities at once: each invoice line is routed to the right one based on its sale type, and the tax rates, HS or service codes and buyer details each authority requires are filled in for you.",
    },
    {
      q: "Do I need technical knowledge to get started?",
      a: "No. Our team handles onboarding, credentials and testing. You only need your tax registration details.",
    },
    {
      q: "Can I import my existing clients and invoices?",
      a: "Yes. Clients, products, suppliers and invoices can be imported from spreadsheets during setup or any time later.",
    },
    {
      q: "What happens if a submission fails?",
      a: "The invoice is marked as failed with the reason, and you can fix and resend it. Every attempt is kept in its history.",
    },
    {
      q: "Can my customers see their invoices?",
      a: "Yes. Each client gets a branded portal to view invoices, subscriptions and payment history.",
    },
  ],
} as const;

export const PRICING = {
  eyebrow: "Pricing",
  title: "Simple pricing",
  support:
    "Start with what you need today and move up as your business grows.",
  /** Shown on every plan: only a tax authority integration carries a setup fee. */
  setupNote: "+ One-time setup fee if a tax authority integration is needed",
  plans: [
    {
      tier: "Starter",
      desc: "For small businesses moving to digital invoicing and tax compliance.",
      features: [
        "One tax authority integration",
        "Client portal",
        "Portal customization",
        "Payments & receivables",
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
  title: "Let's get you invoicing",
  support:
    "We onboard businesses personally for a smooth setup. Reach out and our team will get you invoicing quickly. Need tax authority integration? We have it live within 48 hours.",
  points: [
    {
      title: "Guided onboarding",
      desc: "We set up your account and integrations for you.",
    },
    {
      title: "Live in 48 hours",
      desc: "Tax authority integration connected and tested end to end.",
    },
    {
      title: "Dedicated support",
      desc: "A real person to talk to, always.",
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

export const FOOTER = {
  blurb:
    "Digital invoicing, recurring billing and tax authority filing in one place.",
  contactTitle: "Contact",
  legalTitle: "Legal",
} as const;
