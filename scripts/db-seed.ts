import { getMongoClient, getMongoDbName, isMongoConfigured } from "../lib/db/mongodb";
import { runSeedMigration } from "../lib/db/migrations";

async function main() {
  if (!isMongoConfigured()) {
    console.error("ERROR: MONGODB_URI is empty. Add your MongoDB connection URL to .env first.");
    process.exit(1);
  }

  console.log(`Seeding MongoDB database "${getMongoDbName()}"...`);
  const result = await runSeedMigration();
  console.log("Seed migration complete:", JSON.stringify(result, null, 2));

  const client = await getMongoClient();
  await client.close();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});

