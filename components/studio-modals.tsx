"use client";

import { useState } from "react";
import { Bot, ChevronRight, ClipboardList, FolderKanban, X } from "lucide-react";
import type {
  AgentRecord,
  AgentStatus,
  Environment,
  ProjectRecord,
  ScheduledTaskRecord,
  TaskRecord,
  TaskStatus,
} from "../lib/db/types";

export const agentStatusMeta: Record<AgentStatus, { label: string; dot: string }> = {
  working: { label: "Working", dot: "green" },
  waiting: { label: "Waiting", dot: "amber" },
  approval: { label: "Needs approval", dot: "blue" },
  blocked: { label: "Blocked", dot: "red" },
  idle: { label: "Idle", dot: "gray" },
  complete: { label: "Completed", dot: "green" },
};

export const taskStatusMeta: Record<TaskStatus, { label: string; dot: string; cardClass: string }> = {
  queued: { label: "queued", dot: "amber", cardClass: "queued" },
  running: { label: "in progress", dot: "green", cardClass: "in-progress" },
  blocked: { label: "blocked", dot: "red", cardClass: "blocked" },
  needs_review: { label: "review", dot: "blue", cardClass: "review" },
  done: { label: "done", dot: "green", cardClass: "done" },
};

export function HireModal({
  onClose,
  onHire,
}: {
  onClose: () => void;
  onHire: (input: { name: string; role: string; environment: Environment; capacity: number }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("Full-stack Engineer");
  const [environment, setEnvironment] = useState<Environment>("Local");
  const [capacity, setCapacity] = useState(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onHire({ name: name.trim(), role, environment, capacity });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save coworker.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="hire-modal">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={19} />
        </button>
        <span className="modal-icon">
          <Bot size={23} />
        </span>
        <p className="eyebrow">EXPAND YOUR CREW</p>
        <h2>Hire an AI coworker</h2>
        <p className="subtle">Add a coworker to MongoDB with a role, location, and task capacity.</p>
        <label>
          Coworker name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Nia Patel"
            autoFocus
          />
        </label>
        <label>
          Primary role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option>Full-stack Engineer</option>
            <option>Frontend Engineer</option>
            <option>Backend Engineer</option>
            <option>UI / UX Engineer</option>
            <option>QA Engineer</option>
            <option>Code Reviewer</option>
            <option>Product Designer</option>
            <option>DevOps Engineer</option>
            <option>Data Engineer</option>
          </select>
        </label>
        <label>
          Work location
          <select value={environment} onChange={(e) => setEnvironment(e.target.value as Environment)}>
            <option value="Local">In office (Local)</option>
            <option value="Remote">Remote</option>
          </select>
        </label>
        <label>
          Task capacity
          <input
            type="number"
            min={1}
            max={10}
            value={capacity}
            onChange={(e) => setCapacity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
          />
        </label>
        {error && <p className="modal-error">{error}</p>}
        <button type="button" className="primary-btn wide" disabled={!name.trim() || saving} onClick={submit}>
          {saving ? "Saving..." : `Hire ${name.trim() || "coworker"}`}
        </button>
      </div>
    </div>
  );
}

export function TaskModal({
  agents,
  projects,
  defaultAgentId,
  onClose,
  onCreate,
}: {
  agents: AgentRecord[];
  projects: ProjectRecord[];
  defaultAgentId?: string;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description: string;
    agentId: string;
    projectId: string | null;
    environment: Environment;
    evidence: string;
    nextDecision: string;
    steps: string[];
  }) => Promise<void>;
}) {
  const initialAgent = agents.find((a) => a.id === defaultAgentId) ?? agents[0];
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [agentId, setAgentId] = useState(initialAgent?.id ?? "");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [environment, setEnvironment] = useState<Environment>(initialAgent?.environment ?? "Local");
  const [evidence, setEvidence] = useState("");
  const [nextDecision, setNextDecision] = useState("");
  const [stepsText, setStepsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleAgentChange = (nextId: string) => {
    setAgentId(nextId);
    const chosen = agents.find((a) => a.id === nextId);
    if (chosen) setEnvironment(chosen.environment);
  };

  const submit = async () => {
    if (!title.trim() || !agentId || saving) return;
    setSaving(true);
    setError("");
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim() || title.trim(),
        agentId,
        projectId: projectId || null,
        environment,
        evidence: evidence.trim() || "Verification output and review notes",
        nextDecision: nextDecision.trim() || "Review deliverable",
        steps: stepsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="hire-modal task-modal">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={19} />
        </button>
        <span className="modal-icon">
          <ClipboardList size={22} />
        </span>
        <p className="eyebrow">ASSIGN WORK</p>
        <h2>Add scoped task</h2>
        <p className="subtle">Create a work item in MongoDB and link it directly to a coworker.</p>
        <label>
          Task title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Build authentication API"
            autoFocus
          />
        </label>
        <label>
          Description
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scope and acceptance criteria"
          />
        </label>
        <label>
          Assigned coworker
          <select value={agentId} onChange={(e) => handleAgentChange(e.target.value)}>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name} · {agent.environment === "Remote" ? "Remote" : "In office"} ({agent.role})
              </option>
            ))}
          </select>
        </label>
        {projects.length > 0 && (
          <label>
            Project
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Execution environment
          <select value={environment} onChange={(e) => setEnvironment(e.target.value as Environment)}>
            <option value="Local">Local (In office)</option>
            <option value="Remote">Remote</option>
          </select>
        </label>
        <label>
          Required evidence
          <input
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="e.g. Integration test + API schema"
          />
        </label>
        <label>
          Next human decision
          <input
            value={nextDecision}
            onChange={(e) => setNextDecision(e.target.value)}
            placeholder="e.g. Approve contract v1"
          />
        </label>
        <label>
          Work plan steps (one per line, optional)
          <textarea
            rows={3}
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder={"Draft schema\nImplement handler\nVerify tests"}
          />
        </label>
        {error && <p className="modal-error">{error}</p>}
        <button type="button" className="primary-btn wide" disabled={!title.trim() || !agentId || saving} onClick={submit}>
          {saving ? "Saving..." : "Create & assign work →"}
        </button>
      </div>
    </div>
  );
}

export function ProjectModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: { name: string; description: string; targetDate: string | null }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim() || "Scoped studio project",
        targetDate: targetDate ? new Date(targetDate).toISOString() : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="hire-modal">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={19} />
        </button>
        <span className="modal-icon">
          <FolderKanban size={22} />
        </span>
        <p className="eyebrow">NEW INITIATIVE</p>
        <h2>Create project</h2>
        <p className="subtle">Group related coworker tasks under a tracked project in MongoDB.</p>
        <label>
          Project name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Payments v2" autoFocus />
        </label>
        <label>
          Description
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Goal and delivery scope"
          />
        </label>
        <label>
          Target date (optional)
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </label>
        {error && <p className="modal-error">{error}</p>}
        <button type="button" className="primary-btn wide" disabled={!name.trim() || saving} onClick={submit}>
          {saving ? "Saving..." : "Create project →"}
        </button>
      </div>
    </div>
  );
}

export function ScheduleModal({
  agents,
  tasks,
  onClose,
  onSchedule,
}: {
  agents: AgentRecord[];
  tasks: TaskRecord[];
  onClose: () => void;
  onSchedule: (task: { title: string; agentId: string; taskId: string | null; dueAt: string }) => Promise<void>;
}) {
  const defaultTime = new Date(Date.now() + 5 * 60_000).toISOString().slice(0, 16);
  const [title, setTitle] = useState("");
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [taskId, setTaskId] = useState("");
  const [dueAt, setDueAt] = useState(defaultTime);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const agentTasks = tasks.filter((t) => t.agentId === agentId && t.status !== "done");

  const submit = async () => {
    if (!title.trim() || !agentId || !dueAt || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSchedule({
        title: title.trim(),
        agentId,
        taskId: taskId || null,
        dueAt: new Date(dueAt).toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule task.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="hire-modal schedule-modal">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={19} />
        </button>
        <span className="modal-icon">◷</span>
        <p className="eyebrow">TIME-BOXED WORK</p>
        <h2>Schedule a task</h2>
        <p className="subtle">Persist a timed handoff in MongoDB; the office clock completes it when due.</p>
        <label>
          Task title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Review test evidence"
            autoFocus
          />
        </label>
        <label>
          Task owner
          <select
            value={agentId}
            onChange={(event) => {
              setAgentId(event.target.value);
              setTaskId("");
            }}
          >
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name} · {agent.role}
              </option>
            ))}
          </select>
        </label>
        {agentTasks.length > 0 && (
          <label>
            Link to existing task (optional)
            <select value={taskId} onChange={(event) => setTaskId(event.target.value)}>
              <option value="">Standalone follow-up</option>
              {agentTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Complete at
          <input
            type="datetime-local"
            value={dueAt}
            min={new Date().toISOString().slice(0, 16)}
            onChange={(event) => setDueAt(event.target.value)}
          />
        </label>
        {error && <p className="modal-error">{error}</p>}
        <button
          type="button"
          className="primary-btn wide"
          disabled={!title.trim() || !agentId || !dueAt || saving}
          onClick={submit}
        >
          {saving ? "Scheduling..." : "Schedule task →"}
        </button>
      </div>
    </div>
  );
}

export function StudioBoardModal({
  agents,
  tasks,
  scheduledTasks,
  onClose,
  onSelectAgent,
  onAddWork,
  onSchedule,
  onCompleteSchedule,
}: {
  agents: AgentRecord[];
  tasks: TaskRecord[];
  scheduledTasks: ScheduledTaskRecord[];
  onClose: () => void;
  onSelectAgent: (id: string) => void;
  onAddWork: () => void;
  onSchedule: () => void;
  onCompleteSchedule: (id: string) => Promise<void>;
}) {
  const pending = scheduledTasks
    .filter((task) => !task.completed)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const completed = scheduledTasks.filter((task) => task.completed).slice(-3).reverse();
  const activeTasks = tasks.filter((t) => t.status !== "done");

  return (
    <div className="modal-backdrop">
      <section className="studio-board-modal">
        <header>
          <div>
            <p className="eyebrow">LIVE OFFICE QUEUE</p>
            <h2>Today&apos;s Board</h2>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close board">
            <X size={20} />
          </button>
        </header>
        <div className="board-summary">
          <span>
            <b>{pending.length}</b> scheduled
          </span>
          <span>
            <b>{tasks.filter((t) => t.status === "running").length}</b> building
          </span>
          <span>
            <b>{tasks.filter((t) => t.status === "blocked").length}</b> blocked
          </span>
        </div>
        <div className="board-columns">
          <section>
            <div className="board-column-title">
              <span>ACTIVE WORK</span>
              <b>{activeTasks.length}</b>
            </div>
            {activeTasks.length > 0 ? (
              activeTasks.map((task) => {
                const owner = agents.find((a) => a.id === task.agentId);
                const meta = taskStatusMeta[task.status];
                return (
                  <button
                    type="button"
                    className="board-agent"
                    key={task.id}
                    onClick={() => onSelectAgent(task.agentId)}
                  >
                    <i className={meta.dot} />
                    <div>
                      <b>{task.title}</b>
                      <small>
                        {owner?.name ?? "Unassigned"} · {meta.label} · {task.progress}%
                      </small>
                    </div>
                    <ChevronRight size={15} />
                  </button>
                );
              })
            ) : (
              <p className="board-empty">No active work items in the database yet.</p>
            )}
          </section>
          <section>
            <div className="board-column-title">
              <span>SCHEDULED</span>
              <b>{pending.length}</b>
            </div>
            {pending.length ? (
              pending.map((task) => {
                const owner = agents.find((agent) => agent.id === task.agentId);
                return (
                  <article className="scheduled-card" key={task.id}>
                    <div>
                      <b>{task.title}</b>
                      <small>
                        {owner?.name ?? "Unassigned"} ·{" "}
                        {new Date(task.dueAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                      </small>
                    </div>
                    <button type="button" onClick={() => onCompleteSchedule(task.id)}>
                      Done
                    </button>
                  </article>
                );
              })
            ) : (
              <p className="board-empty">No timed work yet. Schedule the next handoff.</p>
            )}
          </section>
        </div>
        {completed.length > 0 && (
          <div className="board-complete">
            <span>RECENTLY COMPLETED</span>
            {completed.map((task) => (
              <b key={task.id}>✓ {task.title}</b>
            ))}
          </div>
        )}
        <footer>
          <button type="button" className="board-cancel" onClick={onClose}>
            Return to studio
          </button>
          <button type="button" className="board-cancel" onClick={onAddWork} disabled={agents.length === 0}>
            + Add work
          </button>
          <button type="button" className="board-schedule" onClick={onSchedule} disabled={agents.length === 0}>
            + Schedule task
          </button>
        </footer>
      </section>
    </div>
  );
}

