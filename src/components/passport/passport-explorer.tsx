"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { List, Map } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MOBILITY_CATS,
  STAT_ORDER,
  type Cat,
  type PassportDetail,
  type PassportListItem,
} from "@/lib/passport";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PassportCombobox } from "./passport-combobox";
import { ScoreSummary } from "./score-summary";
import { StatGrid } from "./stat-grid";
import { MobileCategorySwitcher } from "./mobile-category-switcher";
import { MobilePassportBar } from "./mobile-passport-bar";
import { DestinationList } from "./destination-list";
import { ResultSkeleton } from "./result-skeleton";

// The map pulls in d3-geo + the bundled TopoJSON; keep it out of the initial
// bundle and load it only once a passport is selected.
const WorldMap = dynamic(
  () => import("./world-map").then((m) => m.WorldMap),
  {
    ssr: false,
    loading: () => (
      <div className="bg-card ring-foreground/10 mt-1 aspect-[800/412] w-full animate-pulse rounded-xl ring-1" />
    ),
  },
);

type ViewMode = "map" | "list";

/** Route for a passport (lowercased ISO2 code); the landing hero is `/`. */
function hrefFor(passport: PassportListItem): string {
  return passport.code ? `/${passport.code.toLowerCase()}` : "/";
}

export function PassportExplorer({
  passports,
  initialSelected,
  initialDetail,
}: {
  passports: PassportListItem[];
  initialSelected?: PassportListItem;
  initialDetail?: PassportDetail | null;
}) {
  const router = useRouter();
  // Navigation is a transition so React keeps the current passport on screen
  // while the next one's detail loads (server-owned by the route).
  const [isPending, startTransition] = useTransition();

  // The route owns the selection + detail. `pending` is the optimistic target
  // during a transition, so the hero can collapse and the skeleton can show
  // before the new route resolves.
  const [pending, setPending] = useState<PassportListItem | undefined>();
  const selected = initialSelected ?? pending;
  const detail = initialDetail ?? null;
  // Clear the optimistic target once the route catches up to it (also handles
  // browser back/forward, where the URL changes without going through select).
  useEffect(() => {
    setPending(undefined);
  }, [initialSelected?.code]);

  // Which visa categories are visible. Multi-select; defaults to the mobility
  // categories (entry without a prior visa). Shared by the map and the list.
  const [filter, setFilter] = useState<Set<Cat>>(() => new Set(MOBILITY_CATS));
  const [viewMode, setViewMode] = useState<ViewMode>("map");
  // When true, the change-passport picker modal is open.
  const [picking, setPicking] = useState(false);

  // Mobile: reveal the sticky passport bar only once the score card has
  // scrolled out of view.
  const [showBar, setShowBar] = useState(false);
  const scoreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scoreRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setShowBar(!entry.isIntersecting),
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [detail]);

  const toggleCat = (cat: Cat) =>
    setFilter((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  const selectAll = () => setFilter(new Set(STAT_ORDER));
  const setCats = (cats: Cat[]) => setFilter(new Set(cats));

  function handleSelect(passport: PassportListItem) {
    setPicking(false);
    setShowBar(false);
    setFilter(new Set(MOBILITY_CATS));
    // Optimistically collapse the hero / show the skeleton, then let the route
    // load this passport's detail server-side.
    setPending(passport);
    startTransition(() => router.push(hrefFor(passport)));
  }

  const showHero = !selected;
  // First selection (hero → passport): nothing on screen yet, so show the
  // skeleton while the route resolves. When switching between passports the
  // previous one stays visible (detail is still set), so no skeleton.
  const showSkeleton = isPending && !detail && !!selected;

  return (
    <div>
      {/* Change-passport picker — modal overlay with a blurred backdrop */}
      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="top-[12vh] translate-y-0 gap-4 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>Change passport</DialogTitle>
            <DialogDescription>
              Search and select your passport country.
            </DialogDescription>
          </DialogHeader>
          <PassportCombobox
            passports={passports}
            selected={selected}
            onSelect={handleSelect}
          />
        </DialogContent>
      </Dialog>

      {/* Mobile-only passport bar — slides in once the score card is scrolled past */}
      {selected && (
        <MobilePassportBar
          name={selected.name}
          code={selected.code}
          visible={showBar}
          onChange={() => setPicking(true)}
        />
      )}

      {/* Landing / picker hero — collapses away once a passport is chosen.
          `inert` (vs aria-hidden) keeps the collapsed subtree out of the tab
          order and the a11y tree, and blurs any focus inside it. */}
      <div
        inert={!showHero}
        className={cn(
          "grid transition-all duration-500 ease-out motion-reduce:transition-none",
          showHero
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] -translate-y-4 opacity-0",
        )}
      >
        {/* Clip only while collapsing; expanded must overflow so the
            combobox dropdown isn't cut off. */}
        <div className={showHero ? "overflow-visible" : "overflow-hidden"}>
          <header className="px-1 pt-4 pb-2 text-center">
            <span className="bg-accent text-accent-foreground mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold">
              ✦ {passports.length} passports · {passports.length} destinations
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
              How powerful is your{" "}
              <span className="from-brand to-brand-2 bg-gradient-to-r bg-clip-text text-transparent">
                passport
              </span>
              ?
            </h1>
            <p className="text-muted-foreground mx-auto mt-3.5 max-w-xl text-base text-pretty sm:text-lg">
              Pick your passport to see where you can travel visa-free, where
              you need a visa, and your global mobility score.
            </p>

            <div className="mx-auto mt-7 max-w-md">
              <PassportCombobox
                passports={passports}
                selected={selected}
                onSelect={handleSelect}
              />
            </div>
          </header>
        </div>
      </div>

      {/* Result */}
      {!selected ? null : showSkeleton ? (
        <ResultSkeleton />
      ) : detail ? (
        <section className="animate-in fade-in slide-in-from-bottom-2 mt-6 duration-500 motion-reduce:animate-none">
          <div ref={scoreRef}>
            <ScoreSummary detail={detail} onChange={() => setPicking(true)} />
          </div>

          {/* Desktop: full 6-category multi-select grid */}
          <div className="hidden sm:block">
            <StatGrid
              counts={detail.counts}
              selected={filter}
              onToggle={toggleCat}
            />
          </div>

          {/* Mobile: collapsed 3-group single-select switcher */}
          <div className="mt-5 sm:hidden">
            <MobileCategorySwitcher selected={filter} onSelectGroup={setCats} />
          </div>

          <Tabs
            value={viewMode}
            onValueChange={(v) => setViewMode(v as ViewMode)}
            className="mt-5"
          >
            <TabsList className="self-end">
              <TabsTrigger value="map">
                <Map className="size-4" />
                Map
              </TabsTrigger>
              <TabsTrigger value="list">
                <List className="size-4" />
                List
              </TabsTrigger>
            </TabsList>
            <TabsContent value="map" className="mt-4">
              <WorldMap
                destinations={detail.destinations}
                selected={filter}
                homeCode={detail.code}
                homeName={detail.name}
              />
            </TabsContent>
            <TabsContent value="list">
              <DestinationList
                destinations={detail.destinations}
                selected={filter}
                onValueChange={setCats}
                onSelectAll={selectAll}
              />
            </TabsContent>
          </Tabs>
        </section>
      ) : null}
    </div>
  );
}
