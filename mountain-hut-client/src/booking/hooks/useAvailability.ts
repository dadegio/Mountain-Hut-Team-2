import { useEffect, useState } from "react";
import { getAvailability } from "../api/availability-api.ts";
import type { SlotAvailability } from "../types/availability.ts";

export interface LoadedAvailability {
  key: string;
  slots: SlotAvailability[];
  error: string | null;
}

export function useAvailability(
  date: string,
  party: number,
  validParty: boolean,
  reload: number,
): LoadedAvailability | null {
  const [loaded, setLoaded] = useState<LoadedAvailability | null>(null);
  const key = validParty ? `${date}|${party}|${reload}` : null;

  useEffect(() => {
    if (!key) return;
    let ignore = false;

    getAvailability(date, party)
      .then((data) => {
        if (!ignore) setLoaded({ key, slots: data.slots, error: null });
      })
      .catch((err: Error) => {
        if (!ignore) setLoaded({ key, slots: [], error: err.message });
      });

    return () => {
      ignore = true;
    };
  }, [date, party, key]);

  return loaded?.key === key ? loaded : null;
}
