import { describe, expect, it } from "vitest";
import {
  MAX_PARTY_SIZE,
  namedCompanionsLabel,
  partyHint,
  partySizeLabel,
  toPartyRequest,
  validateParty,
  type PartyMemberDraft,
} from "../../../src/hikes/utils/hike-party.ts";

let nextKey = 0;
function member(values: Partial<Omit<PartyMemberDraft, "key">> = {}): PartyMemberDraft {
  nextKey += 1;
  return { key: nextKey, name: "", surname: "", phone: "", ...values };
}

describe("MH-217 party helpers", () => {
  describe("validateParty", () => {
    it("accepts a hiker alone and a party with none, some or all members named", () => {
      expect(validateParty(1, [])).toBeNull();
      expect(validateParty(3, [])).toBeNull();
      expect(validateParty(3, [member({ name: "Anna" })])).toBeNull();
      expect(
        validateParty(3, [member({ name: "Anna" }), member({ name: "Marco", phone: "+39 333 1" })]),
      ).toBeNull();
    });

    it.each([0, -1, 2.5, MAX_PARTY_SIZE + 1, Number.NaN])(
      "rejects a party size of %s",
      (size) => {
        expect(validateParty(size, [])).toBe(`The party size must be between 1 and ${MAX_PARTY_SIZE}.`);
      },
    );

    it("rejects more members than partySize - 1", () => {
      expect(validateParty(2, [member({ name: "Anna" }), member({ name: "Marco" })])).toBe(
        "A party of 2 has room for 1 other member. Remove a member or increase the party size.",
      );
      expect(validateParty(1, [member({ name: "Anna" })])).toMatch(/^A party of 1 has room for 0 other members/);
    });

    it("asks for the name of the first member that has none", () => {
      expect(validateParty(4, [member({ name: "Anna" }), member({ name: "   ", surname: "Rossi" })])).toBe(
        "Enter a name or remove member 2.",
      );
    });

    it("rejects a phone shorter than 3 characters, but not an empty one", () => {
      expect(validateParty(2, [member({ name: "Anna", phone: " 12 " })])).toBe(
        "The phone of member 1 must be between 3 and 40 characters.",
      );
      expect(validateParty(2, [member({ name: "Anna", phone: "   " })])).toBeNull();
    });
  });

  describe("toPartyRequest", () => {
    it("trims the fields and leaves out the empty optional ones", () => {
      expect(
        toPartyRequest(4, [
          member({ name: " Anna ", surname: " Rossi ", phone: " +39 333 1 " }),
          member({ name: "Marco", surname: "  ", phone: "" }),
        ]),
      ).toEqual({
        partySize: 4,
        members: [
          { name: "Anna", surname: "Rossi", phoneNumber: "+39 333 1" },
          { name: "Marco" },
        ],
      });
    });

    it("never sends the React key", () => {
      const [sent] = toPartyRequest(2, [member({ name: "Anna" })]).members;
      expect(sent).not.toHaveProperty("key");
    });

    it("sends an empty member list when nobody is named", () => {
      expect(toPartyRequest(3, [])).toEqual({ partySize: 3, members: [] });
    });
  });

  describe("partyHint", () => {
    it("says when the hiker is alone", () => {
      expect(partyHint(1, [])).toBe("Just you on this hike.");
    });

    it("counts only the members that already have a name", () => {
      expect(partyHint(3, [member({ name: "Anna" }), member()])).toBe(
        "1 of 2 companions named – details are optional",
      );
      expect(partyHint(2, [])).toBe("0 of 1 companion named – details are optional");
    });
  });

  describe("saved party labels", () => {
    it("shows the party size, or the given text for a hiker alone", () => {
      expect(partySizeLabel(4, "Just you")).toBe("Party of 4");
      expect(partySizeLabel(1, "Just you")).toBe("Just you");
      expect(partySizeLabel(1, "Hiker alone")).toBe("Hiker alone");
    });

    it("counts the named companions", () => {
      expect(namedCompanionsLabel(4, 2)).toBe("2 of 3 companions named");
      expect(namedCompanionsLabel(2, 1)).toBe("1 of 1 companion named");
      expect(namedCompanionsLabel(3, 0)).toBe("no companions named");
    });
  });
});
