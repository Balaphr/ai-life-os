import { openDb, runSchema, seedDatabase } from "./lib.mjs";

const db = openDb();
runSchema(db);
const counts = seedDatabase(db);
console.log(`[seed] plans=${counts.plans} categories=${counts.categories} tools=${counts.tools}`);
db.close();
