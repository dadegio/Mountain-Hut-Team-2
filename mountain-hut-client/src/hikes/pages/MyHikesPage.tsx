import { useEffect, useState } from "react";
import { Link } from "react-router";
import AuthShell from "../../shared/components/AuthShell.tsx";
import Icon, { type IconName } from "../../shared/components/Icon.tsx";
import { completeHike, getHikeParty, getMyHikes } from "../api/hikes-api.ts";
import type { Hike, PartyMember } from "../types/hike.ts";
import {
  formatDuration,
  formatHikeRange,
  formatHikeTime,
  hikePhase,
  type HikePhase,
} from "../utils/hike-time.ts";

const PHASES: Record<HikePhase, { label: string; className: string; icon: IconName; accent: string }> = {
  upcoming: { label: "Upcoming", className: "bg-green-100 text-green-800", icon: "calendar", accent: "before:bg-green-500" },
  ongoing: { label: "In progress", className: "bg-amber-100 text-amber-800", icon: "map", accent: "before:bg-amber-400" },
  past: { label: "Past", className: "bg-stone-200 text-stone-600", icon: "check", accent: "before:bg-stone-300" },
};

const detail = "flex items-start gap-2 text-sm";

type ListedHike = Hike & { phase: HikePhase };

// The hikes of the last load, already split. The phase is worked out when
// they arrive, so that rendering never needs the current time.
interface LoadedHikes {
  ongoing: ListedHike[]; // the earliest return first
  upcoming: ListedHike[]; // the soonest departure first
  past: ListedHike[]; // the most recent first
  error: string | null;
}

// The named party members of each hike, by hike id. Loaded after the hikes,
// one request per hike; a hike is missing here until its members arrive.
type MembersByHike = Record<number, PartyMember[]>;

function PartyDetails({ partySize, members }: { partySize: number; members?: PartyMember[] }) {
  const companions = partySize - 1;
  return (
    <div className="flex items-start gap-2 text-base text-stone-700">
      <Icon name="users" className="w-5 h-5 mt-0.5 text-stone-400" />
      <div className="min-w-0 space-y-2">
        <p>
          <span className="font-semibold text-stone-800">
            {companions > 0 ? `Party of ${partySize}` : "Just you"}
          </span>
          {/* Shown once the members have loaded */}
          {companions > 0 && members && (
            <span className="text-stone-500">
              {" · "}
              {members.length > 0
                ? `${members.length} of ${companions} ${companions === 1 ? "companion" : "companions"} named`
                : "no companions named"}
            </span>
          )}
        </p>
        {members && members.length > 0 && (
          <ul aria-label="Party members" className="flex flex-wrap gap-2">
            {members.map((member) => (
              <li
                key={member.id}
                className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 py-1 pl-1.5 pr-3.5 animate-pop-in"
              >
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-green-100 text-green-700">
                  <Icon name="user" className="w-4 h-4" />
                </span>
                <span className="font-medium text-stone-800">
                  {member.surname ? `${member.name} ${member.surname}` : member.name}
                </span>
                {member.phoneNumber && (
                  <span className="inline-flex items-center gap-1 text-stone-500">
                    <Icon name="phone" className="w-4 h-4 text-stone-400" />
                    {member.phoneNumber}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function HikeCard({
  hike,
  index,
  members,
  onComplete,
}: {
  hike: ListedHike;
  index: number;
  members?: PartyMember[];
  onComplete?: (updatedHike: Hike) => void;
}) {
  const durationMs = Date.parse(hike.expectedReturnAt) - Date.parse(hike.departureAt);
  const [submitting, setSubmitting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  async function handleCompleteClick() {
    setSubmitting(true);
    setCompleteError(null);
    try {
      const updatedHike = await completeHike(hike.id);
      onComplete?.(updatedHike);
    } catch (err) {
      setCompleteError(
        err instanceof Error
          ? err.message
          : hike.phase === "upcoming"
            ? "Could not cancel hike"
            : "Could not confirm safe arrival",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const cardClass = {
    ongoing: "border-amber-300 bg-amber-50/60 shadow-xs",
    upcoming: "border-stone-200 bg-white shadow-xs",
    past: "border-stone-200 bg-stone-50/60",
  }[hike.phase];

  return (
    <li
      style={{ animationDelay: `${index * 60}ms` }}
      className={`relative overflow-hidden rounded-2xl border p-5 pl-6 transition-shadow hover:shadow-md animate-fade-up before:absolute before:inset-y-0 before:left-0 before:w-1.5 ${PHASES[hike.phase].accent} ${cardClass}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <span
            className={`flex items-center justify-center w-11 h-11 shrink-0 rounded-xl ${hike.phase === "ongoing" ? "bg-amber-100 text-amber-700" : "bg-green-50 text-green-700"
              }`}
          >
            <Icon name="pin" className="w-6 h-6" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-lg font-semibold text-stone-900">{hike.destination}</p>
            <p className="flex items-center gap-2 text-base text-stone-700">
              <Icon name="calendar" className="w-4 h-4 text-stone-400" />
              {formatHikeRange(hike.departureAt, hike.expectedReturnAt)}
            </p>
            <p className="flex items-center gap-2 text-sm text-stone-500">
              <Icon name="clock" className="w-4 h-4 text-stone-400" />
              Out for {formatDuration(durationMs)}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${PHASES[hike.phase].className}`}
        >
          {hike.phase === "ongoing" ? (
            <span className="relative flex w-2.5 h-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-60 animate-ping" />
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-amber-500" />
            </span>
          ) : (
            <Icon name={PHASES[hike.phase].icon} className="w-4 h-4" />
          )}
          {PHASES[hike.phase].label}
        </span>
      </div>

      <div className="mt-3 space-y-2 border-t border-stone-200/70 pt-3 sm:ml-15">
        {hike.phase === "ongoing" && (
          <p className="flex items-center gap-2 text-base font-semibold text-amber-800">
            <Icon name="clock" className="w-5 h-5" />
            Expected back {formatHikeTime(hike.expectedReturnAt)}
          </p>
        )}

        {hike.intermediatePoints.length > 0 && (
          <p className={`${detail} text-stone-700`}>
            <Icon name="map" className="w-4 h-4 mt-0.5 text-stone-400" />
            Via {hike.intermediatePoints.join(" → ")}
          </p>
        )}

        <p className="whitespace-pre-line text-sm text-stone-600">{hike.routeDescription}</p>

        <PartyDetails partySize={hike.partySize} members={members} />

        {hike.emergencyContactPhone && (
          <p className={`${detail} text-stone-500`}>
            <Icon name="phone" className="w-4 h-4 mt-0.5 text-stone-400" />
            Emergency contact: {hike.emergencyContactPhone}
          </p>
        )}

        {hike.phase === "past" && hike.completedAt && (
          <p className="flex items-center gap-2 text-sm font-medium text-green-700">
            <Icon name="check" className="w-4 h-4" />
            {hike.outcome === "CANCELLED"
              ? `Cancelled · ${formatHikeTime(hike.completedAt)}`
              : `Safe arrival confirmed · ${formatHikeTime(hike.completedAt)}`}
          </p>
        )}

        {(hike.phase === "ongoing" || hike.phase === "upcoming") && (
          <div className="pt-2 space-y-2">
            <button
              type="button"
              disabled={submitting}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs ${
                hike.phase === "upcoming"
                  ? "bg-red-600 hover:bg-red-500 active:bg-red-700"
                  : "bg-violet-600 hover:bg-violet-500 active:bg-violet-700"
              }`}
              onClick={handleCompleteClick}
            >
              {hike.phase === "upcoming" ? (
                <Icon name="close" className="w-4 h-4" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              )}
              {submitting ? "Saving..." : hike.phase === "upcoming" ? "Cancel hike" : "Hike completed"}
            </button>
            {completeError && (
              <p role="alert" className="text-sm text-red-600">
                {completeError}
              </p>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

const CARD_APPROX_HEIGHT = 206;
const MAX_VISIBLE = 2;
const LIST_MAX_HEIGHT = MAX_VISIBLE * CARD_APPROX_HEIGHT + (MAX_VISIBLE - 1) * 16;

const TABS: { phase: HikePhase; title: string; label: string; icon: IconName; emptyText: string }[] = [
  { phase: "upcoming", title: "Upcoming", label: "Upcoming hikes", icon: "calendar", emptyText: "No upcoming hikes." },
  { phase: "ongoing", title: "In progress", label: "Hikes in progress", icon: "map", emptyText: "No hikes in progress." },
  { phase: "past", title: "Past", label: "Past hikes", icon: "clock", emptyText: "No past hikes." },
];

export default function MyHikesPage() {
  const [hikes, setHikes] = useState<LoadedHikes | null>(null);
  const [members, setMembers] = useState<MembersByHike>({});
  const [activeTab, setActiveTab] = useState<HikePhase>("upcoming");
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleHikeCompleted(updatedHike: Hike) {
    setHikes((prev) => {
      if (!prev) return prev;
      const updated: ListedHike = {
        ...updatedHike,
        phase: "past",
      };

      return {
        ...prev,
        ongoing: prev.ongoing.filter((h) => h.id !== updatedHike.id),
        upcoming: prev.upcoming.filter((h) => h.id !== updatedHike.id),
        past: [updated, ...prev.past], // la inserisce in cima a "Past"
      };
    });
    setFeedback(
      updatedHike.outcome === "CANCELLED"
        ? `Hike cancelled for "${updatedHike.destination}".`
        : `Safe arrival confirmed for "${updatedHike.destination}".`,
    );
  }

  useEffect(() => {
    let ignore = false;
    getMyHikes()
      .then((list) => {
        if (ignore) return;
        const now = Date.now();
        // The API returns the latest departure first
        const listed = list.map((hike) => ({ ...hike, phase: hikePhase(hike, now) }));
        const ongoing = listed
          .filter((hike) => hike.phase === "ongoing")
          .sort((a, b) => Date.parse(a.expectedReturnAt) - Date.parse(b.expectedReturnAt));
        const upcoming = listed.filter((hike) => hike.phase === "upcoming").reverse();
        const past = listed.filter((hike) => hike.phase === "past");

        setHikes({
          ongoing,
          upcoming,
          past,
          error: null,
        });

        if (ongoing.length > 0) setActiveTab("ongoing");
        else if (upcoming.length > 0) setActiveTab("upcoming");
        else if (past.length > 0) setActiveTab("past");

        // The cards are already shown; each party fills in when it arrives.
        // A party that fails to load keeps only its size, without an error.
        // A party of 1 is only the hiker, so there is nothing to ask for.
        for (const hike of list) {
          if (hike.partySize <= 1) continue;
          getHikeParty(hike.id)
            .then((party) => {
              if (ignore) return;
              setMembers((prev) => ({ ...prev, [hike.id]: party.members }));
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (ignore) return;
        setHikes({
          ongoing: [],
          upcoming: [],
          past: [],
          error: err instanceof Error ? err.message : "Unknown error",
        });
      });
    return () => {
      ignore = true;
    };
  }, []);

  const isEmpty =
    hikes !== null &&
    !hikes.error &&
    hikes.ongoing.length + hikes.upcoming.length + hikes.past.length === 0;

  return (
    <AuthShell
      width="4xl"
      badge="Safety"
      title="My hikes"
      subtitle="The hikes you have registered with the hut."
    >
      <div className="space-y-8">
        <div className="flex justify-end">
          <Link
            to="/hikes"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-2.5 text-base font-semibold text-white shadow-md transition-all hover:bg-green-500 hover:shadow-lg active:bg-green-700"
          >
            <Icon name="plus" className="w-5 h-5" />
            Register a hike
          </Link>
        </div>

        {feedback && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800"
          >
            <span className="flex items-center gap-2">
              <Icon name="check" className="w-5 h-5 text-green-600" />
              {feedback}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-green-700 hover:text-green-900 font-medium text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {hikes === null && (
          <div className="space-y-4" aria-label="Loading hikes">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-stone-200 animate-pulse" />
            ))}
          </div>
        )}

        {hikes?.error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <Icon name="warning" className="w-5 h-5" />
            Could not load your hikes: {hikes.error}
          </div>
        )}

        {isEmpty && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/60 px-4 py-10 text-center">
            <span className="flex items-center justify-center w-16 h-16 rounded-full bg-green-50 text-green-700 animate-pop-in">
              <Icon name="map" className="w-8 h-8" />
            </span>
            <p className="text-lg text-stone-600">You haven't registered any hikes yet.</p>
          </div>
        )}

        {hikes && !hikes.error && !isEmpty && (
          <div className="space-y-5">
            <div
              role="tablist"
              aria-label="Hike categories"
              className="grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-200 bg-stone-100/80 p-1.5"
            >
              {TABS.map((tab) => {
                const count = hikes[tab.phase].length;
                const selected = activeTab === tab.phase;
                return (
                  <button
                    key={tab.phase}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.phase)}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                      selected
                        ? "bg-white text-green-700 shadow-xs border border-stone-200/80"
                        : "text-stone-600 hover:text-stone-900 hover:bg-white/50"
                    }`}
                  >
                    <Icon name={tab.icon} className="w-4 h-4 shrink-0" />
                    <span>{tab.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        selected ? "bg-green-100 text-green-800" : "bg-stone-200/80 text-stone-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const currentTab = TABS.find((t) => t.phase === activeTab)!;
              const currentHikes = hikes[activeTab];
              return (
                <section role="tabpanel" aria-label={currentTab.label}>
                  {currentHikes.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 px-4 py-8 text-center text-sm text-stone-500">
                      {currentTab.emptyText}
                    </div>
                  ) : (
                    <ul
                      className="space-y-4 overflow-y-auto pr-1"
                      style={{ maxHeight: `${LIST_MAX_HEIGHT}px` }}
                    >
                      {currentHikes.map((hike, index) => (
                        <HikeCard
                          key={hike.id}
                          hike={hike}
                          index={index}
                          members={members[hike.id]}
                          onComplete={handleHikeCompleted}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })()}
          </div>
        )}
      </div>
    </AuthShell>
  );
}