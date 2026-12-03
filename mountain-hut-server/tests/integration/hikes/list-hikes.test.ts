import argon2 from "argon2";
import { StatusCodes } from "http-status-codes";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { hikesTable, usersTable, type UserType } from "#src/db/schema";
import { buildApp } from "#src/server";
import {
  createIsolatedTestDatabase,
  resetTestDatabase,
} from "../../test-database.ts";

const testDb = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createIsolatedTestDatabase> | null,
}));

vi.mock("#src/db/database", () => ({
  get db() {
    if (!testDb.instance) {
      throw new Error("Test database not initialized");
    }
    return testDb.instance.db;
  },
}));

describe("GET /api/v1/hikes/", () => {
  const app = buildApp({ logger: false });

  beforeAll(async () => {
    testDb.instance = createIsolatedTestDatabase();
    await app.ready();
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.instance!.client);
  });

  afterAll(async () => {
    await app.close();
    if (testDb.instance) {
      testDb.instance.client.close();
      testDb.instance.cleanup();
    }
  });

  async function createUser(
    overrides: Partial<{
      email: string;
      password: string;
      name: string;
      surname: string;
      phoneNumber: string | null;
      type: UserType;
    }> = {},
  ) {
    const email =
      overrides.email ??
      `user-${Math.random().toString(36).slice(2, 10)}@example.com`;
    const password = overrides.password ?? "StrongPass123!";
    const passwordHash = await argon2.hash(password);

    const [user] = await testDb
      .instance!.db.insert(usersTable)
      .values({
        email,
        passwordHash,
        name: overrides.name ?? "Mario",
        surname: overrides.surname ?? "Rossi",
        phoneNumber:
          overrides.phoneNumber === undefined
            ? "+39 333 1234567"
            : overrides.phoneNumber,
        type: overrides.type ?? "HIKER",
      })
      .returning();

    return { user, password };
  }

  async function loginAndGetCookie(email: string, password: string) {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(response.statusCode).toBe(StatusCodes.OK);

    const setCookie = response.headers["set-cookie"];
    const rawCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    expect(rawCookie).toBeDefined();
    return rawCookie!.split(";")[0];
  }

  async function createStaffCookie(type: "EMPLOYEE" | "MANAGER" = "EMPLOYEE") {
    const { user, password } = await createUser({
      type,
      email: `${type.toLowerCase()}@mountain-hut.test`,
    });
    return loginAndGetCookie(user.email!, password);
  }

  async function seedHike(
    userId: number,
    overrides: Partial<{
      departureAt: string;
      expectedReturnAt: string;
      destination: string;
      routeDescription: string;
      intermediatePoints: string[];
      emergencyContactPhone: string | null;
      completedAt: string | null;
    }> = {},
  ) {
    const [hike] = await testDb
      .instance!.db.insert(hikesTable)
      .values({
        userId,
        departureAt: overrides.departureAt ?? "2026-06-15T08:00:00.000Z",
        expectedReturnAt:
          overrides.expectedReturnAt ?? "2026-06-15T16:00:00.000Z",
        destination: overrides.destination ?? "Rifugio Lagazuoi",
        routeDescription:
          overrides.routeDescription ?? "Trail 402 via Forcella",
        intermediatePoints: overrides.intermediatePoints ?? ["Passo Falzarego"],
        emergencyContactPhone:
          overrides.emergencyContactPhone === undefined
            ? "+39 340 9998888"
            : overrides.emergencyContactPhone,
        completedAt: overrides.completedAt ?? null,
      })
      .returning();

    return hike;
  }

  describe("authorization", () => {
    it("returns 401 when unauthenticated", async () => {
      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
      });

      expect(response.statusCode).toBe(StatusCodes.UNAUTHORIZED);
    });

    it("returns 403 for non-staff users (HIKER)", async () => {
      const { user, password } = await createUser({ type: "HIKER" });
      const cookie = await loginAndGetCookie(user.email!, password);

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.FORBIDDEN);
    });

    it.each(["EMPLOYEE", "MANAGER"] as const)(
      "allows %s users",
      async (role) => {
        const cookie = await createStaffCookie(role);

        const response = await app.inject({
          method: "GET",
          url: "/api/v1/hikes/",
          headers: { cookie },
        });

        expect(response.statusCode).toBe(StatusCodes.OK);
        expect(response.json()).toEqual([]);
      },
    );
  });

  describe("unfiltered listing", () => {
    it("returns all hikes ordered by expectedReturnAt asc, then id asc, with hiker details", async () => {
      const cookie = await createStaffCookie("EMPLOYEE");
      const { user: hikerA } = await createUser({
        name: "Elena",
        surname: "Bianchi",
        phoneNumber: "+39 333 1111111",
      });
      const { user: hikerB } = await createUser({
        name: "Luca",
        surname: "Verdi",
        phoneNumber: null,
      });

      const laterReturn = await seedHike(hikerA.id, {
        destination: "Monte Pelmo",
        departureAt: "2026-06-15T06:00:00.000Z",
        expectedReturnAt: "2026-06-15T18:00:00.000Z",
        completedAt: "2026-06-15T17:30:00.000Z",
      });
      const earlierReturnFirstId = await seedHike(hikerB.id, {
        destination: "Croda da Lago",
        departureAt: "2026-06-15T07:00:00.000Z",
        expectedReturnAt: "2026-06-15T12:00:00.000Z",
        completedAt: null,
      });
      const earlierReturnSecondId = await seedHike(hikerA.id, {
        destination: "Cinque Torri",
        departureAt: "2026-06-15T07:30:00.000Z",
        expectedReturnAt: "2026-06-15T12:00:00.000Z",
        completedAt: null,
      });

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.OK);
      const body = response.json();
      expect(body).toHaveLength(3);
      expect(body.map((h: { id: number }) => h.id)).toEqual([
        earlierReturnFirstId.id,
        earlierReturnSecondId.id,
        laterReturn.id,
      ]);

      expect(body[0]).toMatchObject({
        id: earlierReturnFirstId.id,
        userId: hikerB.id,
        destination: "Croda da Lago",
        completedAt: null,
        hiker: {
          name: "Luca",
          surname: "Verdi",
          phoneNumber: null,
        },
      });
      expect(body[2]).toMatchObject({
        id: laterReturn.id,
        userId: hikerA.id,
        destination: "Monte Pelmo",
        completedAt: "2026-06-15T17:30:00.000Z",
        hiker: {
          name: "Elena",
          surname: "Bianchi",
          phoneNumber: "+39 333 1111111",
        },
      });
    });
  });

  describe("time-range filtering (departureAt and expectedReturnAt)", () => {
    it("filters by departureAt (inclusive upper bound) and expectedReturnAt (inclusive lower bound)", async () => {
      const cookie = await createStaffCookie("MANAGER");
      const { user: hiker } = await createUser();

      // Outside: departs after departureAt bound
      await seedHike(hiker.id, {
        destination: "Too Late Departure",
        departureAt: "2026-06-15T10:01:00.000Z",
        expectedReturnAt: "2026-06-15T15:00:00.000Z",
      });

      // Outside: returns before expectedReturnAt bound
      await seedHike(hiker.id, {
        destination: "Too Early Return",
        departureAt: "2026-06-15T07:00:00.000Z",
        expectedReturnAt: "2026-06-15T11:59:00.000Z",
      });

      // Inside: exact inclusive boundaries
      const exactBoundary = await seedHike(hiker.id, {
        destination: "Exact Boundary",
        departureAt: "2026-06-15T10:00:00.000Z",
        expectedReturnAt: "2026-06-15T12:00:00.000Z",
      });

      // Inside: strictly overlapping range
      const overlapping = await seedHike(hiker.id, {
        destination: "Overlapping Hike",
        departureAt: "2026-06-15T08:00:00.000Z",
        expectedReturnAt: "2026-06-15T16:00:00.000Z",
      });

      // Combined bounds
      const rangeResponse = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: {
          departureAt: "2026-06-15T10:00:00Z",
          expectedReturnAt: "2026-06-15T12:00:00Z",
        },
        headers: { cookie },
      });

      expect(rangeResponse.statusCode).toBe(StatusCodes.OK);
      expect(rangeResponse.json().map((h: { id: number }) => h.id)).toEqual([
        exactBoundary.id,
        overlapping.id,
      ]);

      // departureAt only
      const depOnlyResponse = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: { departureAt: "2026-06-15T10:00:00Z" },
        headers: { cookie },
      });
      expect(depOnlyResponse.statusCode).toBe(StatusCodes.OK);
      expect(depOnlyResponse.json()).toHaveLength(3);

      // expectedReturnAt only
      const retOnlyResponse = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: { expectedReturnAt: "2026-06-15T12:00:00Z" },
        headers: { cookie },
      });
      expect(retOnlyResponse.statusCode).toBe(StatusCodes.OK);
      expect(retOnlyResponse.json()).toHaveLength(3);
    });

    it("normalizes timezone offsets when comparing timestamps", async () => {
      const cookie = await createStaffCookie("EMPLOYEE");
      const { user: hiker } = await createUser();

      const matching = await seedHike(hiker.id, {
        destination: "Offset Match",
        departureAt: "2026-06-15T08:00:00.000Z",
        expectedReturnAt: "2026-06-15T14:00:00.000Z",
      });

      // 10:00+02:00 === 08:00Z; 16:00+02:00 === 14:00Z
      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: {
          departureAt: "2026-06-15T10:00:00+02:00",
          expectedReturnAt: "2026-06-15T16:00:00+02:00",
        },
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.OK);
      expect(response.json().map((h: { id: number }) => h.id)).toEqual([
        matching.id,
      ]);
    });
  });

  describe("active filter (status=active)", () => {
    it("returns started, uncompleted hikes (including overdue) and excludes completed and future hikes", async () => {
      const cookie = await createStaffCookie("EMPLOYEE");
      const { user: hiker } = await createUser();

      const now = Date.now();
      const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();
      const hour = 60 * 60 * 1000;

      // Active & overdue: started 5h ago, expected back 1h ago, completedAt is NULL
      const overdueActive = await seedHike(hiker.id, {
        destination: "Overdue Active",
        departureAt: iso(-5 * hour),
        expectedReturnAt: iso(-1 * hour),
        completedAt: null,
      });

      // Active & on-time: started 2h ago, expected back in 2h, completedAt is NULL
      const ongoingActive = await seedHike(hiker.id, {
        destination: "Ongoing Active",
        departureAt: iso(-2 * hour),
        expectedReturnAt: iso(2 * hour),
        completedAt: null,
      });

      // Completed: started 4h ago, completed 1h ago
      await seedHike(hiker.id, {
        destination: "Already Completed",
        departureAt: iso(-4 * hour),
        expectedReturnAt: iso(-1 * hour),
        completedAt: iso(-1 * hour),
      });

      // Future planned: starts in 2h, completedAt is NULL (not active yet)
      await seedHike(hiker.id, {
        destination: "Future Planned",
        departureAt: iso(2 * hour),
        expectedReturnAt: iso(6 * hour),
        completedAt: null,
      });

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: { status: "active" },
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.OK);
      expect(response.json().map((h: { id: number }) => h.id)).toEqual([
        overdueActive.id,
        ongoingActive.id,
      ]);
    });

    it("combines status=active with expectedReturnAt filter", async () => {
      const cookie = await createStaffCookie("MANAGER");
      const { user: hiker } = await createUser();

      const now = Date.now();
      const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();
      const hour = 60 * 60 * 1000;

      await seedHike(hiker.id, {
        destination: "Overdue Active",
        departureAt: iso(-5 * hour),
        expectedReturnAt: iso(-1 * hour),
        completedAt: null,
      });
      const ongoingActive = await seedHike(hiker.id, {
        destination: "Ongoing Active",
        departureAt: iso(-2 * hour),
        expectedReturnAt: iso(3 * hour),
        completedAt: null,
      });

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query: {
          status: "active",
          expectedReturnAt: iso(1 * hour),
        },
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.OK);
      expect(response.json().map((h: { id: number }) => h.id)).toEqual([
        ongoingActive.id,
      ]);
    });
  });

  describe("query validation", () => {
    it.each<Record<string, string>>([
      { active: "true" },
      { expectedDepartureAt: "2026-06-15T12:00:00Z" },
      { status: "complet3d" },
      { departureAt: "2026-06-15T10:00:00" }, // missing Z or offset
    ])("returns 400 for invalid query %o", async (query) => {
      const cookie = await createStaffCookie("EMPLOYEE");

      const response = await app.inject({
        method: "GET",
        url: "/api/v1/hikes/",
        query,
        headers: { cookie },
      });

      expect(response.statusCode).toBe(StatusCodes.BAD_REQUEST);
    });
  });
});
