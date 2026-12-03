import type { HikePartyRequest, PartyMemberRequest } from "../types/hike.ts";

// MH-217: same limit as the booking page (the backend allows up to 1000)
export const MAX_PARTY_SIZE = 20;
export const MAX_MEMBER_NAME_LENGTH = 200;
export const MIN_MEMBER_PHONE_LENGTH = 3;
export const MAX_MEMBER_PHONE_LENGTH = 40;

// A member row as the hiker is typing it; `key` only keeps React rows stable
export interface PartyMemberDraft {
  key: number;
  name: string;
  surname: string;
  phone: string;
}

/** Return a readable problem with the party, or null when it can be sent. */
export function validateParty(partySize: number, members: PartyMemberDraft[]): string | null {
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > MAX_PARTY_SIZE) {
    return `The party size must be between 1 and ${MAX_PARTY_SIZE}.`;
  }
  if (members.length > partySize - 1) {
    return `A party of ${partySize} has room for ${partySize - 1} other ${
      partySize - 1 === 1 ? "member" : "members"
    }. Remove a member or increase the party size.`;
  }
  for (const [i, member] of members.entries()) {
    const n = i + 1;
    if (!member.name.trim()) return `Enter a name or remove member ${n}.`;
    const phone = member.phone.trim();
    if (phone && (phone.length < MIN_MEMBER_PHONE_LENGTH || phone.length > MAX_MEMBER_PHONE_LENGTH)) {
      return `The phone of member ${n} must be between ${MIN_MEMBER_PHONE_LENGTH} and ${MAX_MEMBER_PHONE_LENGTH} characters.`;
    }
  }
  return null;
}

/** Trim every field and leave out the empty optional ones (the API rejects ""). */
export function toPartyRequest(partySize: number, members: PartyMemberDraft[]): HikePartyRequest {
  return {
    partySize,
    members: members.map((member) => {
      const surname = member.surname.trim();
      const phoneNumber = member.phone.trim();
      const request: PartyMemberRequest = { name: member.name.trim() };
      if (surname) request.surname = surname;
      if (phoneNumber) request.phoneNumber = phoneNumber;
      return request;
    }),
  };
}

/** "2 of 3 companions named" – counts the rows that already have a name. */
export function partyHint(partySize: number, members: PartyMemberDraft[]): string {
  const companions = partySize - 1;
  if (companions < 1) return "Just you on this hike.";
  const named = members.filter((member) => member.name.trim()).length;
  return `${named} of ${companions} ${companionWord(companions)} named – details are optional`;
}

function companionWord(count: number): string {
  return count === 1 ? "companion" : "companions";
}

export function partySizeLabel(partySize: number, alone: string): string {
  return partySize > 1 ? `Party of ${partySize}` : alone;
}

export function namedCompanionsLabel(partySize: number, named: number): string {
  const companions = partySize - 1;
  return named > 0 ? `${named} of ${companions} ${companionWord(companions)} named` : "no companions named";
}
