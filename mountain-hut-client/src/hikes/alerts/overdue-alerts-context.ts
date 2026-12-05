import { createContext, useContext } from "react";

export interface OverdueAlertsValue {
  count: number; // hikes with unread alerts
  showAll: () => void; // shows again the pop-ups put off with "Remind me later"
}

// Outside the provider (e.g. in tests of single components) there are no alerts
export const OverdueAlertsContext = createContext<OverdueAlertsValue>({
  count: 0,
  showAll: () => {},
});

export const useOverdueAlerts = () => useContext(OverdueAlertsContext);
