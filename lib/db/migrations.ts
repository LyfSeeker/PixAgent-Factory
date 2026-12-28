import { getDb, checkDbHealth } from "./mongodb";
import { COLLECTION_SPECS, COLLECTIONS } from "./schema";
import { buildSeedData } from "./seed-data";
import type { MigrationRecord } from "./types";

async function recordMigration(id: string, name: string, description: string) {
  const db = await getDb();
  const doc: MigrationRecord = {
    id,
    name,
    description,
    appliedAt: new Date().toISOString(),
  };
  await db.collection<MigrationRecord>(COLLECTIONS.migrations).updateOne(
    { id },
    { $setOnInsert: doc },
    { upsert: true },
  );
}

export async function runSchemaMigration(): Promise<{
  createdCollections: string[];
  updatedCollections: string[];
  indexesEnsured: number;
}> {
  const db = await getDb();
  const existing = new Set((await db.listCollections().toArray()).map((col) => col.name));

  const createdCollections: string[] = [];
  const updatedCollections: string[] = [];
  let indexesEnsured = 0;

  for (const spec of COLLECTION_SPECS) {
    if (!existing.has(spec.name)) {
      await db.createCollection(spec.name, {
        validator: spec.validator,
        validationLevel: "moderate",
        validationAction: "error",
      });
      createdCollections.push(spec.name);
    } else {
      await db.command({
        collMod: spec.name,
        validator: spec.validator,
        validationLevel: "moderate",
        validationAction: "error",
      });
      updatedCollections.push(spec.name);
    }

    const collection = db.collection(spec.name);
    for (const index of spec.indexes) {
      await collection.createIndex(index.key, index.options);
      indexesEnsured += 1;
    }
  }

  await recordMigration(
    "001_initial_schema",
    "Initial PixAgent Factory collections, validators, and indexes",
    "Creates users, sessions, projects, agents, tasks, task_steps, scheduled_tasks, activity_events, agent_runs, and _migrations.",
  );

  await recordMigration(
    "003_user_ownership_relations",
    "Multi-tenant user ownership indexes across workspace collections",
    "Adds users/sessions collections and userId-scoped indexes on projects, agents, tasks, task_steps, scheduled_tasks, activity_events, and agent_runs.",
  );

  return { createdCollections, updatedCollections, indexesEnsured };
}

export async function runSeedMigration(): Promise<{
  inserted: Record<string, number>;
}> {
  await runSchemaMigration();
  const db = await getDb();
  const seed = buildSeedData();

  const upsertMany = async <T extends { id: string }>(collectionName: string, docs: T[]) => {
    let inserted = 0;
    const collection = db.collection<T>(collectionName);
    for (const doc of docs) {
      const result = await collection.updateOne(
        { id: doc.id } as never,
        { $setOnInsert: doc } as never,
        { upsert: true },
      );
      if (result.upsertedCount > 0) inserted += 1;
    }
    return inserted;
  };

  const inserted = {
    users: await upsertMany(COLLECTIONS.users, seed.users),
    projects: await upsertMany(COLLECTIONS.projects, seed.projects),
    agents: await upsertMany(COLLECTIONS.agents, seed.agents),
    tasks: await upsertMany(COLLECTIONS.tasks, seed.tasks),
    task_steps: await upsertMany(COLLECTIONS.taskSteps, seed.taskSteps),
    scheduled_tasks: await upsertMany(COLLECTIONS.scheduledTasks, seed.scheduledTasks),
    activity_events: await upsertMany(COLLECTIONS.activityEvents, seed.activityEvents),
  };

  await recordMigration(
    "002_seed_studio_works",
    "Starter studio user, projects, agents, tasks, steps, schedules, and activity",
    "Populates initial studio works owned by the starter user across normalized collections.",
  );

  return { inserted };
}

export async function getMigrationStatus() {
  const health = await checkDbHealth();
  if (!health.connected) {
    return { ...health, migrations: [] as MigrationRecord[] };
  }
  const db = await getDb();
  const migrations = await db
    .collection<MigrationRecord>(COLLECTIONS.migrations)
    .find({}, { projection: { _id: 0 } })
    .sort({ appliedAt: 1 })
    .toArray();
  return { ...health, migrations };
}
