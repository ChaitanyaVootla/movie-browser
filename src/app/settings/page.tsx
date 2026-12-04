import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Upload, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { getOwnProfileSettings } from "@/server/actions/profile";
import { PageMain } from "@/components/features/layout/page-main";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { SignInButton } from "@/components/features/auth";
import {
  BlockedUsersSettings,
  DeleteAccountSection,
  DisplayNameForm,
  FourFavoritesEditor,
  PrivacySettings,
  ProfileEditor,
  UsernameForm,
} from "@/components/features/settings";
import { ExportDataButton } from "@/components/features/settings/export-data-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // Layout template appends "- Movie Browser" — no brand suffix here
  title: "Settings",
};

/**
 * THE one place for account and profile settings (the profile page's
 * Settings button links here; there is no settings popup). The profile page
 * keeps only "Edit layout", which arranges its widgets in place.
 */
const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "four-favorites", label: "Favorites" },
  { id: "privacy", label: "Privacy" },
  { id: "data", label: "Your data" },
  { id: "delete-account", label: "Delete account" },
] as const;

export default async function SettingsPage() {
  const session = await auth();

  if (!session?.user) {
    return (
      <PageMain>
        <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col items-center justify-center gap-3 text-center">
          <UserCog className="h-8 w-8 text-muted-foreground" />
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Sign in to manage your profile.</p>
          <SignInButton message="Sign in to manage your profile" className="mt-1" />
        </div>
      </PageMain>
    );
  }

  const settings = await getOwnProfileSettings();

  return (
    <PageMain>
      <div className="mx-auto w-full max-w-2xl space-y-8 md:space-y-10">
        <header className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Settings</h1>
            {settings.username && (
              <Button asChild variant="outline" size="sm" className="h-10 gap-1.5">
                <Link href={`/u/${settings.username}`}>
                  View profile <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
          <nav aria-label="Settings sections" className="scrollbar-hide -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <ul className="flex gap-2">
              {SECTIONS.map((s) => (
                <li key={s.id} className="shrink-0">
                  <a
                    href={`#${s.id}`}
                    className="inline-flex h-10 items-center rounded-full bg-muted px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <section id="profile" className="scroll-mt-4 md:scroll-mt-20 space-y-4">
          <SectionHeading>Profile</SectionHeading>
          <DisplayNameForm currentName={settings.name} />
          <UsernameForm
            currentUsername={settings.username}
            previousUsernames={settings.previousUsernames}
          />
          <ProfileEditor settings={settings} />
        </section>

        <section id="four-favorites" className="scroll-mt-4 md:scroll-mt-20 space-y-4">
          <SectionHeading>Four Favorites</SectionHeading>
          <FourFavoritesEditor initial={settings.fourFavorites} />
        </section>

        <section id="privacy" className="scroll-mt-4 md:scroll-mt-20 space-y-4">
          <SectionHeading>Privacy</SectionHeading>
          <PrivacySettings defaults={settings.privacy} />
          <h3 className="pt-2 text-base font-semibold">Blocked &amp; muted</h3>
          <BlockedUsersSettings />
        </section>

        <section id="data" className="scroll-mt-4 md:scroll-mt-20 space-y-4">
          <SectionHeading>Your data</SectionHeading>
          <Link
            href="/settings/import"
            className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/30"
          >
            <Upload className="h-5 w-5 text-muted-foreground" />
            <span className="flex-1">
              <span className="block text-sm font-medium">Import from Letterboxd, Trakt or IMDb</span>
              <span className="block text-xs font-medium text-muted-foreground">
                Bring your full history — dates, rewatches, ratings, reviews.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
          </Link>
          <ExportDataButton />
        </section>

        <section id="delete-account" className="scroll-mt-4 md:scroll-mt-20 space-y-4">
          <SectionHeading>Delete account</SectionHeading>
          <DeleteAccountSection />
        </section>
      </div>
    </PageMain>
  );
}
