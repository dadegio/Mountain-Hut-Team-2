import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BookingPage from "../../../src/booking/pages/BookingPage.tsx";
import { getAvailability } from "../../../src/booking/api/availability-api.ts";
import { createBooking } from "../../../src/booking/api/bookings-api.ts";
import { PENDING_BOOKING_KEY } from "../../../src/booking/storage/booking-draft.ts";
import { useAuth } from "../../../src/auth/hooks/useAuth.ts";
import { ApiError } from "../../../src/shared/api/client.ts";

vi.mock("../../../src/booking/api/availability-api.ts", () => ({
  getAvailability: vi.fn(),
}));

vi.mock("../../../src/booking/api/bookings-api.ts", () => ({
  createBooking: vi.fn(),
}));

vi.mock("../../../src/auth/hooks/useAuth.ts", () => ({
  useAuth: vi.fn(),
}));

function futureDate(): string {
  const d = new Date(Date.now() + 3 * 86_400_000);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

describe("BookingPage booking flow", () => {
  const date = futureDate();

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem(
      PENDING_BOOKING_KEY,
      JSON.stringify({ date, partySize: 2, slotId: "10", hasRequirements: false, description: "" }),
    );

    vi.mocked(useAuth).mockReturnValue({
      user: { id: 1, name: "Mario", surname: "Rossi", email: "m@r.it", type: "HIKER" },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    vi.mocked(getAvailability).mockResolvedValue({
      date,
      partySize: 2,
      slots: [
        {
          slotId: 10,
          from: "12:00",
          to: "14:00",
          available: true,
          availableSeats: 6,
          tables: [{ tableId: 1, code: "T1", seats: 4 }],
        },
      ],
    });
  });

  it("submits a booking, shows confirmation view, and resets on Book another table", async () => {
    const user = userEvent.setup();
    vi.mocked(createBooking).mockResolvedValue({
      id: 50,
      userId: 1,
      slotId: 10,
      partySize: 2,
      status: "PLACED",
      createdAt: "2026-12-01 10:00:00",
      reservations: [{ reservationId: 50, tableId: 1, seats: 2 }],
      allergens: [{ id: 1, name: "Gluten" }],
      description: "Window table",
    });

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>,
    );

    const bookBtn = await screen.findByRole("button", { name: "Book" });
    await user.click(bookBtn);

    expect(await screen.findByRole("heading", { name: "Booking confirmed" })).toBeInTheDocument();
    expect(screen.getByText("12:00–14:00")).toBeInTheDocument();
    expect(screen.getByText("T1 (2)")).toBeInTheDocument();
    expect(screen.getByText("Gluten")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Make another booking" }));
    expect(await screen.findByRole("heading", { name: "Book a table" })).toBeInTheDocument();
  });

  it.each([
    [new ApiError(401, "Unauthorized"), "Please log in to book a table."],
    [new ApiError(403, "Forbidden"), "Only hikers can book a table."],
    [new ApiError(404, "Not found"), "This slot no longer exists. Please refresh and try again."],
    [new ApiError(409, "No seats left"), "No seats left"],
    [new ApiError(400, "Bad request"), "Some booking details are invalid. Please check the form."],
    [new Error("Network error"), "Something went wrong. Please try again."],
  ])("shows friendly error message on %o", async (err, expected) => {
    const user = userEvent.setup();
    vi.mocked(createBooking).mockRejectedValueOnce(err);

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>,
    );

    const bookBtn = await screen.findByRole("button", { name: "Book" });
    await user.click(bookBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(expected);
    });
  });

  it("shows availability error if getAvailability rejects", async () => {
    vi.mocked(getAvailability).mockRejectedValueOnce(new Error("Server unavailable"));

    render(
      <MemoryRouter>
        <BookingPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Server unavailable/)).toBeInTheDocument();
  });
});
