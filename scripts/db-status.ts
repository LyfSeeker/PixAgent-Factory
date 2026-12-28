import { getMongoClient, isMongoConfigured } from "../lib/db/mongodb";
import { getMigrationStatus } from "../lib/db/migrations";

async function main() {
  const status = await getMigrationStatus();
  console.log(JSON.stringify(status, null, 2));
  if (isMongoConfigured() && status.connected) {
    const client = await getMongoClient();
    await client.close();
  }
}

main().catch((error) => {
  console.error("Status check failed:", error);
  process.exit(1);
});

