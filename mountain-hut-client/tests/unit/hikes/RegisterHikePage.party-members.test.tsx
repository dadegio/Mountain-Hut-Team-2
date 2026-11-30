import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterHikePage from "../../../src/hikes/pages/RegisterHikePage.tsx";
import { registerHike } from "../../../src/hikes/api/hikes-api.ts";
import { MAX_PARTY_SIZE } from "../../../src/hikes/utils/hike-party.ts";
import { SUGGESTED_ROUTES } from "../../../src/hikes/utils/suggested-routes.ts";

// Only the call to the backend is replaced: the page logic is the real one
vi.mock("../../../src/hikes/api/hikes-api.ts", () => ({
  registerHike: vi.fn(),
}));

const [LAKE] = SUGGESTED_ROUTES;

function savedHike(partySize = 1) {
  return {
    id: 7,
    userId: 1,
    departureAt: "2030-06-15T06:00:00.000Z",
    expectedReturnAt: "2030-06-15T09:00:00.000Z",
    destination: LAKE.destination,
    routeDescription: LAKE.description,
    intermediatePoints: LAKE.points,
    emergencyContactPhone: null,
    partySize,
    createdAt: "2030-06-01 10:00:00",
  };
}

function renderPage() {
  render(
    <MemoryRouter>
      <RegisterHikePage />
    </MemoryRouter>,
  );
  return { user: userEvent.setup() };
}

type User = ReturnType<typeof userEvent.setup>;

const party = () => within(screen.getByRole("region", { name: "Party" }));
const sizeField = () => screen.getByLabelText("Party size") as HTMLInputElement;
const increase = () => screen.getByRole("button", { name: "Increase party size" });
const decrease = () => screen.getByRole("button", { name: "Decrease party size" });
const addMember = () => screen.getByRole("button", { name: "Add member" });
const memberRow = (n: number) => within(screen.getByRole("group", { name: `Member ${n}` }));
const memberGroups = () => screen.queryAllByRole("group", { name: /^Member \d+$/ });
const registerButton = () => screen.getByRole("button", { name: "Register hike" });

async function setPartySize(user: User, size: number) {
  for (let i = 1; i < size; i += 1) await user.click(increase());
}

async function fillMember(
  user: User,
  n: number,
  { name = "", surname = "", phone = "" }: { name?: string; surname?: string; phone?: string },
) {
  const row = memberRow(n);
  if (name) await user.type(row.getByLabelText("Name"), name);
  if (surname) await user.type(row.getByLabelText("Surname (optional)"), surname);
  if (phone) await user.type(row.getByLabelText("Phone (optional)"), phone);
}

// A suggested route fills in everything the hike itself needs
async function chooseLake(user: User) {
  await user.click(screen.getByRole("button", { name: new RegExp(LAKE.name) }));
}

function sentParty() {
  expect(registerHike).toHaveBeenCalledTimes(1);
  return vi.mocked(registerHike).mock.calls[0][0].party;
}

describe("RegisterHikePage party section (MH-217)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("party size", () => {
    it("starts with only the hiker and no members", () => {
      renderPage();

      expect(sizeField()).toHaveValue(1);
      expect(decrease()).toBeDisabled();
      expect(party().getByText("Just you on this hike.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Add member" })).not.toBeInTheDocument();
      expect(memberGroups()).toHaveLength(0);
    });

    it("goes up and down with the stepper and stops at the maximum", async () => {
      const { user } = renderPage();

      await setPartySize(user, 3);
      expect(sizeField()).toHaveValue(3);
      expect(party().getByText("0 of 2 companions named – details are optional")).toBeInTheDocument();

      await user.click(decrease());
      expect(sizeField()).toHaveValue(2);

      await setPartySize(user, MAX_PARTY_SIZE - 1);
      expect(sizeField()).toHaveValue(MAX_PARTY_SIZE);
      expect(increase()).toBeDisabled();
    });
  });

  describe("members", () => {
    it("allows at most partySize - 1 members", async () => {
      const { user } = renderPage();
      await setPartySize(user, 3);

      await user.click(addMember());
      await user.click(addMember());

      expect(memberGroups()).toHaveLength(2);
      expect(addMember()).toBeDisabled();
    });

    it("does not let the party shrink below its members", async () => {
      const { user } = renderPage();
      await setPartySize(user, 3);
      await user.click(addMember());
      await user.click(addMember());

      expect(decrease()).toBeDisabled();
      expect(party().getByText(/Remove a member to make the party smaller/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Remove member 1" }));

      expect(decrease()).toBeEnabled();
      expect(addMember()).toBeEnabled();
    });

    it("removes the chosen member and renumbers the others", async () => {
      const { user } = renderPage();
      await setPartySize(user, 4);
      await user.click(addMember());
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna" });
      await fillMember(user, 2, { name: "Marco" });

      await user.click(screen.getByRole("button", { name: "Remove member 1" }));

      expect(memberGroups()).toHaveLength(1);
      expect(memberRow(1).getByLabelText("Name")).toHaveValue("Marco");
    });

    it("counts the named companions in the hint", async () => {
      const { user } = renderPage();
      await setPartySize(user, 4);
      await user.click(addMember());
      await user.click(addMember());

      await fillMember(user, 1, { name: "Anna" });

      expect(party().getByText("1 of 3 companions named – details are optional")).toBeInTheDocument();
    });
  });

  describe("validation", () => {
    it("blocks a member row without a name", async () => {
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 3);
      await user.click(addMember());
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna" });
      await fillMember(user, 2, { surname: "Rossi" });

      await user.click(registerButton());

      expect(screen.getByRole("alert")).toHaveTextContent("Enter a name or remove member 2.");
      expect(registerHike).not.toHaveBeenCalled();
    });

    it("blocks a member phone that is too short", async () => {
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 2);
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna", phone: "12" });

      await user.click(registerButton());

      expect(screen.getByRole("alert")).toHaveTextContent(
        "The phone of member 1 must be between 3 and 40 characters.",
      );
      expect(registerHike).not.toHaveBeenCalled();
    });

    it("blocks a typed party size that leaves no room for the members", async () => {
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 3);
      await user.click(addMember());
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna" });
      await fillMember(user, 2, { name: "Marco" });

      await user.clear(sizeField());
      await user.type(sizeField(), "2");
      await user.click(registerButton());

      expect(screen.getByRole("alert")).toHaveTextContent(
        "A party of 2 has room for 1 other member. Remove a member or increase the party size.",
      );
      expect(registerHike).not.toHaveBeenCalled();
    });

    it("blocks a typed party size above the maximum", async () => {
      const { user } = renderPage();
      await chooseLake(user);

      await user.clear(sizeField());
      await user.type(sizeField(), String(MAX_PARTY_SIZE + 5));
      await user.click(registerButton());

      expect(screen.getByRole("alert")).toHaveTextContent(
        `The party size must be between 1 and ${MAX_PARTY_SIZE}.`,
      );
      expect(registerHike).not.toHaveBeenCalled();
    });
  });

  describe("sending the party", () => {
    it("sends a party of 1 when the hiker goes alone", async () => {
      vi.mocked(registerHike).mockResolvedValue(savedHike());
      const { user } = renderPage();
      await chooseLake(user);

      await user.click(registerButton());

      expect(sentParty()).toEqual({ partySize: 1, members: [] });
    });

    it("sends the size without members when nobody is named", async () => {
      vi.mocked(registerHike).mockResolvedValue(savedHike(3));
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 3);

      await user.click(registerButton());

      expect(sentParty()).toEqual({ partySize: 3, members: [] });
    });

    it("sends only some members, without empty optional fields", async () => {
      vi.mocked(registerHike).mockResolvedValue(savedHike(4));
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 4);
      await user.click(addMember());
      await user.click(addMember());
      await fillMember(user, 1, { name: "  Anna ", surname: " Rossi ", phone: " +39 333 1 " });
      await fillMember(user, 2, { name: "Marco", surname: "   " });

      await user.click(registerButton());

      const sent = sentParty();
      expect(sent).toEqual({
        partySize: 4,
        members: [
          { name: "Anna", surname: "Rossi", phoneNumber: "+39 333 1" },
          { name: "Marco" },
        ],
      });
      expect(JSON.stringify(sent)).not.toContain('""');
    });

    it("sends every member when all are named", async () => {
      vi.mocked(registerHike).mockResolvedValue(savedHike(3));
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 3);
      await user.click(addMember());
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna" });
      await fillMember(user, 2, { name: "Marco", phone: "+39 333 2" });

      await user.click(registerButton());

      expect(sentParty()).toEqual({
        partySize: 3,
        members: [{ name: "Anna" }, { name: "Marco", phoneNumber: "+39 333 2" }],
      });
    });

    it("resets the party after the hike is registered", async () => {
      vi.mocked(registerHike).mockResolvedValue(savedHike(2));
      const { user } = renderPage();
      await chooseLake(user);
      await setPartySize(user, 2);
      await user.click(addMember());
      await fillMember(user, 1, { name: "Anna" });

      await user.click(registerButton());

      expect(await screen.findByRole("status")).toHaveTextContent("registered");
      expect(sizeField()).toHaveValue(1);
      expect(memberGroups()).toHaveLength(0);
    });
  });
});
