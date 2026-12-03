import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CopyTablesPicker from "../../../src/slots/components/CopyTablesPicker.tsx";
import { getSlots } from "../../../src/slots/api/slots-api.ts";

vi.mock("../../../src/slots/api/slots-api.ts", () => ({
  getSlots: vi.fn(),
}));

describe("CopyTablesPicker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("navigates days, handles empty/error states, and closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    vi.mocked(getSlots)
      .mockResolvedValue([])
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce([
        {
          id: 1,
          date: "2026-11-16",
          from: "12:00",
          to: "14:00",
          totalSeats: 4,
          tables: [{ id: 1, code: "T1", seats: 4 }],
        },
      ]);

    render(
      <CopyTablesPicker targetDate="2026-11-16" onPick={vi.fn()} onClose={onClose} />,
    );

    await waitFor(() => {
      expect(getSlots).toHaveBeenCalledWith("2026-11-15");
    });

    // Previous day -> triggers error
    await user.click(screen.getByRole("button", { name: "Previous day" }));
    expect(await screen.findByText(/Network error/)).toBeInTheDocument();

    // Next day -> loads slot
    await user.click(screen.getByRole("button", { name: "Next day" }));
    await waitFor(() => {
      expect(getSlots).toHaveBeenLastCalledWith("2026-11-15");
    });

    // Change date input directly
    fireEvent.change(screen.getByLabelText("Day to copy from"), {
      target: { value: "2026-11-16" },
    });
    await waitFor(() => {
      expect(getSlots).toHaveBeenLastCalledWith("2026-11-16");
    });

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
