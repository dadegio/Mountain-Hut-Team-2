import { sql } from "drizzle-orm";
import { pathToFileURL } from "node:url";

import { db } from "#src/db/database";

export async function migrateLegacyWardenRoleValues() {
  await db.run(
    sql`UPDATE users SET type = 'WARDEN' WHERE type = 'MANAGER'`,
  );
}

const currentFile = process.argv[1];
if (currentFile && import.meta.url === pathToFileURL(currentFile).href) {
  await migrateLegacyWardenRoleValues();
}
