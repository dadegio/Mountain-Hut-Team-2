import type { ReactNode } from "react";
import HikerSearch from "./HikerSearch.tsx";
import Step from "../../shared/components/Step.tsx";
import Icon, { type IconName } from "../../shared/components/Icon.tsx";
import { inputBase } from "../../shared/styles.ts";
import type { HikerMatch } from "../types/hiker.ts";

export type HikerMode = "existing" | "account" | "temporary";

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

const HIKER_MODES: { value: HikerMode; label: string; icon: IconName }[] = [
  { value: "existing", label: "Existing hiker", icon: "search" },
  { value: "account", label: "New account", icon: "plus" },
  { value: "temporary", label: "Just a name", icon: "pencil" },
];

const contact = (hiker: HikerMatch) =>
  [hiker.email, hiker.phoneNumber].filter(Boolean).join(" · ");

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col text-sm font-medium text-stone-700">
      {label}
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1 w-full ${inputBase}`}
      />
    </label>
  );
}

function HikerFieldset({
  legend,
  hintIcon,
  hint,
  children,
}: {
  legend: string;
  hintIcon: IconName;
  hint: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{legend}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
      <p className="flex items-center gap-2 text-sm text-stone-500">
        <Icon name={hintIcon} className="w-4 h-4" />
        {hint}
      </p>
    </fieldset>
  );
}

// The password of a "New account", to tell the hiker at the desk or on the phone
export function TemporaryPassword({
  password,
  email,
}: {
  password: string;
  email: string | null;
}) {
  return (
    <div
      role="status"
      className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 animate-pop-in"
    >
      <Icon name="lock" className="w-6 h-6 text-amber-700" />
      <div className="space-y-1">
        <p className="text-base">
          Temporary password:{" "}
          <span className="rounded-md bg-white px-2 py-0.5 font-mono text-lg font-semibold tracking-wider text-stone-900 shadow-xs">
            {password}
          </span>
        </p>
        <p className="text-sm text-stone-700">
          Tell it to the hiker: they will have to change it at their first
          login.
          {email && ` It was also sent to ${email}.`}
        </p>
      </div>
    </div>
  );
}

interface HikerStepProps {
  mode: HikerMode;
  hiker: HikerMatch | null;
  account: AccountDetails;
  quick: QuickDetails;
  temporaryPassword: string | null;
  onModeChange: (mode: HikerMode) => void;
  onHikerSelect: (hiker: HikerMatch | null) => void;
  onAccountChange: (field: keyof AccountDetails, value: string) => void;
  onQuickChange: (field: keyof QuickDetails, value: string) => void;
}

export default function HikerStep({
  mode,
  hiker,
  account,
  quick,
  temporaryPassword,
  onModeChange,
  onHikerSelect,
  onAccountChange,
  onQuickChange,
}: HikerStepProps) {
  return (
    <Step number={2} title="Who">
      <div role="group" aria-label="Hiker" className="flex flex-wrap gap-2">
        {HIKER_MODES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={mode === option.value}
            onClick={() => onModeChange(option.value)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-base transition-all cursor-pointer active:scale-95 ${
              mode === option.value
                ? "border-green-600 bg-green-50 text-green-800 font-medium shadow-sm"
                : "border-stone-300 bg-white hover:border-green-600"
            }`}
          >
            <Icon name={option.icon} className="w-4 h-4" />
            {option.label}
          </button>
        ))}
      </div>

      {mode === "existing" &&
        (hiker ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4 rounded-xl border-2 border-green-600 bg-green-50 p-4 animate-pop-in">
              <span
                className="flex items-center justify-center w-11 h-11 rounded-full bg-green-700 text-lg font-semibold text-white"
                aria-hidden="true"
              >
                {hiker.name.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="text-lg font-semibold">
                  {hiker.name} {hiker.surname}
                </p>
                <p className="text-sm text-stone-600">{contact(hiker)}</p>
              </div>
              <button
                type="button"
                onClick={() => onHikerSelect(null)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-white hover:text-green-700 cursor-pointer"
              >
                <Icon name="pencil" className="w-4 h-4" />
                Change
              </button>
            </div>
            {/* Created just now, but not reserved yet: the password must not get lost */}
            {temporaryPassword && (
              <TemporaryPassword
                password={temporaryPassword}
                email={hiker.email}
              />
            )}
          </div>
        ) : (
          <HikerSearch onSelect={onHikerSelect} />
        ))}

      {/* A real account: the hiker gets a password to change at the first login */}
      {mode === "account" && (
        <HikerFieldset
          legend="New account"
          hintIcon="lock"
          hint="A password is generated for the hiker: you'll see it after reserving."
        >
          <Field
            label="Name"
            value={account.name}
            onChange={(v) => onAccountChange("name", v)}
            required
          />
          <Field
            label="Surname"
            value={account.surname}
            onChange={(v) => onAccountChange("surname", v)}
            required
          />
          <Field
            label="Email"
            type="email"
            value={account.email}
            onChange={(v) => onAccountChange("email", v)}
            required
          />
          <Field
            label="Mobile number"
            type="tel"
            value={account.phoneNumber}
            onChange={(v) => onAccountChange("phoneNumber", v)}
            required
          />
          <Field
            label="Emergency contact (optional)"
            type="tel"
            value={account.emergencyContact}
            onChange={(v) => onAccountChange("emergencyContact", v)}
          />
          <Field
            label="Additional notes (optional)"
            value={account.notes}
            onChange={(v) => onAccountChange("notes", v)}
          />
        </HikerFieldset>
      )}

      {/* Just a name: the hiker cannot log in */}
      {mode === "temporary" && (
        <HikerFieldset
          legend="Just a name"
          hintIcon="info"
          hint="No account: this hiker won't be able to log in."
        >
          <Field
            label="Name"
            value={quick.name}
            onChange={(v) => onQuickChange("name", v)}
            required
          />
          <Field
            label="Phone (optional)"
            type="tel"
            value={quick.phoneNumber}
            onChange={(v) => onQuickChange("phoneNumber", v)}
          />
        </HikerFieldset>
      )}
    </Step>
  );
}
