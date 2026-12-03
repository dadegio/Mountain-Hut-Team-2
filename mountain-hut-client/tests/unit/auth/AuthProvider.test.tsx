import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthProvider from "../../../src/auth/context/AuthProvider.tsx";
import { useAuth } from "../../../src/auth/hooks/useAuth.ts";
import { getMe, login as apiLogin, logout as apiLogout } from "../../../src/auth/api/auth-api.ts";

vi.mock("../../../src/auth/api/auth-api.ts", () => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

function Consumer() {
  const { user, loading, login, logout, refreshUser } = useAuth();
  if (loading) return <div>Loading...</div>;
  return (
    <div>
      <div data-testid="user">{user ? user.email : "guest"}</div>
      <button onClick={() => void login("a@b.com", "pass")}>Login</button>
      <button onClick={() => void logout()}>Logout</button>
      <button onClick={() => void refreshUser()}>Refresh</button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads current user on mount and supports login, logout, refreshUser, and storage sync", async () => {
    const user = userEvent.setup();
    const hiker = { id: 1, name: "Mario", surname: "Rossi", email: "m@r.it", type: "HIKER" };
    vi.mocked(getMe)
      .mockRejectedValueOnce(new Error("401"))
      .mockResolvedValueOnce(hiker)
      .mockRejectedValueOnce(new Error("401"));
    vi.mocked(apiLogin).mockResolvedValueOnce(hiker);
    vi.mocked(apiLogout).mockResolvedValueOnce({ message: "ok" });

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    expect(await screen.findByTestId("user")).toHaveTextContent("guest");

    await user.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("m@r.it");
    });

    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("guest");
    });

    // Storage sync triggers refreshUser -> resolves to hiker
    window.dispatchEvent(new StorageEvent("storage", { key: "mountain_hut_auth_changed" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("m@r.it");
    });

    // Manual refreshUser failure -> resets to guest
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("guest");
    });
  });
});
