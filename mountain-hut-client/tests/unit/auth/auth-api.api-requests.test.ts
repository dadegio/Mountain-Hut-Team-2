import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgotPassword,
  getMe,
  login,
  logout,
  register,
  resetPassword,
} from "../../../src/auth/api/auth-api.ts";

function fakeResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "",
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe("auth-api", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("login sends POST /api/v1/auth/login", async () => {
    const user = { id: 1, email: "a@b.com", name: "A", surname: "B", type: "HIKER" };
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, user));
    vi.stubGlobal("fetch", fetchMock);

    const res = await login("a@b.com", "secret");
    expect(res).toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "a@b.com", password: "secret" }),
      }),
    );
  });

  it("logout sends POST /api/v1/auth/logout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { message: "Logged out" }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await logout();
    expect(res).toEqual({ message: "Logged out" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/logout",
      expect.objectContaining({ method: "POST", body: JSON.stringify({}) }),
    );
  });

  it("getMe sends GET /api/v1/auth/me", async () => {
    const user = { id: 1, email: "a@b.com", name: "A", surname: "B", type: "HIKER" };
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, user));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getMe()).toEqual(user);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/me");
  });

  it("register sends POST /api/v1/auth/register", async () => {
    const payload = {
      email: "a@b.com",
      password: "Password123!",
      name: "A",
      surname: "B",
      phoneNumber: "+393331234567",
    };
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(201, { id: 2, ...payload, type: "HIKER" }));
    vi.stubGlobal("fetch", fetchMock);

    await register(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/register",
      expect.objectContaining({ method: "POST", body: JSON.stringify(payload) }),
    );
  });

  it("forgotPassword sends POST /api/v1/auth/forgot-password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { message: "Sent" }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await forgotPassword("a@b.com")).toEqual({ message: "Sent" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/forgot-password",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ email: "a@b.com" }) }),
    );
  });

  it("resetPassword sends POST /api/v1/auth/reset-password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { message: "Reset" }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await resetPassword("tok", "NewPass123!")).toEqual({ message: "Reset" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/reset-password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token: "tok", newPassword: "NewPass123!" }),
      }),
    );
  });
});
