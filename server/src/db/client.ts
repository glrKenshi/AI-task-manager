import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as schema from "./schema.js";

export function createDb(databasePath: string) {
  const resolved = path.resolve(databasePath);
  const url = pathToFileURL(resolved).href;
  const client = createClient({ url });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;
