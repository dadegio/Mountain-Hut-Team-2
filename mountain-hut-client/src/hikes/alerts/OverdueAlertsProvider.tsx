import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../../auth/hooks/useAuth.ts";
import ConfirmDialog from "../../shared/components/ConfirmDialog.tsx";
import { getOverdueNotifications, markOverdueNotificationRead } from "../api/overdue-api.ts";
import type { OverdueHikeAlert, OverdueNotification } from "../types/overdue.ts";
import { groupByHike, hoursLate } from "./group-alerts.ts";
import { OverdueAlertsContext } from "./overdue-alerts-context.ts";

export const POLL_INTERVAL_MS = 30 * 1000;
const STAFF = ["EMPLOYEE", "WARDEN"];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function hikerName(alert: OverdueHikeAlert): string {
  const { name, surname } = alert.latest.hike.hiker;
  return [name, surname].filter(Boolean).join(" ");
}

function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return <span className="text-stone-500">Not provided</span>;
  return (
    <a href={`tel:${phone}`} className="font-semibold text-green-700 underline">
      {phone}
    </a>
  );
}

/**
 * MH-205: asks the server for overdue alerts while a staff member is logged in
 * (at login and then every POLL_INTERVAL_MS) and shows one pop-up per hike.
 * "OK, I'm on it" marks the alerts as read for the whole staff, so the pop-up
 * does not come back; "Remind me later" hides it until a newer alert arrives.
 */
export default function OverdueAlertsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isStaff = user != null && STAFF.includes(user.type);
  const [notifications, setNotifications] = useState<OverdueNotification[]>([]);
  // Alerts marked as read here, hidden before the next poll confirms it
  const [acknowledged, setAcknowledged] = useState<ReadonlySet<number>>(new Set());
  const [snoozed, setSnoozed] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isStaff) return;
    let ignore = false;
    const load = () =>
      getOverdueNotifications()
        .then((list) => {
          if (!ignore) setNotifications(list);
        })
        // A failed poll shows nothing: the next one tries again
        .catch(() => {});

    void load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, [isStaff, user?.id]);

  const alerts = useMemo(
    () => (isStaff ? groupByHike(notifications.filter((n) => !acknowledged.has(n.id))) : []),
    [isStaff, notifications, acknowledged],
  );
  // A newer alert of a hike put off with "Remind me later" shows the pop-up again
  const current = alerts.find((alert) => alert.ids.some((id) => !snoozed.has(id)));

  async function acknowledge(alert: OverdueHikeAlert) {
    setError(null);
    setAcknowledged((ids) => new Set([...ids, ...alert.ids]));
    try {
      await Promise.all(alert.ids.map((id) => markOverdueNotificationRead(id)));
    } catch (err) {
      // Show it again, with the reason: the alert must not get lost
      setAcknowledged((ids) => new Set([...ids].filter((id) => !alert.ids.includes(id))));
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  function snooze(alert: OverdueHikeAlert) {
    setError(null);
    setSnoozed((ids) => new Set([...ids, ...alert.ids]));
  }

  const value = useMemo(
    () => ({ count: alerts.length, showAll: () => setSnoozed(new Set()) }),
    [alerts.length],
  );

  return (
    <OverdueAlertsContext.Provider value={value}>
      {children}
      {current && (
        <ConfirmDialog
          // A new dialog for each hike, so that the focus goes to its buttons
          key={current.hikeId}
          open
          icon="warning"
          title={`${hikerName(current)} is overdue`}
          message={
            <div className="space-y-3 text-left">
              <p className="font-semibold text-red-700">
                {hoursLate(current.latest.sequenceNumber)} hours late · expected back{" "}
                {formatDateTime(current.latest.hike.expectedReturnAt)}
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-stone-500">Destination</dt>
                <dd>{current.latest.hike.destination}</dd>
                <dt className="text-stone-500">Hiker phone</dt>
                <dd>
                  <PhoneLink phone={current.latest.hike.hiker.phoneNumber} />
                </dd>
                <dt className="text-stone-500">Emergency contact</dt>
                <dd>
                  <PhoneLink phone={current.latest.hike.emergencyContactPhone} />
                </dd>
              </dl>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  Could not mark it as read: {error}. Please try again.
                </p>
              )}
            </div>
          }
          confirmLabel="OK, I'm on it"
          cancelLabel="Remind me later"
          onConfirm={() => void acknowledge(current)}
          onCancel={() => snooze(current)}
        />
      )}
    </OverdueAlertsContext.Provider>
  );
}
