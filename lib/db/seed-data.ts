import crypto from "node:crypto";
import type {
  ActivityEventRecord,
  AgentRecord,
  ProjectRecord,
  ScheduledTaskRecord,
  TaskRecord,
  TaskStepRecord,
  UserRecord,
} from "./types";

function hashSeedPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function buildSeedData(): {
  users: UserRecord[];
  projects: ProjectRecord[];
  agents: AgentRecord[];
  tasks: TaskRecord[];
  taskSteps: TaskStepRecord[];
  scheduledTasks: ScheduledTaskRecord[];
  activityEvents: ActivityEventRecord[];
} {
  const baseTime = new Date();
  const iso = (offsetMinutes = 0) => new Date(baseTime.getTime() + offsetMinutes * 60_000).toISOString();
  const userId = "user-studio-starter";

  const users: UserRecord[] = [
    {
      id: userId,
      name: "Studio Lead",
      email: "demo@pixagent.local",
      workspaceName: "Northstar Studio",
      passwordHash: hashSeedPassword("PixAgentStudio2026!"),
      createdAt: iso(-200),
      updatedAt: iso(-200),
    },
  ];

  const projects: ProjectRecord[] = [
    {
      id: "project-student-events",
      userId,
      name: "Student Event Management Platform",
      description: "Core studio build covering event API contracts, dashboard UI, registration QA, and staged deployment review.",
      status: "active",
      targetDate: iso(24 * 60),
      createdAt: iso(-180),
      updatedAt: iso(-10),
    },
  ];

  const agents: AgentRecord[] = [
    {
      id: "maya",
      userId,
      name: "Maya Park",
      role: "Frontend Engineer",
      skills: ["React", "Next.js", "TypeScript"],
      tools: ["UI editor", "Browser", "Component tests"],
      environment: "Local",
      status: "working",
      capacity: 3,
      color: "#f18955",
      spot: "desk-a",
      avatarIndex: 0,
      createdAt: iso(-170),
      updatedAt: iso(-15),
    },
    {
      id: "alex",
      userId,
      name: "Alex Rivera",
      role: "Backend Engineer",
      skills: ["Node.js", "MongoDB", "APIs"],
      tools: ["Database", "API client", "Terminal"],
      environment: "Remote",
      status: "working",
      capacity: 3,
      color: "#5ea8e5",
      spot: "desk-b",
      avatarIndex: 1,
      createdAt: iso(-165),
      updatedAt: iso(-12),
    },
    {
      id: "leo",
      userId,
      name: "Leo Bennett",
      role: "UI / UX Engineer",
      skills: ["Design systems", "Tailwind", "UX"],
      tools: ["Figma", "Visual checks", "Tokens"],
      environment: "Local",
      status: "complete",
      capacity: 3,
      color: "#b987df",
      spot: "desk-c",
      avatarIndex: 2,
      createdAt: iso(-160),
      updatedAt: iso(-30),
    },
    {
      id: "sara",
      userId,
      name: "Sara Okafor",
      role: "QA Engineer",
      skills: ["Playwright", "Testing", "Debugging"],
      tools: ["Playwright", "Test runner", "Trace viewer"],
      environment: "Remote",
      status: "blocked",
      capacity: 3,
      color: "#efb557",
      spot: "desk-d",
      avatarIndex: 3,
      createdAt: iso(-155),
      updatedAt: iso(-8),
    },
    {
      id: "max",
      userId,
      name: "Max Chen",
      role: "Code Reviewer",
      skills: ["Architecture", "Security", "Review"],
      tools: ["Diff viewer", "Policy gates", "CI evidence"],
      environment: "Local",
      status: "approval",
      capacity: 3,
      color: "#62c9a1",
      spot: "desk-e",
      avatarIndex: 4,
      createdAt: iso(-150),
      updatedAt: iso(-5),
    },
  ];

  const tasks: TaskRecord[] = [
    {
      id: "task-dashboard",
      userId,
      projectId: "project-student-events",
      agentId: "maya",
      title: "Build event dashboard",
      description: "Implement the responsive event dashboard against the approved API contract and include an empty state.",
      status: "running",
      progress: 68,
      blocker: "Waiting for API schema v1",
      evidence: "Responsive page + visual test",
      nextDecision: "Confirm empty-state copy",
      environment: "Local",
      output: null,
      runCount: 0,
      createdAt: iso(-120),
      updatedAt: iso(-15),
    },
    {
      id: "task-api",
      userId,
      projectId: "project-student-events",
      agentId: "alex",
      title: "Create events API",
      description: "Draft the event endpoints, validation rules, and error taxonomy for the student events service.",
      status: "running",
      progress: 81,
      blocker: null,
      evidence: "OpenAPI schema + contract tests",
      nextDecision: "Publish v1 contract",
      environment: "Remote",
      output: null,
      runCount: 0,
      createdAt: iso(-130),
      updatedAt: iso(-12),
    },
    {
      id: "task-design-system",
      userId,
      projectId: "project-student-events",
      agentId: "leo",
      title: "Design component system",
      description: "Audit interface patterns, refine component tokens, and publish design notes for the studio.",
      status: "done",
      progress: 100,
      blocker: null,
      evidence: "Token inventory + visual review",
      nextDecision: "Archive v1 design handoff",
      environment: "Local",
      output: null,
      runCount: 1,
      createdAt: iso(-140),
      updatedAt: iso(-30),
    },
    {
      id: "task-qa",
      userId,
      projectId: "project-student-events",
      agentId: "sara",
      title: "Verify registration flow",
      description: "Reproduce the registration conflict and document the expected API error response.",
      status: "blocked",
      progress: 32,
      blocker: "API returns 409 without error code",
      evidence: "Playwright trace + failing spec",
      nextDecision: "Alex to classify conflict response",
      environment: "Remote",
      output: null,
      runCount: 0,
      createdAt: iso(-110),
      updatedAt: iso(-8),
    },
    {
      id: "task-review",
      userId,
      projectId: "project-student-events",
      agentId: "max",
      title: "Approve deployment plan",
      description: "Review the staged deployment plan for security and rollback readiness.",
      status: "needs_review",
      progress: 92,
      blocker: "Human approval required",
      evidence: "Security checklist + CI green",
      nextDecision: "Approve staged deployment",
      environment: "Local",
      output: null,
      runCount: 0,
      createdAt: iso(-95),
      updatedAt: iso(-5),
    },
  ];

  const taskSteps: TaskStepRecord[] = [
    { id: "step-maya-1", userId, taskId: "task-dashboard", agentId: "maya", title: "Map dashboard states", status: "complete", order: 1, createdAt: iso(-120), updatedAt: iso(-60) },
    { id: "step-maya-2", userId, taskId: "task-dashboard", agentId: "maya", title: "Build responsive event cards", status: "active", order: 2, createdAt: iso(-120), updatedAt: iso(-15) },
    { id: "step-maya-3", userId, taskId: "task-dashboard", agentId: "maya", title: "Capture visual evidence", status: "pending", order: 3, createdAt: iso(-120), updatedAt: iso(-120) },

    { id: "step-alex-1", userId, taskId: "task-api", agentId: "alex", title: "Define request schema", status: "complete", order: 1, createdAt: iso(-130), updatedAt: iso(-70) },
    { id: "step-alex-2", userId, taskId: "task-api", agentId: "alex", title: "Implement event endpoints", status: "active", order: 2, createdAt: iso(-130), updatedAt: iso(-12) },
    { id: "step-alex-3", userId, taskId: "task-api", agentId: "alex", title: "Publish contract evidence", status: "pending", order: 3, createdAt: iso(-130), updatedAt: iso(-130) },

    { id: "step-leo-1", userId, taskId: "task-design-system", agentId: "leo", title: "Audit interface patterns", status: "complete", order: 1, createdAt: iso(-140), updatedAt: iso(-90) },
    { id: "step-leo-2", userId, taskId: "task-design-system", agentId: "leo", title: "Refine component tokens", status: "complete", order: 2, createdAt: iso(-140), updatedAt: iso(-50) },
    { id: "step-leo-3", userId, taskId: "task-design-system", agentId: "leo", title: "Hand off design notes", status: "complete", order: 3, createdAt: iso(-140), updatedAt: iso(-30) },

    { id: "step-sara-1", userId, taskId: "task-qa", agentId: "sara", title: "Reproduce registration issue", status: "complete", order: 1, createdAt: iso(-110), updatedAt: iso(-40) },
    { id: "step-sara-2", userId, taskId: "task-qa", agentId: "sara", title: "Run trace against API", status: "active", order: 2, createdAt: iso(-110), updatedAt: iso(-8) },
    { id: "step-sara-3", userId, taskId: "task-qa", agentId: "sara", title: "Verify the final fix", status: "pending", order: 3, createdAt: iso(-110), updatedAt: iso(-110) },

    { id: "step-max-1", userId, taskId: "task-review", agentId: "max", title: "Review deployment plan", status: "complete", order: 1, createdAt: iso(-95), updatedAt: iso(-45) },
    { id: "step-max-2", userId, taskId: "task-review", agentId: "max", title: "Check CI evidence", status: "complete", order: 2, createdAt: iso(-95), updatedAt: iso(-20) },
    { id: "step-max-3", userId, taskId: "task-review", agentId: "max", title: "Approve release gate", status: "active", order: 3, createdAt: iso(-95), updatedAt: iso(-5) },
  ];

  const scheduledTasks: ScheduledTaskRecord[] = [
    {
      id: "schedule-contract-check",
      userId,
      projectId: "project-student-events",
      agentId: "alex",
      taskId: "task-api",
      title: "Publish event API v1 schema",
      dueAt: iso(45),
      completed: false,
      completedAt: null,
      createdAt: iso(-20),
      updatedAt: iso(-20),
    },
  ];

  const activityEvents: ActivityEventRecord[] = [
    {
      id: "evt-seed-1",
      userId,
      projectId: "project-student-events",
      agentId: "alex",
      agentName: "Alex Rivera",
      taskId: "task-api",
      type: "task_updated",
      message: "started building the event API endpoints",
      tone: "green",
      createdAt: iso(-25),
    },
    {
      id: "evt-seed-2",
      userId,
      projectId: "project-student-events",
      agentId: "maya",
      agentName: "Maya Park",
      taskId: "task-dashboard",
      type: "task_updated",
      message: "is building responsive event dashboard cards",
      tone: "green",
      createdAt: iso(-18),
    },
    {
      id: "evt-seed-3",
      userId,
      projectId: "project-student-events",
      agentId: "sara",
      agentName: "Sara Okafor",
      taskId: "task-qa",
      type: "task_updated",
      message: "is blocked by 409 registration conflict response",
      tone: "red",
      createdAt: iso(-10),
    },
    {
      id: "evt-seed-4",
      userId,
      projectId: "project-student-events",
      agentId: "max",
      agentName: "Max Chen",
      taskId: "task-review",
      type: "task_updated",
      message: "requested human approval for staged deployment",
      tone: "blue",
      createdAt: iso(-5),
    },
  ];

  return {
    users,
    projects,
    agents,
    tasks,
    taskSteps,
    scheduledTasks,
    activityEvents,
  };
}
