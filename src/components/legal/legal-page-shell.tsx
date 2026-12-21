import Link from "next/link";
import { Building2, FileText, Info, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { LEGAL_META, type LegalCallout, type LegalSection } from "@/lib/legal-content";

export type LegalDocKind = "terms" | "privacy" | "imprint";

interface LegalPageShellProps {
  docKind: LegalDocKind;
  title: string;
  subtitle: string;
  sections: readonly LegalSection[];
}

function CalloutBox({ callout }: { callout: LegalCallout }) {
  const styles =
    callout.tone === "privacy"
      ? {
          wrap: "bg-secondary-container/45 ring-1 ring-secondary/30 text-on-secondary-container",
          icon: <Lock className="w-4 h-4 text-secondary shrink-0 mt-0.5" />,
        }
      : callout.tone === "disclosure"
        ? {
            wrap: "bg-surface-sandstone/75 ring-1 ring-border-stone/70 text-on-surface",
            icon: <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />,
          }
        : {
            wrap: "bg-surface-container-low/80 ring-1 ring-border-stone/65 text-on-surface",
            icon: <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />,
          };

  return (
    <div className={`rounded-xl p-4 flex items-start gap-3 ${styles.wrap}`}>
      {styles.icon}
      <div className="space-y-1 text-xs leading-relaxed">
        <div className="font-display font-bold text-on-surface">{callout.title}</div>
        <p className="text-on-surface-variant">{callout.body}</p>
      </div>
    </div>
  );
}

const DOC_NAV_ITEMS: ReadonlyArray<{
  kind: LegalDocKind;
  href: string;
  label: string;
  icon: typeof FileText;
  iconClass: string;
}> = [
  { kind: "terms", href: "/terms", label: "Terms of Use", icon: FileText, iconClass: "text-primary" },
  {
    kind: "privacy",
    href: "/privacy",
    label: "Privacy Policy",
    icon: ShieldCheck,
    iconClass: "text-secondary",
  },
  {
    kind: "imprint",
    href: "/imprint",
    label: "Legal Notice",
    icon: Building2,
    iconClass: "text-primary",
  },
];

function DocSwitcher({ docKind }: { docKind: LegalDocKind }) {
  return (
    <nav
      aria-label="Legal documents"
      className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-sandstone/75 ring-1 ring-border-stone/50 flex-wrap"
    >
      {DOC_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = docKind === item.kind;
        return (
          <Link
            key={item.kind}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              active
                ? "bg-surface-container-lowest text-on-surface shadow-xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${item.iconClass}`} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function LegalPageShell({ docKind, title, subtitle, sections }: LegalPageShellProps) {
  return (
    <div className="facie-ambient-canvas min-h-dvh w-full flex flex-col">
      <PublicHeader />

      <main className="w-full flex-1 pt-6 pb-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col gap-6">
          <header className="rounded-2xl bg-surface-container-lowest/90 ring-1 ring-border-stone/70 shadow-xs p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-sandstone/85 text-on-surface-variant text-[11px] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
                <span>Legal &amp; Trust · Last updated {LEGAL_META.lastUpdated}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
                {title}
              </h1>
              <p className="text-sm text-on-surface-variant leading-relaxed">{subtitle}</p>
            </div>
            <div className="shrink-0">
              <DocSwitcher docKind={docKind} />
            </div>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-6 items-start">
            <aside className="lg:sticky lg:top-6 rounded-2xl bg-surface-container-lowest/85 ring-1 ring-border-stone/60 p-4 hidden lg:flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant px-2">
                On this page
              </div>
              <nav aria-label="Section index" className="flex flex-col gap-0.5">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="px-2 py-1.5 rounded-lg text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors leading-snug"
                  >
                    {section.title}
                  </a>
                ))}
              </nav>
            </aside>

            <article className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-xs p-5 sm:p-8 flex flex-col gap-8">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 flex flex-col gap-3 pb-7 border-b border-border-stone/40 last:border-b-0 last:pb-0"
                >
                  <h2 className="font-display text-lg font-bold text-on-surface tracking-tight">
                    {section.title}
                  </h2>

                  {section.callout && <CalloutBox callout={section.callout} />}

                  {section.paragraphs.map((paragraph, idx) => (
                    <p key={idx} className="text-sm text-on-surface-variant leading-relaxed">
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-on-surface-variant leading-relaxed">
                      {section.bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </article>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
