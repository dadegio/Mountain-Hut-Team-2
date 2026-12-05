import { apiFetch } from "../../shared/api/client.ts";
import type { OverdueNotification } from "../types/overdue.ts";

// MH-205: unread overdue alerts of hikes that are still going on (staff only)
export function getOverdueNotifications(): Promise<OverdueNotification[]> {
  return apiFetch<OverdueNotification[]>("/hikes/overdue-notifications");
}

// Read for the whole staff: nobody gets the pop-up again
export function markOverdueNotificationRead(id: number): Promise<{ id: number; read: true }> {
  return apiFetch(`/hikes/overdue-notifications/${id}/read`, {
    method: "PATCH",
    // No body: without this the client sends Content-Type: application/json
    // and Fastify rejects the empty JSON body with 400
    headers: {},
  });
}
