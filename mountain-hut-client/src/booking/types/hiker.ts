import type { IconName } from "../../shared/components/Icon";

// A hiker the staff can reserve for. Hikers created with "Just a name" (MH-07)
// have no surname and no email.
export interface HikerMatch {
  id: number;
  name: string;
  surname: string | null;
  email: string | null;
  phoneNumber: string | null;
}

export interface CreatedHiker extends HikerMatch {
  // Only for "New account": the staff tell it to the hiker, who changes it at the first login
  temporaryPassword?: string;
}

// POST /api/v1/users body (staff only)
export type NewHiker =
  // "New account": a real account; the backend generates the password
  | {
      type: "TEMPORARY";
      name: string;
      surname: string;
      email: string;
      phoneNumber: string;
      emergencyContact?: string;
      notes?: string;
    }
  // "Just a name": cannot log in
  | { type: "THROWAWAY"; name: string; phoneNumber?: string };

// MH-07 clarifications: a "New account" needs the full details, while
// "Just a name" needs only the name (the phone is optional)
export interface AccountDetails {
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
  emergencyContact: string;
  notes: string;
}

export interface QuickDetails {
  name: string;
  phoneNumber: string;
}

export const NO_ACCOUNT: AccountDetails = {
  name: "",
  surname: "",
  email: "",
  phoneNumber: "",
  emergencyContact: "",
  notes: "",
};

export const NO_QUICK: QuickDetails = { name: "", phoneNumber: "" };

export const HIKER_MODES: {
  value: HikerMode;
  label: string;
  icon: IconName;
}[] = [
  { value: "existing", label: "Existing hiker", icon: "search" },
  { value: "account", label: "New account", icon: "plus" },
  { value: "temporary", label: "Just a name", icon: "pencil" },
];
export type HikerMode = "existing" | "account" | "temporary";
