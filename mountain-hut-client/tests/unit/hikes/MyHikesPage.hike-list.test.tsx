import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MyHikesPage from "../../../src/hikes/pages/MyHikesPage.tsx";
import { getHikeParty, getMyHikes } from "../../../src/hikes/api/hikes-api.ts";
import type { Hike, PartyMember } from "../../../src/hikes/types/hike.ts";

vi.mock("../../../src/hikes/api/hikes-api.ts", () => ({
  getMyHikes: vi.fn(),
  getHikeParty: vi.fn(),
}));

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Relative to now, so that the phases do not change as time goes by
function hike(id: number, startsIn: number, lasts: number, extra: Partial<Hike> = {}): Hike {
  const departure = Date.now() + startsIn;
  return {
    id,
    userId: 1,
    departureAt: new Date(departure).toISOString(),
    expectedReturnAt: new Date(departure + lasts).toISOString(),
    destination: `Destination ${id}`,
    routeDescription: `Route ${id}`,
    intermediatePoints: [],
    emergencyContactPhone: null,
    partySize: 1,
    createdAt: "2030-06-01 10:00:00",
    ...extra,
  };
}

function renderPage() {
  render(
    <MemoryRouter>
      <MyHikesPage />
    </MemoryRouter>,
  );
}

describe("MyHikesPage (MH-140)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows placeholders while the hikes are loading", () => {
    vi.mocked(getMyHikes).mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByLabelText("Loading hikes")).toBeInTheDocument();
  });

  it("splits the hikes into in progress, upcoming and past", async () => {
    // As the API returns them: the latest departure first
    vi.mocked(getMyHikes).mockResolvedValue([
      hike(4, 3 * DAY, 5 * HOUR),
      hike(3, 2 * DAY, 5 * HOUR),
      hike(2, -1 * HOUR, 4 * HOUR),
      hike(1, -3 * DAY, 6 * HOUR),
    ]);

    renderPage();

    const inProgress = within(await screen.findByRole("region", { name: "Hikes in progress" }));
    expect(inProgress.getAllByRole("listitem")).toHaveLength(1);
    expect(inProgress.getByText("Route 2")).toBeInTheDocument();
    expect(within(inProgress.getByRole("listitem")).getByText("In progress")).toBeInTheDocument();
    expect(inProgress.getByText(/^Expected back/)).toBeInTheDocument();

    const upcoming = within(screen.getByRole("region", { name: "Upcoming hikes" }));
    const upcomingRoutes = upcoming
      .getAllByRole("listitem")
      .map((item) => within(item).getByText(/^Route \d$/).textContent);
    expect(upcomingRoutes).toEqual(["Route 3", "Route 4"]);

    const past = within(screen.getByRole("region", { name: "Past hikes" }));
    expect(past.getAllByRole("listitem")).toHaveLength(1);
    expect(past.getByText("Route 1")).toBeInTheDocument();
    expect(past.queryByText(/^Expected back/)).not.toBeInTheDocument();

    const order = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
    expect(order).toEqual(["Hikes in progress", "Upcoming hikes", "Past hikes"]);
  });

  it("puts the hike that is due back first among those in progress", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([
      hike(2, -1 * HOUR, 8 * HOUR),
      hike(1, -2 * HOUR, 4 * HOUR),
    ]);

    renderPage();

    const inProgress = within(await screen.findByRole("region", { name: "Hikes in progress" }));
    const routes = inProgress
      .getAllByRole("listitem")
      .map((item) => within(item).getByText(/^Route \d$/).textContent);
    expect(routes).toEqual(["Route 1", "Route 2"]);
  });

  it("shows how long the hike lasts and the emergency contact", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([
      hike(1, 2 * DAY, 5 * HOUR, { emergencyContactPhone: "+39 333 123 4567" }),
    ]);

    renderPage();

    expect(await screen.findByText("Out for 5 h")).toBeInTheDocument();
    expect(screen.getByText("Emergency contact: +39 333 123 4567")).toBeInTheDocument();
  });

  it("shows the destination and the stops of a hike", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([
      hike(1, 2 * DAY, 5 * HOUR, { destination: "Lake", intermediatePoints: ["Pass", "Ridge"] }),
    ]);

    renderPage();

    expect(await screen.findByText("Lake")).toBeInTheDocument();
    expect(screen.getByText("Via Pass → Ridge")).toBeInTheDocument();
  });

  it("hides the sections without hikes", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR)]);

    renderPage();

    expect(await screen.findByRole("region", { name: "Upcoming hikes" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Hikes in progress" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Past hikes" })).not.toBeInTheDocument();
  });

  it("says so when there are no hikes, with a link to register one", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText("You haven't registered any hikes yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register a hike" })).toHaveAttribute("href", "/hikes");
  });

  it("shows the error when the hikes cannot be loaded", async () => {
    vi.mocked(getMyHikes).mockRejectedValue(new Error("API error 500"));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your hikes: API error 500",
    );
    expect(screen.queryByText("You haven't registered any hikes yet.")).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

function member(id: number, name: string, extra: Partial<PartyMember> = {}): PartyMember {
  return { id, hikeId: 1, name, surname: null, phoneNumber: null, ...extra };
}

describe("MyHikesPage party (MH-217)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows 'Just you' for a party of 1 without asking for members", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR)]);

    renderPage();

    expect(await screen.findByText("Just you")).toBeInTheDocument();
    expect(getHikeParty).not.toHaveBeenCalled();
  });

  it("shows the party size and the named members of each hike", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR, { partySize: 4 })]);
    vi.mocked(getHikeParty).mockResolvedValue({
      partySize: 4,
      members: [
        member(10, "Anna", { surname: "Rossi", phoneNumber: "+39 333 1" }),
        member(11, "Marco"),
      ],
    });

    renderPage();

    const list = within(await screen.findByRole("list", { name: "Party members" }));
    const chips = list.getAllByRole("listitem");
    expect(chips).toHaveLength(2);
    expect(within(chips[0]).getByText("Anna Rossi")).toBeInTheDocument();
    expect(within(chips[0]).getByText("+39 333 1")).toBeInTheDocument();
    expect(chips[1]).toHaveTextContent(/^Marco$/);
    expect(screen.getByText("Party of 4")).toBeInTheDocument();
    expect(screen.getByText(/2 of 3 companions named/)).toBeInTheDocument();
    expect(getHikeParty).toHaveBeenCalledWith(1);
  });

  it("says so when nobody else in the party is named", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR, { partySize: 3 })]);
    vi.mocked(getHikeParty).mockResolvedValue({ partySize: 3, members: [] });

    renderPage();

    expect(await screen.findByText(/no companions named/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Party members" })).not.toBeInTheDocument();
  });

  it("shows the cards before the members arrive", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR, { partySize: 3 })]);
    vi.mocked(getHikeParty).mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(await screen.findByText("Route 1")).toBeInTheDocument();
    expect(screen.getByText("Party of 3")).toBeInTheDocument();
    expect(screen.queryByText(/companions named/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Party members" })).not.toBeInTheDocument();
  });

  it("asks for every party at once and fills in each hike on its own", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([
      hike(2, 3 * DAY, 5 * HOUR, { partySize: 2 }),
      hike(1, 2 * DAY, 5 * HOUR, { partySize: 2 }),
    ]);
    vi.mocked(getHikeParty).mockImplementation((id) =>
      id === 1
        ? Promise.resolve({ partySize: 2, members: [member(10, "Anna", { hikeId: 1 })] })
        : new Promise(() => {}),
    );

    renderPage();

    expect(await screen.findByText("Anna")).toBeInTheDocument();
    expect(getHikeParty).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole("list", { name: "Party members" })).toHaveLength(1);
  });

  it("keeps the party size and shows no error when the members cannot be loaded", async () => {
    vi.mocked(getMyHikes).mockResolvedValue([hike(1, 2 * DAY, 5 * HOUR, { partySize: 3 })]);
    vi.mocked(getHikeParty).mockRejectedValue(new Error("API error 500"));

    renderPage();

    expect(await screen.findByText("Party of 3")).toBeInTheDocument();
    await waitFor(() => expect(getHikeParty).toHaveBeenCalledWith(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Upcoming hikes" })).toBeInTheDocument();
    expect(screen.queryByText(/companions named/)).not.toBeInTheDocument();
  });
});