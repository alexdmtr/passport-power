import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  passportList,
  getPassportByCode,
  getPassportDetail,
} from "@/lib/passport-data";
import { PassportExplorer } from "@/components/passport/passport-explorer";

type Params = { slug?: string[] };

/**
 * The selection lives in the route segment: `/` is the landing hero and
 * `/[code]` (lowercased ISO2, e.g. `/de`) is a selected passport. Using an
 * optional catch-all keeps both on one route, so the client explorer stays
 * mounted across navigations and the hero→result animation is preserved — while
 * the server still owns the detail (the CSV never crosses to the client).
 */

// Prerender the landing page plus every passport page at build time.
export function generateStaticParams(): Params[] {
  return [
    { slug: [] },
    ...passportList
      .filter((p) => p.code)
      .map((p) => ({ slug: [p.code!.toLowerCase()] })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const code = slug?.[0];
  if (!code) return {};

  const passport = getPassportByCode(code);
  if (!passport) return {};
  const detail = getPassportDetail(passport.name);
  if (!detail) return {};

  const title = `How powerful is the ${passport.name} passport?`;
  const description = `The ${passport.name} passport reaches ${detail.score} destinations without arranging a visa beforehand. See the full visa breakdown and global mobility score.`;
  return { title, description, openGraph: { title, description } };
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;

  // More than one segment can't be a passport code.
  if (slug && slug.length > 1) notFound();

  const code = slug?.[0];
  const selected = code ? getPassportByCode(code) : null;
  // A code in the URL that doesn't resolve is a real 404, not the hero.
  if (code && !selected) notFound();

  const detail = selected ? getPassportDetail(selected.name) : null;

  return (
    <div className="flex min-h-svh flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
        <PassportExplorer
          passports={passportList}
          initialSelected={selected ?? undefined}
          initialDetail={detail}
        />
      </main>
      <footer className="text-muted-foreground border-t px-6 py-6 text-center text-[13px]">
        Data from the{" "}
        <a
          href="https://github.com/ilyankou/passport-index-dataset"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary font-medium underline-offset-4 hover:underline"
        >
          Passport Index dataset
        </a>
        . For reference only.
      </footer>
    </div>
  );
}
