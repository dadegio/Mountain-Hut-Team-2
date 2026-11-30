import { apiFetch } from "../../shared/api/client.ts";
import type { Hike, HikeParty, RegisterHikeRequest } from "../types/hike.ts";

export function registerHike(data: RegisterHikeRequest): Promise<Hike> {
  return apiFetch<Hike>("/hikes", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getMyHikes(): Promise<Hike[]> {
  return apiFetch<Hike[]>("/hikes/mine");
}

export function getHikeParty(hikeId: number): Promise<HikeParty> {
  return apiFetch<HikeParty>(`/hikes/${hikeId}/party-members`);
}
