export type Environment = "Local" | "Remote";

export type AgentStatus = "working" | "waiting" | "approval" | "blocked" | "idle" | "complete";

export type TaskStatus = "queued" | "running" | "blocked" | "needs_review" | "done";

export type StepStatus = "pending" | "active" | "complete";

export type ProjectStatus = "active" | "completed" | "archived";

export type ActivityTone = "green" | "amber" | "blue" | "red";

export type ActivityType =
  | "agent_created"
  | "agent_updated"
  | "project_created"
  | "task_created"
  | "task_updated"
  | "task_scheduled"
  | "task_completed"
  | "step_updated"
  | "agent_run"
  | "system";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  workspaceName: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  workspaceName: string;
  createdAt: string;
};

export type SessionRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
};

export type ProjectRecord = {
  id: string;
  userId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AgentRecord = {
  id: string;
  userId: string;
  name: string;
  role: string;
  skills: string[];
  tools: string[];
  environment: Environment;
  status: AgentStatus;
  capacity: number;
  color: string;
  spot: string;
  avatarIndex: number;
  createdAt: string;
  updatedAt: string;
};

export type TaskRecord = {
  id: string;
  userId: string;
  projectId: string | null;
  agentId: string;
  title: string;
  description: string;
  status: TaskStatus;
  progress: number;
  blocker: string | null;
  evidence: string;
  nextDecision: string;
  environment: Environment;
  output: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
};

export type TaskStepRecord = {
  id: string;
  userId: string;
  taskId: string;
  agentId: string;
  title: string;
  status: StepStatus;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type ScheduledTaskRecord = {
  id: string;
  userId: string;
  projectId: string | null;
  agentId: string;
  taskId: string | null;
  title: string;
  dueAt: string;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ActivityEventRecord = {
  id: string;
  userId: string;
  projectId: string | null;
  agentId: string | null;
  agentName: string;
  taskId: string | null;
  type: ActivityType;
  message: string;
  tone: ActivityTone;
  createdAt: string;
};

export type AgentRunRecord = {
  id: string;
  userId: string;
  taskId: string | null;
  agentId: string;
  agentName: string;
  model: string;
  status: "succeeded" | "failed";
  output: string;
  createdAt: string;
};

export type MigrationRecord = {
  id: string;
  name: string;
  description: string;
  appliedAt: string;
};

export type FactorySnapshot = {
  user: PublicUser;
  projects: ProjectRecord[];
  agents: AgentRecord[];
  tasks: TaskRecord[];
  taskSteps: TaskStepRecord[];
  scheduledTasks: ScheduledTaskRecord[];
  activityEvents: ActivityEventRecord[];
  agentRuns: AgentRunRecord[];
};
