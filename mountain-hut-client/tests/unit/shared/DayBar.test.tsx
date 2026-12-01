import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DayBar from "../../../src/shared/components/DayBar.tsx";
import { todayString } from "../../../src/shared/utils/date.ts";

describe("DayBar", () => {
  it("navigates to previous and next day and updates on date input change", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<DayBar date="2026-11-15" onChange={onChange} />);

    expect(screen.queryByText("Today")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous day" }));
    expect(onChange).toHaveBeenCalledWith("2026-11-14");

    await user.click(screen.getByRole("button", { name: "Next day" }));
    expect(onChange).toHaveBeenCalledWith("2026-11-16");

    const input = screen.getByLabelText("Day");
    fireEvent.change(input, { target: { value: "2026-11-20" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-11-20");
  });

  it("shows Today badge when date matches today", () => {
    render(<DayBar date={todayString()} onChange={vi.fn()} />);
    expect(screen.getByText("Today")).toBeInTheDocument();
  });
});
