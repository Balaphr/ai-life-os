// Public brand + navigation constants shared by the header, footer and SEO helpers.

export const site = {
  name: "UtilityHub",
  tagline: "Your Everyday Digital Toolbox.",
  description:
    "Access powerful online tools for PDFs, images, text, development and everyday calculations. Fast, simple and available anywhere.",
  heroHeadline: "Everything You Need. One Simple Platform.",
  heroSubtext:
    "Access powerful online tools for PDFs, images, text, development and everyday calculations. Fast, simple and available anywhere.",
  email: "support@utilityhub.local",
};

export const categoryOrder = ["pdf", "image", "text", "developer", "calculator"];

export const categoryLabels: Record<string, string> = {
  pdf: "PDF & Document Tools",
  image: "Image Tools",
  text: "Text Tools",
  developer: "Developer Tools",
  calculator: "Calculators & Converters",
};

export const mainNav = [
  { href: "/tools", label: "All Tools" },
  { href: "/tools/pdf", label: "PDF" },
  { href: "/tools/image", label: "Images" },
  { href: "/tools/developer", label: "Developers" },
  { href: "/pricing", label: "Pricing" },
];

export const legalLinks = [
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact Us" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/cookies", label: "Cookie Policy" },
];

export const planFeatures: Record<string, string[]> = {
  free: ["Access to basic tools", "Limited processing", "Standard file-size limits", "7-day history", "No API access"],
  starter: ["Higher processing limits", "Larger files", "30-day processing history", "More daily usage", "Standard support"],
  pro: ["Everything in Starter", "Batch processing where supported", "More processing capacity", "Saved workflows", "90-day history"],
  business: ["Everything in Pro", "Higher usage allowances", "Advanced reports", "Priority processing", "Business support"],
  agency: ["Everything in Business", "Highest usage allowances", "API access", "Client workspaces", "White-label reporting"],
};
