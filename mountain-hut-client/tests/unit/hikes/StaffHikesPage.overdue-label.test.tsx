import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StaffHikesPage from "../../../src/hikes/pages/StaffHikesPage.tsx";
import { getRegisteredHikes } from "../../../src/hikes/api/hikes-api.ts";
import type { StaffHike } from "../../../src/hikes/types/hike.ts";

vi.mock("../../../src/hikes/api/hikes-api.ts", () => ({
  getRegisteredHikes: vi.fn(),
}));

const MINUTE = 60 * 1000;
// Minutes from now, so that the test does not depend on the time it runs
const at = (offsetMinutes: number) => new Date(Date.now() + offsetMinutes * MINUTE).toISOString();

let nextId = 1;
function hike(name: string, returnInMinutes: number, overrides: Partial<StaffHike> = {}): StaffHike {
  return {
    id: nextId++,
    userId: 1,
    departureAt: at(returnInMinutes - 8 * 60),
    expectedReturnAt: at(returnInMinutes),
    destination: `${name} Peak`,
    routeDescription: "North ridge",
    intermediatePoints: [],
    emergencyContactPhone: null,
    completedAt: null,
    createdAt: at(-24 * 60),
    hiker: { name, surname: "Hiker", phoneNumber: null },
    ...overrides,
  };
}

function renderPage() {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <StaffHikesPage />
    </MemoryRouter>,
  );
  return { user };
}

// The card of a hiker, found by the destination shown on it
const card = (name: string) => screen.getByText(`→ ${name} Peak`).closest("li")!;
const label = (name: string) => within(card(name)).queryByText(/^Overdue · \d+h$/);

// MH-205: Active hikes shows which hikers are overdue (2 hours past the expected return, as in MH-24)
describe("StaffHikesPage overdue label (MH-205)", () => {
  beforeEach(() => {
    nextId = 1;
    vi.mocked(getRegisteredHikes).mockReset();
  });

  it("marks the hikers who are 2 hours or more past the expected return", async () => {
    vi.mocked(getRegisteredHikes).mockResolvedValue([
      hike("Anna", -(5 * 60 + 10)),
      hike("Bruno", -(2 * 60 + 1)),
      hike("Carla", -(2 * 60) + 1),
      hike("Dario", -30),
      hike("Elena", 60),
    ]);
    renderPage();
    await screen.findByText("→ Anna Peak");

    expect(label("Anna")).toHaveTextContent("Overdue · 5h");
    expect(label("Bruno")).toHaveTextContent("Overdue · 2h");
    // late, but not yet missing for MH-24
    expect(label("Carla")).toBeNull();
    expect(label("Dario")).toBeNull();
    expect(label("Elena")).toBeNull();
  });

  it("highlights the card of an overdue hiker", async () => {
    vi.mocked(getRegisteredHikes).mockResolvedValue([hike("Anna", -3 * 60), hike("Dario", 60)]);
    renderPage();
    await screen.findByText("→ Anna Peak");

    expect(card("Anna")).toHaveClass("border-red-300", "bg-red-50");
    expect(card("Dario")).not.toHaveClass("border-red-300");
  });

  it("never marks a hike that is over or has not started", async () => {
    vi.mocked(getRegisteredHikes).mockResolvedValue([
      hike("Fabio", -10 * 60, { completedAt: at(-9 * 60) }),
      hike("Gina", 10 * 60, { departureAt: at(5 * 60) }),
    ]);
    renderPage();
    await screen.findByText("→ Fabio Peak");

    expect(within(screen.getByRole("region", { name: "Past" })).getByText("→ Fabio Peak")).toBeInTheDocument();
    expect(label("Fabio")).toBeNull();
    expect(within(screen.getByRole("region", { name: "Upcoming" })).getByText("→ Gina Peak")).toBeInTheDocument();
    expect(label("Gina")).toBeNull();
  });

  it("updates the labels with Refresh", async () => {
    vi.mocked(getRegisteredHikes)
      .mockResolvedValueOnce([hike("Anna", -60)])
      .mockResolvedValueOnce([{ ...hike("Anna", -3 * 60), id: 1 }]);
    const { user } = renderPage();
    await screen.findByText("→ Anna Peak");
    expect(label("Anna")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await within(card("Anna")).findByText("Overdue · 3h")).toBeInTheDocument();
  });

});
