import { getMongoClient, getMongoDbName, isMongoConfigured } from "../lib/db/mongodb";
import { runSchemaMigration, runSeedMigration } from "../lib/db/migrations";

async function main() {
  if (!isMongoConfigured()) {
    console.error("ERROR: MONGODB_URI is empty. Add your MongoDB connection URL to .env first.");
    process.exit(1);
  }

  const withSeed = process.argv.includes("--seed");
  console.log(`Connecting to MongoDB database "${getMongoDbName()}"...`);
  const schemaResult = await runSchemaMigration();
  console.log("Schema migration complete:", JSON.stringify(schemaResult, null, 2));

  if (withSeed) {
    const seedResult = await runSeedMigration();
    console.log("Data seed migration complete:", JSON.stringify(seedResult, null, 2));
  } else {
    console.log("Database is initialized and empty. Add coworkers & work in the UI, or run `npm run db:seed` to load starter studio works.");
  }

  const client = await getMongoClient();
  await client.close();
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});

