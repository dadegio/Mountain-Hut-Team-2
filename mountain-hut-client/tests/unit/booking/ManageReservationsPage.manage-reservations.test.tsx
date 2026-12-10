import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ManageReservationsPage from "../../../src/booking/pages/ManageReservationsPage.tsx";
import { getAvailability } from "../../../src/booking/api/availability-api.ts";
import {
  createStaffBooking,
  getStaffBookings,
} from "../../../src/booking/api/bookings-api.ts";
import { searchHikers } from "../../../src/booking/api/hikers-api.ts";
import { ApiError } from "../../../src/shared/api/client.ts";
import type { StaffBooking } from "../../../src/booking/types/booking.ts";
import type { HikerMatch } from "../../../src/booking/types/hiker.ts";

// Only the calls to the backend are replaced: the page and the creation flow are the real ones
vi.mock("../../../src/booking/api/bookings-api.ts", () => ({
  getStaffBookings: vi.fn(),
  createStaffBooking: vi.fn(),
}));
vi.mock("../../../src/booking/api/availability-api.ts", () => ({
  getAvailability: vi.fn(),
}));
vi.mock("../../../src/booking/api/hikers-api.ts", () => ({
  searchHikers: vi.fn(),
  createHiker: vi.fn(),
}));

const TODAY = "2026-11-04"; // a Wednesday
const IN_30_DAYS = "2026-12-04";

const mario: HikerMatch = {
  id: 7,
  name: "Mario",
  surname: "Rossi",
  email: "mario.rossi@example.com",
  phoneNumber: "+393331234567",
};

function reservation(overrides: Partial<StaffBooking> = {}): StaffBooking {
  return {
    bookingId: 12,
    status: "PLACED",
    partySize: 2,
    description: "Table near the window",
    allergens: [{ id: 3, name: "Peanuts" }],
    date: "2026-11-05",
    slot: { id: 1, from: "19:00", to: "21:00" },
    hiker: { id: 7, name: "Mario", surname: "Rossi", phoneNumber: null, email: null },
    tables: [{ id: 3, code: "T3", seats: 2 }],
    ...overrides,
  };
}

const anna = reservation({
  bookingId: 13,
  status: "CANCELED",
  partySize: 1,
  description: null,
  allergens: [],
  date: "2026-11-06",
  slot: { id: 2, from: "12:00", to: "14:00" },
  hiker: { id: 8, name: "Anna", surname: null, phoneNumber: null, email: null },
  tables: [],
});

function renderPage(path = "/employee/reservations") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ManageReservationsPage />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const row = (id: number) => screen.findByRole("listitem", { name: `Reservation #${id}` });
const plusButton = () => screen.getByRole("button", { name: "Create a new reservation" });

describe("ManageReservationsPage (MH-249)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Only the clock is fixed: the timers of the hiker search keep running
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 4, 12, 0));
    vi.mocked(getAvailability).mockResolvedValue({
      date: TODAY,
      partySize: 2,
      slots: [
        {
          slotId: 1,
          from: "19:00",
          to: "21:00",
          availableSeats: 6,
          available: true,
          tables: [{ tableId: 3, code: "T3", freeSeats: 6 }],
          allocation: null,
        },
      ],
    });
    vi.mocked(searchHikers).mockResolvedValue([mario]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("list", () => {
    it("asks for the reservations of today and the next 30 days", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([]);
      renderPage();

      expect(screen.getByRole("heading", { name: "Manage reservations" })).toBeInTheDocument();
      expect(getStaffBookings).toHaveBeenCalledWith(TODAY, IN_30_DAYS);
      expect(screen.getByText("Today – Fri 4 Dec")).toBeInTheDocument();
    });

    it("says it is loading until the reservations arrive", async () => {
      vi.mocked(getStaffBookings).mockReturnValue(new Promise(() => {}));
      renderPage();

      expect(screen.getByRole("status")).toHaveTextContent("Loading reservations…");
    });

    it("shows each reservation with id, hiker, date and slot, party, tables, notes, allergens and status", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([reservation()]);
      renderPage();

      const mario = await row(12);
      expect(within(mario).getByText("#12")).toBeInTheDocument();
      expect(within(mario).getByText("Mario Rossi")).toBeInTheDocument();
      expect(within(mario).getByText("Thu 5 Nov, 19:00–21:00")).toBeInTheDocument();
      expect(within(mario).getByText("2 people")).toBeInTheDocument();
      expect(within(mario).getByText("T3 · 2 seats")).toBeInTheDocument();
      expect(within(mario).getByText("Table near the window")).toBeInTheDocument();
      expect(within(mario).getByRole("list", { name: "Allergens" })).toHaveTextContent("Peanuts");
      expect(within(mario).getByText("Booked")).toBeInTheDocument();
    });

    it("marks a canceled reservation clearly", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([reservation(), anna]);
      renderPage();

      const canceled = await row(13);
      expect(within(canceled).getByText("Canceled")).toBeInTheDocument();
      expect(within(canceled).getByText("Anna")).toBeInTheDocument();
      expect(within(canceled).getByText("No tables")).toBeInTheDocument();
      expect(within(await row(12)).queryByText("Canceled")).not.toBeInTheDocument();
    });

    it("says when there are no reservations", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([]);
      renderPage();

      expect(await screen.findByText("No reservations yet")).toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Reservations" })).not.toBeInTheDocument();
    });

    it("shows when the reservations cannot be loaded, and loads them again with Retry", async () => {
      vi.mocked(getStaffBookings)
        .mockRejectedValueOnce(new ApiError(500, "Server unavailable"))
        .mockResolvedValueOnce([reservation()]);
      const user = renderPage();

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Could not load the reservations: Server unavailable");

      await user.click(within(alert).getByRole("button", { name: "Retry" }));

      expect(await row(12)).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(getStaffBookings).toHaveBeenCalledTimes(2);
    });
  });

  describe("search", () => {
    it("filters the list as staff type, ignoring case", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([reservation(), anna]);
      const user = renderPage();
      await row(12);

      await user.type(screen.getByRole("searchbox", { name: "Search reservations" }), "ANNA");

      expect(screen.getByRole("listitem", { name: "Reservation #13" })).toBeInTheDocument();
      expect(screen.queryByRole("listitem", { name: "Reservation #12" })).not.toBeInTheDocument();
    });

    it("finds a reservation by its id", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([reservation(), anna]);
      const user = renderPage();
      await row(12);

      await user.type(screen.getByRole("searchbox", { name: "Search reservations" }), "#12");

      expect(screen.getByRole("listitem", { name: "Reservation #12" })).toBeInTheDocument();
      expect(screen.queryByRole("listitem", { name: "Reservation #13" })).not.toBeInTheDocument();
    });

    it("says when nothing matches, and shows everything again when the search is cleared", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([reservation(), anna]);
      const user = renderPage();
      await row(12);
      const search = screen.getByRole("searchbox", { name: "Search reservations" });

      await user.type(search, "verdi");
      expect(screen.getByText("No reservations match your search")).toBeInTheDocument();

      await user.clear(search);
      expect(screen.getAllByRole("listitem", { name: /Reservation #/ })).toHaveLength(2);
    });
  });

  describe("creating a reservation", () => {
    it("opens the creation flow under the + button, and closes it again", async () => {
      vi.mocked(getStaffBookings).mockResolvedValue([]);
      const user = renderPage();

      expect(plusButton()).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByLabelText("People")).not.toBeInTheDocument();

      await user.click(plusButton());
      expect(screen.getByLabelText("People")).toBeInTheDocument();

      const close = screen.getByRole("button", { name: "Close the new reservation" });
      expect(close).toHaveAttribute("aria-expanded", "true");
      await user.click(close);
      expect(screen.queryByLabelText("People")).not.toBeInTheDocument();
    });

    it("can create a reservation even when the list could not be loaded", async () => {
      vi.mocked(getStaffBookings).mockRejectedValue(new ApiError(500, "Server unavailable"));
      const user = renderPage();
      await screen.findByRole("alert");

      await user.click(plusButton());

      expect(screen.getByLabelText("People")).toBeInTheDocument();
    });

    it("loads the list again after a reservation, so it shows the new one", async () => {
      const created = reservation({ bookingId: 20, description: null, allergens: [] });
      vi.mocked(getStaffBookings).mockResolvedValueOnce([]).mockResolvedValueOnce([created]);
      vi.mocked(createStaffBooking).mockResolvedValue({
        status: "PLACED",
        userId: 7,
        slotId: 1,
        partySize: 2,
        reservations: [{ reservationId: 31, tableId: 3, seats: 2 }],
      });
      const user = renderPage();
      expect(await screen.findByText("No reservations yet")).toBeInTheDocument();

      await user.click(plusButton());
      await user.click(await screen.findByRole("button", { name: /19:00–21:00/ }));
      await user.type(screen.getByLabelText("Name, phone or email"), "rossi");
      await user.click(await screen.findByRole("button", { name: /Mario Rossi/ }));
      await user.click(screen.getByRole("button", { name: "Reserve" }));

      expect(await screen.findByText("✓ Reservation confirmed")).toBeInTheDocument();
      expect(await row(20)).toBeInTheDocument();
      expect(getStaffBookings).toHaveBeenCalledTimes(2);
      expect(screen.queryByText("No reservations yet")).not.toBeInTheDocument();
    });
  });
});
