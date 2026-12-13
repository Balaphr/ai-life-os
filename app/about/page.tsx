import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolIcon } from "@/components/icons";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("About Us", "Learn about UtilityHub, the everyday digital toolbox for everyone.", "/about");

const values = [
  { icon: "Zap", title: "Fast", text: "Tools should feel instant. We optimise every utility for speed and keep pages lightweight." },
  { icon: "ShieldCheck", title: "Private", text: "Files are processed in your browser wherever possible. We collect the minimum data needed to run the service." },
  { icon: "Users", title: "Open", text: "Anyone can start using UtilityHub without an account. We believe useful tools should be easy to reach." },
  { icon: "BadgeCheck", title: "Reliable", text: "Every utility is tested against real-world inputs, including large files and edge cases." },
];

export default function AboutPage() {
  return (
    <div className="container-x py-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "About Us", href: "/about" }]} />
      <div className="mx-auto max-w-3xl">
        <h1 className="section-title">Your Everyday Digital Toolbox</h1>
        <p className="mt-4 text-base leading-7 text-surface-600 dark:text-surface-300">
          UtilityHub brings essential digital utilities together in one fast, modern platform. Instead of installing desktop software or jumping between
          dozens of websites, you can merge a PDF, compress an image, clean a text list or convert a unit in seconds — right in your browser.
        </p>
        <p className="mt-4 text-base leading-7 text-surface-600 dark:text-surface-300">
          We serve individuals, freelancers, developers and teams around the world. Our goal is simple: remove friction from everyday digital tasks while
          respecting your privacy and keeping the service affordable.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {values.map((value) => (
            <div key={value.title} className="card p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                <ToolIcon name={value.icon} className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-semibold text-surface-900 dark:text-white">{value.title}</h2>
              <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">{value.text}</p>
            </div>
          ))}
        </div>

        <div className="card mt-10 p-6">
          <h2 className="text-lg font-semibold text-surface-900 dark:text-white">What&apos;s next</h2>
          <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">
            We are expanding the library with more utilities, team workspaces, API access and deeper integrations. Have a suggestion?{" "}
            <Link href="/contact" className="link">Tell us what you need</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
