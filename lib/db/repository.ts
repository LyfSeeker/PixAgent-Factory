import { getDb, getMongoDbName, isMongoConfigured } from "./mongodb";
import { COLLECTIONS } from "./schema";
import type {
  ActivityEventRecord,
  ActivityTone,
  ActivityType,
  AgentRecord,
  AgentRunRecord,
  AgentStatus,
  Environment,
  FactorySnapshot,
  MigrationRecord,
  ProjectRecord,
  ScheduledTaskRecord,
  StepStatus,
  TaskRecord,
  TaskStatus,
  TaskStepRecord,
} from "./types";

const DESK_SPOTS = ["desk-a", "desk-b", "desk-c", "desk-d", "desk-e"] as const;
const AGENT_COLORS = ["#f18955", "#5ea8e5", "#b987df", "#efb557", "#62c9a1", "#e9809c"] as const;

const ROLE_DEFAULTS: Record<string, { skills: string[]; tools: string[] }> = {
  "Frontend Engineer": { skills: ["React", "Next.js", "TypeScript"], tools: ["UI editor", "Browser", "Component tests"] },
  "Backend Engineer": { skills: ["Node.js", "MongoDB", "APIs"], tools: ["Database", "API client", "Terminal"] },
  "UI / UX Engineer": { skills: ["Design systems", "Tailwind", "UX"], tools: ["Figma", "Visual checks", "Tokens"] },
  "QA Engineer": { skills: ["Playwright", "Testing", "Debugging"], tools: ["Playwright", "Test runner", "Trace viewer"] },
  "Code Reviewer": { skills: ["Architecture", "Security", "Review"], tools: ["Diff viewer", "Policy gates", "CI evidence"] },
  "Full-stack Engineer": { skills: ["TypeScript", "Next.js", "MongoDB"], tools: ["Scoped editor", "Terminal", "Test runner"] },
  "Product Designer": { skills: ["Design systems", "Prototyping", "UX"], tools: ["Figma", "Design tokens", "Visual checks"] },
  "DevOps Engineer": { skills: ["CI/CD", "Containers", "Observability"], tools: ["Terminal", "Deploy gates", "Logs"] },
  "Data Engineer": { skills: ["MongoDB", "Pipelines", "Modeling"], tools: ["Database", "Schema validator", "Analytics"] },
};

const nowIso = () => new Date().toISOString();

function deriveAgentStatus(tasks: TaskRecord[], pendingSchedules: ScheduledTaskRecord[]): AgentStatus {
  if (tasks.some((t) => t.status === "blocked")) return "blocked";
  if (tasks.some((t) => t.status === "needs_review")) return "approval";
  if (tasks.some((t) => t.status === "running")) return "working";
  if (pendingSchedules.length > 0 || tasks.some((t) => t.status === "queued")) return "waiting";
  if (tasks.length > 0 && tasks.every((t) => t.status === "done")) return "complete";
  return "idle";
}

async function logActivity(input: {
  projectId?: string | null;
  agentId?: string | null;
  agentName: string;
  taskId?: string | null;
  type: ActivityType;
  message: string;
  tone: ActivityTone;
}) {
  const db = await getDb();
  const event: ActivityEventRecord = {
    id: `evt-${crypto.randomUUID()}`,
    projectId: input.projectId ?? null,
    agentId: input.agentId ?? null,
    agentName: input.agentName,
    taskId: input.taskId ?? null,
    type: input.type,
    message: input.message,
    tone: input.tone,
    createdAt: nowIso(),
  };
  await db.collection<ActivityEventRecord>(COLLECTIONS.activityEvents).insertOne(event);
  return event;
}

export async function syncAgentStatus(agentId: string): Promise<AgentRecord | null> {
  const db = await getDb();
  const [agent, agentTasks, pendingSchedules] = await Promise.all([
    db.collection<AgentRecord>(COLLECTIONS.agents).findOne({ id: agentId }, { projection: { _id: 0 } }),
    db.collection<TaskRecord>(COLLECTIONS.tasks).find({ agentId }, { projection: { _id: 0 } }).toArray(),
    db
      .collection<ScheduledTaskRecord>(COLLECTIONS.scheduledTasks)
      .find({ agentId, completed: false }, { projection: { _id: 0 } })
      .toArray(),
  ]);

  if (!agent) return null;
  const nextStatus = deriveAgentStatus(agentTasks, pendingSchedules);
  const updatedAt = nowIso();
  if (agent.status !== nextStatus) {
    await db
      .collection<AgentRecord>(COLLECTIONS.agents)
      .updateOne({ id: agentId }, { $set: { status: nextStatus, updatedAt } });
    return { ...agent, status: nextStatus, updatedAt };
  }
  return agent;
}

export async function getFactorySnapshot(): Promise<FactorySnapshot> {
  const dbName = getMongoDbName();
  if (!isMongoConfigured()) {
    return {
      configured: false,
      connected: false,
      dbName,
      error: "MONGODB_URI is empty. Add your MongoDB connection URL to .env and run npm run db:migrate.",
      projects: [],
      agents: [],
      tasks: [],
      taskSteps: [],
      scheduledTasks: [],
      activityEvents: [],
      agentRuns: [],
      migrations: [],
    };
  }

  try {
    const db = await getDb();
    await db.command({ ping: 1 });

    const [projects, agents, tasks, taskSteps, scheduledTasks, activityEvents, agentRuns, migrations] =
      await Promise.all([
        db.collection<ProjectRecord>(COLLECTIONS.projects).find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray(),
        db.collection<AgentRecord>(COLLECTIONS.agents).find({}, { projection: { _id: 0 } }).sort({ createdAt: 1 }).toArray(),
        db.collection<TaskRecord>(COLLECTIONS.tasks).find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray(),
        db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).find({}, { projection: { _id: 0 } }).sort({ order: 1, createdAt: 1 }).toArray(),
        db.collection<ScheduledTaskRecord>(COLLECTIONS.scheduledTasks).find({}, { projection: { _id: 0 } }).sort({ dueAt: 1 }).toArray(),
        db.collection<ActivityEventRecord>(COLLECTIONS.activityEvents).find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(80).toArray(),
        db.collection<AgentRunRecord>(COLLECTIONS.agentRuns).find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(40).toArray(),
        db.collection<MigrationRecord>(COLLECTIONS.migrations).find({}, { projection: { _id: 0 } }).sort({ appliedAt: 1 }).toArray(),
      ]);

    return {
      configured: true,
      connected: true,
      dbName,
      projects,
      agents,
      tasks,
      taskSteps,
      scheduledTasks,
      activityEvents,
      agentRuns,
      migrations,
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      dbName,
      error: error instanceof Error ? error.message : "Could not connect to MongoDB.",
      projects: [],
      agents: [],
      tasks: [],
      taskSteps: [],
      scheduledTasks: [],
      activityEvents: [],
      agentRuns: [],
      migrations: [],
    };
  }
}

export async function getAgentById(id: string): Promise<AgentRecord | null> {
  if (!id || !isMongoConfigured()) return null;
  const db = await getDb();
  return db.collection<AgentRecord>(COLLECTIONS.agents).findOne({ id }, { projection: { _id: 0 } });
}

export async function getTaskById(id: string): Promise<TaskRecord | null> {
  if (!id || !isMongoConfigured()) return null;
  const db = await getDb();
  return db.collection<TaskRecord>(COLLECTIONS.tasks).findOne({ id }, { projection: { _id: 0 } });
}

export async function createProject(input: {
  name: string;
  description: string;
  targetDate?: string | null;
}): Promise<ProjectRecord> {
  const db = await getDb();
  const timestamp = nowIso();
  const project: ProjectRecord = {
    id: `project-${crypto.randomUUID()}`,
    name: input.name,
    description: input.description,
    status: "active",
    targetDate: input.targetDate ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.collection<ProjectRecord>(COLLECTIONS.projects).insertOne(project);
  await logActivity({
    projectId: project.id,
    agentName: "Studio",
    type: "project_created",
    message: `created project "${project.name}"`,
    tone: "blue",
  });
  return project;
}

export async function createAgent(input: {
  name: string;
  role: string;
  environment?: Environment;
  skills?: string[];
  tools?: string[];
  capacity?: number;
}): Promise<AgentRecord> {
  const db = await getDb();
  const count = await db.collection<AgentRecord>(COLLECTIONS.agents).countDocuments();
  const defaults = ROLE_DEFAULTS[input.role] ?? {
    skills: ["TypeScript", "Problem solving", "Collaboration"],
    tools: ["Scoped editor", "Terminal", "Test runner"],
  };
  const timestamp = nowIso();
  const agent: AgentRecord = {
    id: `agent-${crypto.randomUUID()}`,
    name: input.name,
    role: input.role,
    skills: input.skills?.length ? input.skills : defaults.skills,
    tools: input.tools?.length ? input.tools : defaults.tools,
    environment: input.environment === "Remote" ? "Remote" : "Local",
    status: "idle",
    capacity: Math.max(1, Math.min(10, input.capacity ?? 3)),
    color: AGENT_COLORS[count % AGENT_COLORS.length],
    spot: DESK_SPOTS[count % DESK_SPOTS.length],
    avatarIndex: count % 5,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await db.collection<AgentRecord>(COLLECTIONS.agents).insertOne(agent);
  await logActivity({
    agentId: agent.id,
    agentName: agent.name,
    type: "agent_created",
    message: `joined the studio (${agent.environment === "Remote" ? "Remote" : "In office"} · ${agent.role})`,
    tone: "green",
  });
  return agent;
}

export async function updateAgent(
  id: string,
  patch: Partial<Pick<AgentRecord, "name" | "role" | "environment" | "status" | "capacity" | "skills" | "tools">>,
): Promise<AgentRecord | null> {
  const db = await getDb();
  const existing = await getAgentById(id);
  if (!existing) return null;

  const updates: Partial<AgentRecord> = { updatedAt: nowIso() };
  if (typeof patch.name === "string" && patch.name.trim()) updates.name = patch.name.trim().slice(0, 80);
  if (typeof patch.role === "string" && patch.role.trim()) updates.role = patch.role.trim().slice(0, 120);
  if (patch.environment === "Local" || patch.environment === "Remote") updates.environment = patch.environment;
  if (patch.status) updates.status = patch.status;
  if (typeof patch.capacity === "number" && Number.isFinite(patch.capacity)) {
    updates.capacity = Math.max(1, Math.min(10, Math.round(patch.capacity)));
  }
  if (Array.isArray(patch.skills)) updates.skills = patch.skills;
  if (Array.isArray(patch.tools)) updates.tools = patch.tools;

  await db.collection<AgentRecord>(COLLECTIONS.agents).updateOne({ id }, { $set: updates });
  const updated = { ...existing, ...updates };

  if (updates.name && updates.name !== existing.name) {
    await logActivity({
      agentId: id,
      agentName: updated.name,
      type: "agent_updated",
      message: `updated coworker name from ${existing.name}`,
      tone: "blue",
    });
  }
  return updated;
}

export async function createTask(input: {
  title: string;
  description: string;
  agentId: string;
  projectId?: string | null;
  evidence: string;
  nextDecision: string;
  environment?: Environment;
  status?: TaskStatus;
  progress?: number;
  blocker?: string | null;
  steps?: string[];
}): Promise<TaskRecord> {
  const db = await getDb();
  const agent = await getAgentById(input.agentId);
  if (!agent) {
    throw new Error("Assigned coworker does not exist.");
  }

  let projectId: string | null = input.projectId ?? null;
  if (projectId) {
    const project = await db.collection<ProjectRecord>(COLLECTIONS.projects).findOne({ id: projectId });
    if (!project) projectId = null;
  }

  const timestamp = nowIso();
  const status: TaskStatus = input.status ?? "running";
  const progress = status === "done" ? 100 : Math.max(0, Math.min(100, input.progress ?? (status === "running" ? 15 : 0)));

  const task: TaskRecord = {
    id: `task-${crypto.randomUUID()}`,
    projectId,
    agentId: agent.id,
    title: input.title,
    description: input.description,
    status,
    progress,
    blocker: input.blocker ?? null,
    evidence: input.evidence,
    nextDecision: input.nextDecision,
    environment: input.environment ?? agent.environment,
    output: null,
    runCount: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await db.collection<TaskRecord>(COLLECTIONS.tasks).insertOne(task);

  const cleanSteps = (input.steps ?? []).map((step) => step.trim()).filter(Boolean).slice(0, 12);
  if (cleanSteps.length > 0) {
    const stepDocs: TaskStepRecord[] = cleanSteps.map((title, idx) => ({
      id: `step-${crypto.randomUUID()}`,
      taskId: task.id,
      agentId: agent.id,
      title: title.slice(0, 160),
      status: idx === 0 && status === "running" ? "active" : status === "done" ? "complete" : "pending",
      order: idx + 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    }));
    await db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).insertMany(stepDocs);
  }

  await syncAgentStatus(agent.id);
  await logActivity({
    projectId,
    agentId: agent.id,
    agentName: agent.name,
    taskId: task.id,
    type: "task_created",
    message: `took on "${task.title}"`,
    tone: status === "blocked" ? "red" : status === "needs_review" ? "blue" : "green",
  });

  return task;
}

export async function updateTask(
  id: string,
  change: Partial<
    Pick<
      TaskRecord,
      "title" | "description" | "agentId" | "projectId" | "status" | "progress" | "blocker" | "evidence" | "nextDecision" | "output" | "environment"
    >
  >,
): Promise<TaskRecord | null> {
  const db = await getDb();
  const existing = await getTaskById(id);
  if (!existing) return null;

  const updates: Partial<TaskRecord> = { updatedAt: nowIso() };
  if (typeof change.title === "string" && change.title.trim()) updates.title = change.title.trim().slice(0, 160);
  if (typeof change.description === "string") updates.description = change.description.trim().slice(0, 4_000);
  if (typeof change.agentId === "string" && change.agentId) updates.agentId = change.agentId;
  if (change.projectId !== undefined) updates.projectId = change.projectId;
  if (change.environment === "Local" || change.environment === "Remote") updates.environment = change.environment;
  if (change.status) {
    updates.status = change.status;
    if (change.status === "done") {
      updates.progress = change.progress ?? 100;
      if (change.blocker === undefined) updates.blocker = null;
    } else if (change.status === "running" && existing.progress === 0 && change.progress === undefined) {
      updates.progress = 20;
    }
  }
  if (typeof change.progress === "number" && Number.isFinite(change.progress)) {
    updates.progress = Math.max(0, Math.min(100, Math.round(change.progress)));
  }
  if (change.blocker !== undefined) updates.blocker = change.blocker;
  if (typeof change.evidence === "string" && change.evidence.trim()) updates.evidence = change.evidence.trim().slice(0, 500);
  if (typeof change.nextDecision === "string" && change.nextDecision.trim()) updates.nextDecision = change.nextDecision.trim().slice(0, 500);
  if (change.output !== undefined) updates.output = change.output;

  await db.collection<TaskRecord>(COLLECTIONS.tasks).updateOne({ id }, { $set: updates });
  const updated = { ...existing, ...updates };

  await syncAgentStatus(updated.agentId);
  if (existing.agentId !== updated.agentId) {
    await syncAgentStatus(existing.agentId);
  }

  const owner = await getAgentById(updated.agentId);
  const statusChanged = updates.status && updates.status !== existing.status;
  if (statusChanged || updates.title) {
    const tone: ActivityTone =
      updated.status === "blocked" ? "red" : updated.status === "needs_review" ? "blue" : updated.status === "queued" ? "amber" : "green";
    const verb =
      updated.status === "done"
        ? `completed "${updated.title}"`
        : updated.status === "blocked"
          ? `flagged "${updated.title}" as blocked`
          : updated.status === "needs_review"
            ? `submitted "${updated.title}" for review`
            : `updated "${updated.title}"`;
    await logActivity({
      projectId: updated.projectId,
      agentId: updated.agentId,
      agentName: owner?.name ?? "Coworker",
      taskId: updated.id,
      type: updated.status === "done" ? "task_completed" : "task_updated",
      message: verb,
      tone,
    });
  }

  return updated;
}

export async function startTaskRun(id: string): Promise<TaskRecord | null> {
  const db = await getDb();
  const existing = await getTaskById(id);
  if (!existing) return null;
  const updatedAt = nowIso();
  await db
    .collection<TaskRecord>(COLLECTIONS.tasks)
    .updateOne({ id }, { $set: { status: "running", blocker: null, updatedAt }, $inc: { runCount: 1 } });
  await syncAgentStatus(existing.agentId);
  return { ...existing, status: "running", blocker: null, runCount: existing.runCount + 1, updatedAt };
}

export async function createTaskStep(input: { taskId: string; title: string }): Promise<TaskStepRecord | null> {
  const db = await getDb();
  const task = await getTaskById(input.taskId);
  if (!task) return null;
  const count = await db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).countDocuments({ taskId: task.id });
  const timestamp = nowIso();
  const step: TaskStepRecord = {
    id: `step-${crypto.randomUUID()}`,
    taskId: task.id,
    agentId: task.agentId,
    title: input.title.trim().slice(0, 160),
    status: "pending",
    order: count + 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).insertOne(step);
  return step;
}

export async function toggleTaskStep(stepId: string, nextStatus?: StepStatus): Promise<{ step: TaskStepRecord; task: TaskRecord | null } | null> {
  const db = await getDb();
  const existing = await db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).findOne({ id: stepId }, { projection: { _id: 0 } });
  if (!existing) return null;

  const cycle: Record<StepStatus, StepStatus> = {
    pending: "active",
    active: "complete",
    complete: "pending",
  };
  const status = nextStatus ?? cycle[existing.status];
  const updatedAt = nowIso();
  await db.collection<TaskStepRecord>(COLLECTIONS.taskSteps).updateOne({ id: stepId }, { $set: { status, updatedAt } });
  const step = { ...existing, status, updatedAt };

  const allSteps = await db
    .collection<TaskStepRecord>(COLLECTIONS.taskSteps)
    .find({ taskId: existing.taskId }, { projection: { _id: 0 } })
    .toArray();
  let updatedTask: TaskRecord | null = null;
  if (allSteps.length > 0) {
    const completedCount = allSteps.filter((s) => s.status === "complete").length;
    const progress = Math.round((completedCount / allSteps.length) * 100);
    const taskStatus: TaskStatus | undefined = completedCount === allSteps.length ? "done" : undefined;
    updatedTask = await updateTask(existing.taskId, { progress, ...(taskStatus ? { status: taskStatus } : {}) });
  }

  return { step, task: updatedTask };
}

export async function createScheduledTask(input: {
  title: string;
  agentId: string;
  dueAt: string;
  taskId?: string | null;
  projectId?: string | null;
}): Promise<ScheduledTaskRecord> {
  const db = await getDb();
  const agent = await getAgentById(input.agentId);
  if (!agent) throw new Error("Selected coworker not found.");

  const timestamp = nowIso();
  const schedule: ScheduledTaskRecord = {
    id: `schedule-${crypto.randomUUID()}`,
    projectId: input.projectId ?? null,
    agentId: agent.id,
    taskId: input.taskId ?? null,
    title: input.title,
    dueAt: input.dueAt,
    completed: false,
    completedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await db.collection<ScheduledTaskRecord>(COLLECTIONS.scheduledTasks).insertOne(schedule);
  await syncAgentStatus(agent.id);
  await logActivity({
    projectId: schedule.projectId,
    agentId: agent.id,
    agentName: agent.name,
    taskId: schedule.taskId,
    type: "task_scheduled",
    message: `scheduled "${schedule.title}" for ${new Date(schedule.dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    tone: "amber",
  });

  return schedule;
}

export async function completeScheduledTask(id: string): Promise<ScheduledTaskRecord | null> {
  const db = await getDb();
  const existing = await db
    .collection<ScheduledTaskRecord>(COLLECTIONS.scheduledTasks)
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) return null;
  if (existing.completed) return existing;

  const timestamp = nowIso();
  await db
    .collection<ScheduledTaskRecord>(COLLECTIONS.scheduledTasks)
    .updateOne({ id }, { $set: { completed: true, completedAt: timestamp, updatedAt: timestamp } });

  if (existing.taskId) {
    await updateTask(existing.taskId, { status: "done", progress: 100 });
  } else {
    await syncAgentStatus(existing.agentId);
  }

  const owner = await getAgentById(existing.agentId);
  await logActivity({
    projectId: existing.projectId,
    agentId: existing.agentId,
    agentName: owner?.name ?? "Coworker",
    taskId: existing.taskId,
    type: "task_completed",
    message: `completed scheduled work "${existing.title}"`,
    tone: "green",
  });

  return { ...existing, completed: true, completedAt: timestamp, updatedAt: timestamp };
}

export async function recordAgentRun(input: {
  taskId: string | null;
  agentId: string;
  agentName: string;
  model: string;
  status: "succeeded" | "failed";
  output: string;
}): Promise<AgentRunRecord> {
  const db = await getDb();
  const run: AgentRunRecord = {
    id: `run-${crypto.randomUUID()}`,
    taskId: input.taskId,
    agentId: input.agentId,
    agentName: input.agentName,
    model: input.model,
    status: input.status,
    output: input.output,
    createdAt: nowIso(),
  };

  await db.collection<AgentRunRecord>(COLLECTIONS.agentRuns).insertOne(run);
  if (input.taskId && input.status === "succeeded") {
    await updateTask(input.taskId, { status: "needs_review", output: input.output });
  }

  await logActivity({
    agentId: input.agentId || null,
    agentName: input.agentName,
    taskId: input.taskId,
    type: "agent_run",
    message: input.status === "succeeded" ? "submitted a scoped agent run for review" : "agent run failed",
    tone: input.status === "succeeded" ? "blue" : "red",
  });

  return run;
}

