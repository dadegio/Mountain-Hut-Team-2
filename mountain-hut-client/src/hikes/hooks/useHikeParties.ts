import { useEffect, useMemo, useState } from "react";
import { getHikeParty } from "../api/hikes-api.ts";
import type { PartyMember } from "../types/hike.ts";

// The named party members of each hike, by hike id
export type MembersByHike = Record<number, PartyMember[]>;

type PartyHike = { id: number; partySize: number };

export function useHikeParties(hikes: readonly PartyHike[], version: unknown = 0): MembersByHike {
  const [loaded, setLoaded] = useState<MembersByHike>({});

  // Sorted ids as a string, so the same hikes in a new array or order do not ask again
  const idsKey = hikes
    .filter((hike) => hike.partySize > 1)
    .map((hike) => hike.id)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    if (!idsKey) return;
    let ignore = false;
    for (const id of idsKey.split(",").map(Number)) {
      getHikeParty(id)
        .then((party) => {
          if (!ignore) setLoaded((prev) => ({ ...prev, [id]: party.members }));
        })
        .catch(() => {});
    }
    return () => {
      ignore = true;
    };
  }, [idsKey, version]);

  return useMemo(() => {
    const current: MembersByHike = {};
    for (const id of idsKey ? idsKey.split(",").map(Number) : []) {
      if (loaded[id]) current[id] = loaded[id];
    }
    return current;
  }, [idsKey, loaded]);
}
