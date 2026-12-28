import type { Document, IndexOptions, IndexSpecification } from "mongodb";

export const COLLECTIONS = {
  migrations: "_migrations",
  projects: "projects",
  agents: "agents",
  tasks: "tasks",
  taskSteps: "task_steps",
  scheduledTasks: "scheduled_tasks",
  activityEvents: "activity_events",
  agentRuns: "agent_runs",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export type CollectionSpec = {
  name: CollectionName;
  validator: Document;
  indexes: Array<{ key: IndexSpecification; options?: IndexOptions }>;
};

export const COLLECTION_SPECS: CollectionSpec[] = [
  {
    name: COLLECTIONS.migrations,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "name", "description", "appliedAt"],
        properties: {
          id: { bsonType: "string" },
          name: { bsonType: "string" },
          description: { bsonType: "string" },
          appliedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [{ key: { id: 1 }, options: { unique: true, name: "ux_migrations_id" } }],
  },
  {
    name: COLLECTIONS.projects,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "name", "description", "status", "createdAt", "updatedAt"],
        properties: {
          id: { bsonType: "string" },
          name: { bsonType: "string" },
          description: { bsonType: "string" },
          status: { enum: ["active", "completed", "archived"] },
          targetDate: { bsonType: ["string", "null"] },
          createdAt: { bsonType: "string" },
          updatedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_projects_id" } },
      { key: { status: 1, updatedAt: -1 }, options: { name: "ix_projects_status_updated" } },
    ],
  },
  {
    name: COLLECTIONS.agents,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "id",
          "name",
          "role",
          "skills",
          "tools",
          "environment",
          "status",
          "capacity",
          "color",
          "spot",
          "avatarIndex",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { bsonType: "string" },
          name: { bsonType: "string" },
          role: { bsonType: "string" },
          skills: { bsonType: "array", items: { bsonType: "string" } },
          tools: { bsonType: "array", items: { bsonType: "string" } },
          environment: { enum: ["Local", "Remote"] },
          status: { enum: ["working", "waiting", "approval", "blocked", "idle", "complete"] },
          capacity: { bsonType: ["int", "double", "long"] },
          color: { bsonType: "string" },
          spot: { bsonType: "string" },
          avatarIndex: { bsonType: ["int", "double", "long"] },
          createdAt: { bsonType: "string" },
          updatedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_agents_id" } },
      { key: { environment: 1 }, options: { name: "ix_agents_environment" } },
      { key: { status: 1 }, options: { name: "ix_agents_status" } },
      { key: { createdAt: 1 }, options: { name: "ix_agents_created" } },
    ],
  },
  {
    name: COLLECTIONS.tasks,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "id",
          "agentId",
          "title",
          "description",
          "status",
          "progress",
          "evidence",
          "nextDecision",
          "environment",
          "runCount",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { bsonType: "string" },
          projectId: { bsonType: ["string", "null"] },
          agentId: { bsonType: "string" },
          title: { bsonType: "string" },
          description: { bsonType: "string" },
          status: { enum: ["queued", "running", "blocked", "needs_review", "done"] },
          progress: { bsonType: ["int", "double", "long"] },
          blocker: { bsonType: ["string", "null"] },
          evidence: { bsonType: "string" },
          nextDecision: { bsonType: "string" },
          environment: { enum: ["Local", "Remote"] },
          output: { bsonType: ["string", "null"] },
          runCount: { bsonType: ["int", "double", "long"] },
          createdAt: { bsonType: "string" },
          updatedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_tasks_id" } },
      { key: { agentId: 1, updatedAt: -1 }, options: { name: "ix_tasks_agent_updated" } },
      { key: { projectId: 1, status: 1 }, options: { name: "ix_tasks_project_status" } },
      { key: { status: 1, updatedAt: -1 }, options: { name: "ix_tasks_status_updated" } },
    ],
  },
  {
    name: COLLECTIONS.taskSteps,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "taskId", "agentId", "title", "status", "order", "createdAt", "updatedAt"],
        properties: {
          id: { bsonType: "string" },
          taskId: { bsonType: "string" },
          agentId: { bsonType: "string" },
          title: { bsonType: "string" },
          status: { enum: ["pending", "active", "complete"] },
          order: { bsonType: ["int", "double", "long"] },
          createdAt: { bsonType: "string" },
          updatedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_task_steps_id" } },
      { key: { taskId: 1, order: 1 }, options: { name: "ix_task_steps_task_order" } },
      { key: { agentId: 1, order: 1 }, options: { name: "ix_task_steps_agent_order" } },
    ],
  },
  {
    name: COLLECTIONS.scheduledTasks,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "agentId", "title", "dueAt", "completed", "createdAt", "updatedAt"],
        properties: {
          id: { bsonType: "string" },
          projectId: { bsonType: ["string", "null"] },
          agentId: { bsonType: "string" },
          taskId: { bsonType: ["string", "null"] },
          title: { bsonType: "string" },
          dueAt: { bsonType: "string" },
          completed: { bsonType: "bool" },
          completedAt: { bsonType: ["string", "null"] },
          createdAt: { bsonType: "string" },
          updatedAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_scheduled_tasks_id" } },
      { key: { agentId: 1, dueAt: 1 }, options: { name: "ix_scheduled_tasks_agent_due" } },
      { key: { completed: 1, dueAt: 1 }, options: { name: "ix_scheduled_tasks_completed_due" } },
    ],
  },
  {
    name: COLLECTIONS.activityEvents,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "agentName", "type", "message", "tone", "createdAt"],
        properties: {
          id: { bsonType: "string" },
          projectId: { bsonType: ["string", "null"] },
          agentId: { bsonType: ["string", "null"] },
          agentName: { bsonType: "string" },
          taskId: { bsonType: ["string", "null"] },
          type: {
            enum: [
              "agent_created",
              "agent_updated",
              "project_created",
              "task_created",
              "task_updated",
              "task_scheduled",
              "task_completed",
              "step_updated",
              "agent_run",
              "system",
            ],
          },
          message: { bsonType: "string" },
          tone: { enum: ["green", "amber", "blue", "red"] },
          createdAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_activity_events_id" } },
      { key: { createdAt: -1 }, options: { name: "ix_activity_events_created" } },
      { key: { agentId: 1, createdAt: -1 }, options: { name: "ix_activity_events_agent_created" } },
    ],
  },
  {
    name: COLLECTIONS.agentRuns,
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: ["id", "agentId", "agentName", "model", "status", "output", "createdAt"],
        properties: {
          id: { bsonType: "string" },
          taskId: { bsonType: ["string", "null"] },
          agentId: { bsonType: "string" },
          agentName: { bsonType: "string" },
          model: { bsonType: "string" },
          status: { enum: ["succeeded", "failed"] },
          output: { bsonType: "string" },
          createdAt: { bsonType: "string" },
        },
      },
    },
    indexes: [
      { key: { id: 1 }, options: { unique: true, name: "ux_agent_runs_id" } },
      { key: { taskId: 1, createdAt: -1 }, options: { name: "ix_agent_runs_task_created" } },
      { key: { agentId: 1, createdAt: -1 }, options: { name: "ix_agent_runs_agent_created" } },
    ],
  },
];
