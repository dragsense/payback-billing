/**
 * Terms and privacy copy. Kept short and tied to what the platform actually
 * does: tenant-isolated business data, tax authority submissions, email and
 * push notifications, audit logs, backups and API keys.
 */

export type LegalSection = {
  title: string;
  body?: string;
  points?: string[];
};

export type LegalDocument = {
  title: string;
  description: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

export const LEGAL_UPDATED = "17 October 2026";

export const TERMS: LegalDocument = {
  title: "Terms & Conditions",
  description:
    "The terms that govern use of our billing, subscription, digital invoicing and inventory platform.",
  updated: LEGAL_UPDATED,
  intro:
    "These terms govern your use of our billing platform, including the business portal, client and staff portals, APIs and the website. By creating an account or using the service, you agree to them on behalf of yourself and the business you represent.",
  sections: [
    {
      title: "1. The service",
      body: "We provide software for invoicing, digital invoices, client subscriptions and recurring billing, payments, receivables and payables, inventory, client portals and API access. The features available to you depend on your plan.",
    },
    {
      title: "2. Accounts and access",
      points: [
        "Accounts are set up by our team during onboarding. You must give accurate business and contact information.",
        "You are responsible for everyone you give access to, including staff and clients, and for the roles and permissions you assign.",
        "Keep passwords, two-factor codes and API keys confidential. Tell us immediately if you suspect unauthorised access.",
      ],
    },
    {
      title: "3. Your data and responsibilities",
      points: [
        "You own the data you put into the platform: your business, clients, invoices, products, payments and files.",
        "You are responsible for the accuracy of invoices, tax rates, tax IDs and other details you enter, and for having the right to process your clients' information.",
        "You must not use the service for unlawful activity, to send spam, or to upload malicious content.",
      ],
    },
    {
      title: "4. Tax authority integrations",
      points: [
        "When you enable an integration, invoices are submitted to the tax authority using the credentials you provide. You authorise us to make these submissions on your behalf.",
        "Submission results come from the tax authority. We show each status and keep a history, but we do not control their systems, availability or decisions.",
        "You remain responsible for your tax compliance and filings. The platform is a tool, not tax or legal advice.",
      ],
    },
    {
      title: "5. API keys",
      body: "API keys give programmatic access to your business account. Requests made with your keys are treated as made by you. Rotate or revoke a key at any time from your portal, and do not share keys publicly or embed them in client-side code.",
    },
    {
      title: "6. Plans, fees and payment",
      points: [
        "Fees are set by your plan and any one-time integration setup fees agreed at onboarding.",
        "Fees are payable in advance for each billing period and are non-refundable unless we agree otherwise in writing.",
        "We may suspend access to an account with overdue payments after giving notice.",
      ],
    },
    {
      title: "7. Availability and support",
      body: "We work to keep the service available and secure, but we do not guarantee uninterrupted operation. Planned maintenance and third-party outages, including tax authority systems, may affect availability. Technical support is available through the contact details below.",
    },
    {
      title: "8. Suspension and termination",
      body: "You may stop using the service at any time. We may suspend or close an account that breaches these terms. After closure, you may request an export of your data within a reasonable period, after which it may be deleted from our systems and backups.",
    },
    {
      title: "9. Liability",
      body: "To the extent the law allows, we are not liable for indirect or consequential losses, lost profits or data loss caused by your own actions. Our total liability for any claim is limited to the fees you paid us in the three months before the claim.",
    },
    {
      title: "10. Changes and governing law",
      body: "We may update these terms. Material changes will be announced on the website or by email before they take effect. These terms are governed by the laws of Pakistan, and disputes fall under the courts of Rawalpindi.",
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: "Privacy Policy",
  description:
    "How we collect, use, store and protect personal and business data on our billing platform.",
  updated: LEGAL_UPDATED,
  intro:
    "This policy explains what information we collect, why we collect it and how we protect it. For data you store about your own clients, you act as the controller and we process it on your behalf to provide the service.",
  sections: [
    {
      title: "1. Information we collect",
      points: [
        "Account details: name, email, phone and password (stored hashed), and two-factor settings.",
        "Business details: company name, address, tax registration numbers, logo, branding and invoice settings.",
        "Business records you create: clients, invoices, credit and debit notes, subscriptions, receipts, payments, suppliers, products and stock.",
        "Files you upload, such as logos, attachments and data import spreadsheets.",
        "Usage and security data: activity and audit logs of actions, with IP address, browser information and timestamps.",
        "Website enquiries: the name, business, email, phone, plan and message you send through the contact form.",
      ],
    },
    {
      title: "2. How we use it",
      points: [
        "To provide the service: generating invoices, running subscriptions, tracking payments and stock, and showing your client portal.",
        "To submit digital invoices to the tax authorities you connect, as you instruct.",
        "To send emails and in-app or push notifications, such as invoices, receipts, sign-in codes and account alerts.",
        "To secure accounts, prevent abuse and investigate problems, using audit logs.",
        "To respond to enquiries and provide support.",
      ],
    },
    {
      title: "3. Sharing",
      body: "We do not sell personal data. We share it only as needed to run the service: with tax authorities when you enable an integration, with email, hosting, storage and push notification providers that process data for us, and when required by law.",
    },
    {
      title: "4. Isolation and security",
      points: [
        "Each business's data is kept separate and is only accessible to users that business authorises.",
        "Access is controlled by roles and permissions, with optional two-factor sign-in.",
        "Passwords are hashed, traffic is encrypted in transit, and sessions use secure cookies with CSRF protection.",
        "API keys can be revoked at any time, and key use is logged.",
      ],
    },
    {
      title: "5. Cookies and local storage",
      body: "We use essential cookies to keep you signed in and protect against cross-site request forgery. Your browser's local storage remembers preferences such as theme and language. We do not use advertising cookies.",
    },
    {
      title: "6. Retention and backups",
      body: "We keep your data while your account is active. Deleted records may be kept for a short period so they can be restored, and backups are kept for a limited time for recovery. Temporary files such as data imports are cleaned up automatically. When an account is closed, its data is deleted after any export period, unless the law requires us to keep it.",
    },
    {
      title: "7. Your rights",
      body: "You can view and update most of your information in the portal. You may ask us for a copy of your data, a correction, or deletion of your account by contacting us. Clients of a business should contact that business first, as it controls their records.",
    },
    {
      title: "8. Changes",
      body: "We may update this policy as the service changes. We will post the new version here with its date, and notify you of significant changes.",
    },
  ],
};
