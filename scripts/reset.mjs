import { openDb, runSchema, seedDatabase, removeDatabase } from "./lib.mjs";

removeDatabase();
const db = openDb();
runSchema(db);
const counts = seedDatabase(db);
console.log(`[reset] database recreated. plans=${counts.plans} categories=${counts.categories} tools=${counts.tools}`);
db.close();
