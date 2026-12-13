import { openDb, runSchema } from "./lib.mjs";

const db = openDb();
runSchema(db);
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((r) => r.name);
console.log(`[migrate] schema applied. tables: ${tables.join(", ")}`);
db.close();
