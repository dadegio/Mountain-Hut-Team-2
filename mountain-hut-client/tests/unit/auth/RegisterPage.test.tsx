import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterPage from "../../../src/auth/pages/RegisterPage.tsx";
import { register } from "../../../src/auth/api/auth-api.ts";
import { useAuth } from "../../../src/auth/hooks/useAuth.ts";
import { ApiError } from "../../../src/shared/api/client.ts";

vi.mock("../../../src/auth/api/auth-api.ts", () => ({
  register: vi.fn(),
}));

vi.mock("../../../src/auth/hooks/useAuth.ts", () => ({
  useAuth: vi.fn(),
}));

describe("RegisterPage", () => {
  const loginMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      login: loginMock,
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });
  });

  function renderRegister() {
    return render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/booking" element={<div>Booking Page</div>} />
          <Route path="/" element={<div>Home Page</div>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it("redirects logged-in users to /", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 1,
        name: "Mario",
        surname: "Rossi",
        email: "m@r.it",
        type: "HIKER",
      },
      loading: false,
      login: loginMock,
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });
    renderRegister();
    expect(screen.getByText("Home Page")).toBeInTheDocument();
  });

  it("validates required fields, password length, and password match", async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.click(screen.getByRole("button", { name: /Create account/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please fill in all required fields.",
    );

    await user.type(screen.getByLabelText(/^Name/i), "Mario");
    await user.type(screen.getByLabelText(/Surname/i), "Rossi");
    await user.type(screen.getByLabelText(/Email/i), "mario@example.com");
    await user.type(screen.getByLabelText(/Phone/i), "+393331234567");
    await user.type(screen.getByLabelText(/^Password/i), "short");
    await user.type(screen.getByLabelText(/Confirm/i), "short");
    await user.click(screen.getByRole("button", { name: /Create account/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Password must be at least 8 characters.",
    );

    await user.clear(screen.getByLabelText(/^Password/i));
    await user.type(screen.getByLabelText(/^Password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /Create account/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Passwords do not match.",
    );
  });

  it("registers, logs in, and navigates to /booking", async () => {
    const user = userEvent.setup();
    vi.mocked(register).mockResolvedValue({
      id: 1,
      name: "Mario",
      surname: "Rossi",
      email: "mario@example.com",
      type: "HIKER",
    });
    loginMock.mockResolvedValue({
      id: 1,
      name: "Mario",
      surname: "Rossi",
      email: "mario@example.com",
      type: "HIKER",
    });

    renderRegister();

    await user.type(screen.getByLabelText(/^Name/i), "Mario");
    await user.type(screen.getByLabelText(/Surname/i), "Rossi");
    await user.type(screen.getByLabelText(/Email/i), "mario@example.com");
    await user.type(screen.getByLabelText(/Phone/i), "+393331234567");
    await user.type(screen.getByLabelText(/^Password/i), "Password123!");
    await user.type(screen.getByLabelText(/Confirm/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /Create account/i }));

    await waitFor(() => {
      expect(register).toHaveBeenCalledTimes(1);
      expect(loginMock).toHaveBeenCalledWith(
        "mario@example.com",
        "Password123!",
      );
      expect(screen.getByText("Booking Page")).toBeInTheDocument();
    });
  });

  it("displays 400 and generic error messages on failure", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(register)
      .mockRejectedValueOnce(new ApiError(400, "Bad Request"))
      .mockRejectedValueOnce(new Error("Offline"));

    renderRegister();

    await user.type(screen.getByLabelText(/^Name/i), "Mario");
    await user.type(screen.getByLabelText(/Surname/i), "Rossi");
    await user.type(screen.getByLabelText(/Email/i), "mario@example.com");
    await user.type(screen.getByLabelText(/Phone/i), "+393331234567");
    await user.type(screen.getByLabelText(/^Password/i), "Password123!");
    await user.type(screen.getByLabelText(/Confirm/i), "Password123!");

    await user.click(screen.getByRole("button", { name: /Create account/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Some fields are invalid.",
    );

    // user needs to retype password if something goes wrong.
    await user.type(screen.getByLabelText(/^Password/i), "Password123!");
    await user.type(screen.getByLabelText(/Confirm/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /Create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
  });
});
