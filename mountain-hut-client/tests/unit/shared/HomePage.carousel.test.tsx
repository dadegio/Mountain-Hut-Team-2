import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../../../src/shared/pages/HomePage.tsx";
import { useAuth } from "../../../src/auth/hooks/useAuth.ts";
import { forgotPassword } from "../../../src/auth/api/auth-api.ts";

vi.mock("../../../src/auth/hooks/useAuth.ts", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../../../src/auth/api/auth-api.ts", () => ({
  forgotPassword: vi.fn(),
}));

describe("HomePage carousel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });
  });

  it("navigates carousel slides with next/prev buttons, dots, and hover pause", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    const nextBtn = screen.getByRole("button", { name: "Next slide" });
    const prevBtn = screen.getByRole("button", { name: "Previous slide" });

    // Start on video slide (slide 1) -> go to slide 2 -> go to slide 3 -> wrap back
    await user.click(nextBtn);
    const dot3 = screen.getByRole("button", { name: "Go to slide 3" });
    await user.click(dot3);
    await user.click(prevBtn);

    const carouselBox = container.querySelector(".overflow-hidden.rounded-3xl");
    expect(carouselBox).toBeInTheDocument();
    if (carouselBox) {
      fireEvent.mouseEnter(carouselBox);
      fireEvent.mouseLeave(carouselBox);
    }
  });

  it("allows temporary account user to resend reset email link and handles errors", async () => {
    const user = userEvent.setup();
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 9, name: "Temp", surname: "User", email: "temp@example.com", type: "TEMPORARY" },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });
    vi.mocked(forgotPassword)
      .mockResolvedValueOnce({ message: "Sent" })
      .mockRejectedValueOnce(new Error("SMTP error"));

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Resend email link/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new reset link has been sent to your email.",
    );

    await user.click(screen.getByRole("button", { name: /Resend email link/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Failed to resend email. Please try again shortly.",
    );
  });
});
