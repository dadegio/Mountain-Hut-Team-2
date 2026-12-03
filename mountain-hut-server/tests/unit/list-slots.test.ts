import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  reservationsTable,
  tableAvailabilityTable,
  tablesTable,
  timeSlotTable,
  usersTable,
} from "#src/db/schema";
import {
  createIsolatedTestDatabase,
  resetTestDatabase,
} from "../test-database.ts";

const testDb = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createIsolatedTestDatabase> | null,
}));

vi.mock("#src/db/database", () => ({
  get db() {
    if (!testDb.instance) {
      throw new Error("Test database has not been initialized");
    }
    return testDb.instance.db;
  },
}));

import { buildApp } from "#src/server";
import { listSlots } from "#src/slots/slots";

describe("listSlots and GET /api/v1/slots", () => {
  let app: ReturnType<typeof buildApp>;

  beforeAll(() => {
    testDb.instance = createIsolatedTestDatabase();
    app = buildApp({ logger: false });
  });

  beforeEach(async () => await resetTestDatabase(testDb.instance!.client));

  afterAll(async () => {
    await app?.close();
    testDb.instance?.client.close();
    testDb.instance?.cleanup();
  });

  async function seedUser(name = "Test Hiker") {
    const [user] = await testDb
      .instance!.db.insert(usersTable)
      .values({ name, type: "THROWAWAY" })
      .returning();
    return user;
  }

  it("returns an empty array when no slots exist in the date range", async () => {
    const result = await listSlots("2026-07-01", "2026-07-07");
    expect(result).toEqual([]);
  });

  it("filters slots inclusively by [from, to] and orders by date then from", async () => {
    await testDb.instance!.db.insert(timeSlotTable).values([
      { date: "2026-07-09", from: "12:00", to: "13:30" }, // before range
      { date: "2026-07-12", from: "12:00", to: "13:30" }, // on 'to'
      { date: "2026-07-10", from: "19:00", to: "20:30" }, // on 'from', later time
      { date: "2026-07-10", from: "12:00", to: "13:30" }, // on 'from', earlier time
      { date: "2026-07-13", from: "12:00", to: "13:30" }, // after range
    ]);

    const result = await listSlots("2026-07-10", "2026-07-12");

    expect(
      result.map((s) => ({ date: s.date, from: s.from, to: s.to })),
    ).toEqual([
      { date: "2026-07-10", from: "12:00", to: "13:30" },
      { date: "2026-07-10", from: "19:00", to: "20:30" },
      { date: "2026-07-12", from: "12:00", to: "13:30" },
    ]);
  });

  it("returns a slot without tables with totalSeats 0 and an empty tables array", async () => {
    const [slot] = await testDb
      .instance!.db.insert(timeSlotTable)
      .values({ date: "2026-07-15", from: "12:00", to: "13:30" })
      .returning();

    const result = await listSlots("2026-07-15", "2026-07-15");

    expect(result).toEqual([
      {
        id: slot.id,
        date: "2026-07-15",
        from: "12:00",
        to: "13:30",
        totalSeats: 0,
        tables: [],
      },
    ]);
  });

  it("sums table seats into totalSeats and sums active reservation partySize into booked per table", async () => {
    const db = testDb.instance!.db;
    const user = await seedUser();

    const [tableA, tableB, tableC] = await db
      .insert(tablesTable)
      .values([
        { code: "T1", seats: 4 },
        { code: "T2", seats: 6 },
        { code: "T3", seats: 8 },
      ])
      .returning();

    const [slot1, slot2] = await db
      .insert(timeSlotTable)
      .values([
        { date: "2026-07-20", from: "12:00", to: "13:30" },
        { date: "2026-07-20", from: "19:00", to: "20:30" },
      ])
      .returning();

    // slot1 has T1 (4), T2 (6), T3 (8) -> totalSeats = 18
    // slot2 has T1 (4) -> totalSeats = 4
    await db.insert(tableAvailabilityTable).values([
      { slotId: slot1.id, tableId: tableA.id },
      { slotId: slot1.id, tableId: tableB.id },
      { slotId: slot1.id, tableId: tableC.id },
      { slotId: slot2.id, tableId: tableA.id },
    ]);

    await db.insert(reservationsTable).values([
      // slot1, T1: PLACED (2) + FULFILLED (1) = 3; CANCELED (4) excluded
      {
        userId: user.id,
        slotId: slot1.id,
        tableId: tableA.id,
        partySize: 2,
        status: "PLACED",
      },
      {
        userId: user.id,
        slotId: slot1.id,
        tableId: tableA.id,
        partySize: 1,
        status: "FULFILLED",
      },
      {
        userId: user.id,
        slotId: slot1.id,
        tableId: tableA.id,
        partySize: 4,
        status: "CANCELED",
      },
      // slot1, T2: only CANCELED (5) -> booked = 0
      {
        userId: user.id,
        slotId: slot1.id,
        tableId: tableB.id,
        partySize: 5,
        status: "CANCELED",
      },
      // slot1, T3: no reservations -> booked = 0
      // slot2, T1: PLACED (4) -> must not leak into slot1's T1
      {
        userId: user.id,
        slotId: slot2.id,
        tableId: tableA.id,
        partySize: 4,
        status: "PLACED",
      },
    ]);

    const result = await listSlots("2026-07-20", "2026-07-20");

    expect(result).toEqual([
      {
        id: slot1.id,
        date: "2026-07-20",
        from: "12:00",
        to: "13:30",
        totalSeats: 18,
        tables: [
          { id: tableA.id, code: "T1", seats: 4, booked: 3 },
          { id: tableB.id, code: "T2", seats: 6, booked: 0 },
          { id: tableC.id, code: "T3", seats: 8, booked: 0 },
        ],
      },
      {
        id: slot2.id,
        date: "2026-07-20",
        from: "19:00",
        to: "20:30",
        totalSeats: 4,
        tables: [{ id: tableA.id, code: "T1", seats: 4, booked: 4 }],
      },
    ]);
  });

  it("GET /api/v1/slots returns 200 with slots and booked/seats totals", async () => {
    const db = testDb.instance!.db;
    const user = await seedUser();
    const [table] = await db
      .insert(tablesTable)
      .values({ code: "A1", seats: 6 })
      .returning();
    const [slot] = await db
      .insert(timeSlotTable)
      .values({ date: "2026-08-01", from: "12:00", to: "14:00" })
      .returning();
    await db
      .insert(tableAvailabilityTable)
      .values({ slotId: slot.id, tableId: table.id });
    await db.insert(reservationsTable).values([
      {
        userId: user.id,
        slotId: slot.id,
        tableId: table.id,
        partySize: 2,
        status: "PLACED",
      },
      {
        userId: user.id,
        slotId: slot.id,
        tableId: table.id,
        partySize: 3,
        status: "FULFILLED",
      },
    ]);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/slots?from=2026-08-01&to=2026-08-01",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        id: slot.id,
        date: "2026-08-01",
        from: "12:00",
        to: "14:00",
        totalSeats: 6,
        tables: [{ id: table.id, code: "A1", seats: 6, booked: 5 }],
      },
    ]);
  });

  it("GET /api/v1/slots returns 400 for invalid query parameters", async () => {
    const inverted = await app.inject({
      method: "GET",
      url: "/api/v1/slots?from=2026-08-10&to=2026-08-01",
    });
    expect(inverted.statusCode).toBe(400);

    const missing = await app.inject({
      method: "GET",
      url: "/api/v1/slots?from=2026-08-01",
    });
    expect(missing.statusCode).toBe(400);
  });
});
