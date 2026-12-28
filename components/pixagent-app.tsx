"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Code2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Users,
  X,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type {
  ActivityEventRecord,
  AgentRecord,
  Environment,
  FactorySnapshot,
  ProjectRecord,
  PublicUser,
  ScheduledTaskRecord,
  TaskRecord,
  TaskStatus,
  TaskStepRecord,
} from "../lib/db/types";
import {
  agentStatusMeta,
  HireModal,
  ProjectModal,
  ScheduleModal,
  StudioBoardModal,
  TaskModal,
  taskStatusMeta,
} from "./studio-modals";

type RosterFilter = "all" | "Local" | "Remote";

const rosterTabs: ReadonlyArray<{ id: RosterFilter; label: string; heading: string }> = [
  { id: "all", label: "All", heading: "Everyone" },
  { id: "Local", label: "In office", heading: "In office" },
  { id: "Remote", label: "Remote", heading: "Remote" },
];

const nav = [
  { label: "Studio", href: "/workspace", icon: LayoutDashboard },
  { label: "Agents", href: "/agents", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Tasks", href: "/tasks", icon: ClipboardList },
  { label: "Activity", href: "/activity", icon: Bell },
  { label: "Analytics", href: "/analytics", icon: Code2 },
];

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.assign("/login");
    }
    throw new Error("Please sign in to continue.");
  }
  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }
  return payload;
}

function getAgentTasks(agentId: string, tasks: TaskRecord[]): TaskRecord[] {
  const priority: Record<TaskStatus, number> = {
    blocked: 0,
    needs_review: 1,
    running: 2,
    queued: 3,
    done: 4,
  };
  return tasks
    .filter((task) => task.agentId === agentId)
    .sort((a, b) => priority[a.status] - priority[b.status] || b.updatedAt.localeCompare(a.updatedAt));
}

function getPrimaryTask(agentId: string, tasks: TaskRecord[]): TaskRecord | undefined {
  return getAgentTasks(agentId, tasks)[0];
}

function userInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "ME"
  );
}

export function PixAgentApp({ initialUser }: { initialUser: PublicUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedFromUrl = searchParams.get("agent") ?? "";
  const boardFromUrl = searchParams.get("board") === "1";

  const [snapshot, setSnapshot] = useState<FactorySnapshot>({
    user: initialUser,
    projects: [],
    agents: [],
    tasks: [],
    taskSteps: [],
    scheduledTasks: [],
    activityEvents: [],
    agentRuns: [],
  });
  const [loading, setLoading] = useState(true);
  const [serviceReady, setServiceReady] = useState(true);
  const [selectedId, setSelectedId] = useState(selectedFromUrl);
  const [showHire, setShowHire] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskModalAgentId, setTaskModalAgentId] = useState<string | undefined>(undefined);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showBoard, setShowBoard] = useState(boardFromUrl);
  const [notice, setNotice] = useState("Loading your studio...");
  const [now, setNow] = useState<Date>(() => new Date());

  const loadSnapshot = useCallback(async (quiet = false) => {
    try {
      const data = await apiJson<FactorySnapshot>("/api/factory", { cache: "no-store" });
      setSnapshot(data);
      setServiceReady(true);
      if (!quiet) {
        if (data.activityEvents[0]) {
          setNotice(`${data.activityEvents[0].agentName} ${data.activityEvents[0].message}`);
        } else if (data.agents.length === 0) {
          setNotice("Studio ready · Add a coworker");
        } else {
          setNotice(`${data.agents.length} coworkers synced`);
        }
      }
    } catch (err) {
      setServiceReady(false);
      setNotice(err instanceof Error ? err.message : "Could not load workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(false);
  }, [loadSnapshot]);

  useEffect(() => {
    setSelectedId(selectedFromUrl);
    setShowBoard(boardFromUrl);
  }, [selectedFromUrl, boardFromUrl]);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!serviceReady || snapshot.scheduledTasks.length === 0) return;
    const due = snapshot.scheduledTasks.filter(
      (task) => !task.completed && new Date(task.dueAt).getTime() <= now.getTime(),
    );
    if (!due.length) return;

    void (async () => {
      for (const item of due) {
        await apiJson(`/api/scheduled-tasks/${item.id}`, { method: "PATCH" }).catch(() => null);
      }
      await loadSnapshot(false);
    })();
  }, [now, serviceReady, snapshot.scheduledTasks, loadSnapshot]);

  const { user, projects, agents, tasks, taskSteps, scheduledTasks, activityEvents } = snapshot;

  const selected = agents.find((a) => a.id === selectedId);
  const active =
    pathname === "/settings"
      ? "Settings"
      : nav.find((n) => n.href === pathname)?.label ?? "Studio";

  const nextSchedule = useMemo(
    () =>
      scheduledTasks
        .filter((task) => !task.completed)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0],
    [scheduledTasks],
  );

  const navigate = (href: string) => router.push(href);

  const openTaskModalFor = (agentId?: string) => {
    setTaskModalAgentId(agentId);
    setShowTaskModal(true);
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  };

  const handleUpdateProfile = async (patch: { name?: string; workspaceName?: string }) => {
    const res = await apiJson<{ user: PublicUser }>("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSnapshot((prev) => ({ ...prev, user: res.user }));
  };

  const handleHire = async (input: { name: string; role: string; environment: Environment; capacity: number }) => {
    const res = await apiJson<{ agent: AgentRecord }>("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setShowHire(false);
    setSelectedId(res.agent.id);
    await loadSnapshot(false);
  };

  const handleUpdateAgent = async (
    agentId: string,
    patch: Partial<Pick<AgentRecord, "name" | "role" | "environment" | "capacity">>,
  ) => {
    await apiJson(`/api/agents/${agentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await loadSnapshot(true);
  };

  const handleCreateTask = async (input: {
    title: string;
    description: string;
    agentId: string;
    projectId: string | null;
    environment: Environment;
    evidence: string;
    nextDecision: string;
    steps: string[];
  }) => {
    await apiJson("/api/factory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setShowTaskModal(false);
    await loadSnapshot(false);
  };

  const handleUpdateTask = async (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "title" | "description" | "status" | "progress" | "blocker" | "evidence" | "nextDecision">>,
  ) => {
    await apiJson(`/api/factory/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await loadSnapshot(false);
  };

  const handleCreateStep = async (taskId: string, title: string) => {
    await apiJson("/api/task-steps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, title }),
    });
    await loadSnapshot(true);
  };

  const handleToggleStep = async (stepId: string) => {
    await apiJson(`/api/task-steps/${stepId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await loadSnapshot(false);
  };

  const handleCreateProject = async (input: { name: string; description: string; targetDate: string | null }) => {
    await apiJson("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setShowProjectModal(false);
    await loadSnapshot(false);
  };

  const handleScheduleTask = async (input: {
    title: string;
    agentId: string;
    taskId: string | null;
    dueAt: string;
  }) => {
    await apiJson("/api/scheduled-tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setShowSchedule(false);
    await loadSnapshot(false);
  };

  const handleCompleteSchedule = async (id: string) => {
    await apiJson(`/api/scheduled-tasks/${id}`, { method: "PATCH" });
    await loadSnapshot(false);
  };

  const handleRunTask = async (agent: AgentRecord, task?: TaskRecord) => {
    setNotice(`${agent.name} is running scoped work...`);
    try {
      const result = await apiJson<{ output?: string }>("/api/agents/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: task?.id,
          agentId: agent.id,
          agentName: agent.name,
          role: agent.role,
          task: task?.description ?? task?.title ?? `${agent.role} status check`,
          skills: agent.skills,
          tools: agent.tools,
        }),
      });
      await loadSnapshot(true);
      setNotice(`${agent.name}: ${(result.output ?? "Run completed.").replace(/\s+/g, " ").slice(0, 140)}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The task runner could not start.");
    }
  };

  return (
    <main className={`app-shell ${active === "Studio" ? "studio-mode" : ""}`}>
      <aside className="rail">
        <a
          className="brand"
          href="/workspace"
          onClick={(e) => {
            e.preventDefault();
            navigate("/workspace");
          }}
        >
          <span className="factory-sigil" aria-hidden="true" />
          <span className="factory-wordmark">PIXAGENT</span>
        </a>
        <div className="nav-stack">
          {nav.map((item) => (
            <button
              type="button"
              key={item.label}
              onClick={() => navigate(item.href)}
              className={`nav-item ${active === item.label ? "active" : ""}`}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`nav-item rail-bottom ${active === "Settings" ? "active" : ""}`}
          onClick={() => navigate("/settings")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div className="crumb">
            <span className="pulse-dot" /> <span>{user.workspaceName}</span>
            <ChevronRight size={15} />
            <strong>{active}</strong>
          </div>
          <div className="top-actions">
            <button
              type="button"
              className="icon-button"
              onClick={() => void loadSnapshot(false)}
              title="Refresh studio"
              aria-label="Refresh studio"
            >
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => navigate("/settings")}
              title="Account settings"
              aria-label="Account settings"
            >
              <CircleHelp size={18} />
            </button>
            <button
              type="button"
              className="notification"
              onClick={() => navigate("/activity")}
              title="Studio activity"
              aria-label="Studio activity"
            >
              <Bell size={18} />
              {activityEvents.length > 0 && <i />}
            </button>
            <button
              type="button"
              className="user-avatar"
              onClick={() => navigate("/settings")}
              title={`${user.name} (${user.email})`}
            >
              {userInitials(user.name)}
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {active === "Studio" ? (
          <ReferenceStudio
            snapshot={snapshot}
            loading={loading}
            serviceReady={serviceReady}
            now={now}
            nextSchedule={nextSchedule}
            onSelect={setSelectedId}
            onHire={() => setShowHire(true)}
            onAddWork={() => openTaskModalFor()}
            onSchedule={() => setShowSchedule(true)}
            onOpenBoard={() => setShowBoard(true)}
            notice={notice}
          />
        ) : (
          <DashboardView
            title={active}
            snapshot={snapshot}
            loading={loading}
            serviceReady={serviceReady}
            onSelectAgent={(id) => {
              setSelectedId(id);
              navigate(`/workspace?agent=${id}`);
            }}
            onHire={() => setShowHire(true)}
            onAddWork={() => openTaskModalFor()}
            onCreateProject={() => setShowProjectModal(true)}
            onUpdateTask={handleUpdateTask}
            onUpdateProfile={handleUpdateProfile}
            onSignOut={handleSignOut}
          />
        )}
      </section>

      {active === "Studio" && selected && (
        <AgentDrawer
          agent={selected}
          tasks={getAgentTasks(selected.id, tasks)}
          taskSteps={taskSteps}
          scheduledTasks={scheduledTasks}
          activityEvents={activityEvents}
          onClose={() => setSelectedId("")}
          onUpdateAgent={(patch) => handleUpdateAgent(selected.id, patch)}
          onCreateTaskForAgent={(title) =>
            handleCreateTask({
              title,
              description: title,
              agentId: selected.id,
              projectId: projects[0]?.id ?? null,
              environment: selected.environment,
              evidence: "Work output and review notes",
              nextDecision: "Review completed work",
              steps: [],
            })
          }
          onUpdateTask={handleUpdateTask}
          onCreateStep={handleCreateStep}
          onToggleStep={handleToggleStep}
          onAddWork={() => openTaskModalFor(selected.id)}
          onRunTask={(task) => void handleRunTask(selected, task)}
          notice={notice}
        />
      )}

      {showHire && <HireModal onClose={() => setShowHire(false)} onHire={handleHire} />}
      {showTaskModal && (
        <TaskModal
          agents={agents}
          projects={projects}
          defaultAgentId={taskModalAgentId}
          onClose={() => setShowTaskModal(false)}
          onCreate={handleCreateTask}
        />
      )}
      {showProjectModal && (
        <ProjectModal onClose={() => setShowProjectModal(false)} onCreate={handleCreateProject} />
      )}
      {showSchedule && (
        <ScheduleModal
          agents={agents}
          tasks={tasks}
          onClose={() => setShowSchedule(false)}
          onSchedule={handleScheduleTask}
        />
      )}
      {showBoard && (
        <StudioBoardModal
          agents={agents}
          tasks={tasks}
          scheduledTasks={scheduledTasks}
          onClose={() => setShowBoard(false)}
          onSelectAgent={(id) => {
            setSelectedId(id);
            setShowBoard(false);
          }}
          onAddWork={() => {
            setShowBoard(false);
            openTaskModalFor();
          }}
          onSchedule={() => {
            setShowBoard(false);
            setShowSchedule(true);
          }}
          onCompleteSchedule={handleCompleteSchedule}
        />
      )}
    </main>
  );
}

function ReferenceStudio({
  snapshot,
  loading,
  serviceReady,
  now,
  nextSchedule,
  onSelect,
  onHire,
  onAddWork,
  onSchedule,
  onOpenBoard,
  notice,
}: {
  snapshot: FactorySnapshot;
  loading: boolean;
  serviceReady: boolean;
  now: Date;
  nextSchedule?: ScheduledTaskRecord;
  onSelect: (id: string) => void;
  onHire: () => void;
  onAddWork: () => void;
  onSchedule: () => void;
  onOpenBoard: () => void;
  notice: string;
}) {
  const { user, agents, tasks, scheduledTasks } = snapshot;
  const [catMood, setCatMood] = useState("Pet cat");
  const [walkingAgentId, setWalkingAgentId] = useState<string | null>(null);
  const [walkSeq, setWalkSeq] = useState(0);
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>("all");

  const deskAgents = agents.slice(0, 5);
  const walkSignature = deskAgents.map((a) => `${a.id}:${a.status}`).join("|");

  useEffect(() => {
    const roamCandidates = deskAgents.filter((a) => a.status !== "working");
    if (roamCandidates.length === 0) {
      setWalkingAgentId(null);
      return;
    }
    let idx = 0;
    let clearTimer: number | undefined;
    const startWalk = () => {
      const candidate = roamCandidates[idx % roamCandidates.length];
      idx += 1;
      setWalkingAgentId(candidate.id);
      setWalkSeq((seq) => seq + 1);
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => setWalkingAgentId(null), 5700);
    };
    const firstWalk = window.setTimeout(startWalk, 4200);
    const loop = window.setInterval(startWalk, 11000);
    return () => {
      window.clearTimeout(firstWalk);
      window.clearInterval(loop);
      window.clearTimeout(clearTimer);
    };
  }, [walkSignature]);

  const roamerIndex = walkingAgentId ? deskAgents.findIndex((a) => a.id === walkingAgentId) : -1;
  const roamer = roamerIndex >= 0 ? deskAgents[roamerIndex] : undefined;

  const activeTab = rosterTabs.find((tab) => tab.id === rosterFilter) ?? rosterTabs[0];
  const visibleRoster = useMemo(
    () =>
      agents
        .map((agent, index) => ({ agent, index }))
        .filter(({ agent }) => rosterFilter === "all" || agent.environment === rosterFilter),
    [agents, rosterFilter],
  );

  const activeBoardTasks = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks],
  );
  const activeCount = scheduledTasks.filter((t) => !t.completed).length + activeBoardTasks.length;

  return (
    <div className="reference-studio">
      <section className="pixel-office">
        <div className="pixel-titlebar">
          <span className="tiny-grid">▦</span>
          <b>PIXAGENT FACTORY</b>
          <span>{user.workspaceName}</span>
          <div>
            <button type="button" onClick={onHire} disabled={!serviceReady}>
              + hire
            </button>
            <button type="button" onClick={onAddWork} disabled={!serviceReady || agents.length === 0}>
              + work
            </button>
          </div>
        </div>
        <div className="office-room">
          <div className="office-window">
            <span className="building one" />
            <span className="building two" />
            <span className="building three" />
            <i />
          </div>
          <div className="live-clock" suppressHydrationWarning aria-label={`Current local time ${now.toLocaleTimeString()}`}>
            <span>LIVE LOCAL TIME</span>
            <b suppressHydrationWarning>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</b>
            <time suppressHydrationWarning>{now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</time>
            <small>
              {nextSchedule
                ? `NEXT · ${new Date(nextSchedule.dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "NO JOBS SCHEDULED"}
            </small>
          </div>
          <div className="bookcase">
            <i /><i /><i /><i /><i /><i /><i /><i />
          </div>
          <div className="picture">✦</div>
          <div className="clock">◷</div>
          <div className="retro-board">
            <b>STUDIO</b>
            <span>{agents.length ? `${agents.length} coworkers · ${tasks.length} tasks` : "empty studio"}</span>
            <i /><i /><i /><i />
          </div>
          <div className="hanging-shelf">
            <i /><i /><i /><i />
          </div>
          <div className="filing-cabinet">
            <i /><i /><i /><i />
          </div>

          <section className="studio-task-board" aria-label="Today's task board">
            <header>
              <span>▦ TODAY&apos;S BOARD</span>
              <b>{activeCount} ACTIVE</b>
            </header>
            <div>
              {activeBoardTasks.length > 0 ? (
                activeBoardTasks.slice(0, 3).map((task) => {
                  const owner = agents.find((a) => a.id === task.agentId);
                  const meta = taskStatusMeta[task.status];
                  return (
                    <a
                      className="board-task-link"
                      href={`/workspace?agent=${task.agentId}`}
                      key={task.id}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelect(task.agentId);
                      }}
                    >
                      <i className={meta.dot} />
                      <span>{task.title}</span>
                      <small>
                        {owner?.name.split(" ")[0] ?? "Unassigned"} · {meta.label}
                      </small>
                    </a>
                  );
                })
              ) : (
                <div className="board-empty-mini">
                  {loading ? "Loading tasks..." : "No active work queued"}
                </div>
              )}
            </div>
            <footer>
              <a
                href="/workspace?board=1"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenBoard();
                }}
              >
                OPEN TASK QUEUE →
              </a>
            </footer>
          </section>

          <div className="office-plant plant-left">♣</div>
          <div className="office-plant plant-top">♣</div>
          <div className="office-plant plant-right">♣</div>
          <div className="office-plant plant-bottom">♣</div>
          <div className="office-rug rug-blue" />
          <div className="office-rug rug-green" />
          <div className="office-rug rug-rose" />
          <div className="sleepy-cat">⌁</div>
          <div className="coffee-station">
            ☕<i /><i />
          </div>

          {deskAgents.map((agent) => (
            <a
              className={`retro-desk ${agent.spot} ${agent.id === walkingAgentId ? "worker-away" : ""}`}
              key={agent.id}
              href={`/workspace?agent=${agent.id}`}
              onClick={(e) => {
                e.preventDefault();
                onSelect(agent.id);
              }}
              aria-label={`Open ${agent.name}'s profile`}
            >
              <div className="retro-monitor">
                <i />
                <span />
              </div>
              <div className="retro-lamp" />
              <div className="retro-mug">☕</div>
              <div className="retro-keyboard" />
              <span
                className={`seated-sprite worker-${agent.avatarIndex % 5} ${agent.status === "working" ? "is-working" : "is-idle"}`}
                aria-hidden="true"
              />
            </a>
          ))}

          {roamer && (
            <div
              className={`office-roamer route-${roamerIndex} worker-${roamer.avatarIndex % 5}`}
              key={`walk-${walkSeq}`}
              onAnimationEnd={() => setWalkingAgentId(null)}
              aria-label={`${roamer.name} is walking through the office`}
              style={{ "--roamer-hair": roamer.color } as React.CSSProperties}
            >
              <i />
              <b />
            </div>
          )}

          <button
            type="button"
            className="cat-action"
            onClick={() =>
              setCatMood(catMood === "Pet cat" ? "Feed cat" : catMood === "Feed cat" ? "Purring!" : "Pet cat")
            }
          >
            <span>🐾</span>
            {catMood}
          </button>
        </div>
        <footer className="pixel-footer">
          <span>
            ▣ tasks <b>{tasks.length}</b>
          </span>
          <strong>{user.workspaceName}</strong>
          <span>{serviceReady ? "● studio synced" : "○ temporarily offline"}</span>
        </footer>
      </section>

      <aside className="coworker-panel">
        <div className="panel-chrome">
          <Users size={19} />
          <span />
          <i />
          <i />
          <b>▣</b>
        </div>
        <div className="cream-panel">
          <p className="cream-eyebrow">YOUR COWORKERS</p>
          <div className="roster-title">
            <h1>{activeTab.heading}</h1>
            <b>{visibleRoster.length}</b>
          </div>
          <div className="roster-tabs" role="group" aria-label="Filter coworkers by location">
            {rosterTabs.map((tab) => (
              <button
                type="button"
                key={tab.id}
                className={rosterFilter === tab.id ? "selected" : undefined}
                aria-pressed={rosterFilter === tab.id}
                onClick={() => setRosterFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="roster-list">
            {loading ? (
              <p className="roster-empty">Loading coworkers...</p>
            ) : visibleRoster.length > 0 ? (
              visibleRoster.map(({ agent }) => {
                const primaryTask = getPrimaryTask(agent.id, tasks);
                const locationLabel = agent.environment === "Remote" ? "Remote" : "In office";
                return (
                  <a
                    className="roster-agent"
                    key={agent.id}
                    href={`/workspace?agent=${agent.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelect(agent.id);
                    }}
                  >
                    <div className={`roster-avatar avatar-${agent.avatarIndex % 5}`}>
                      <span>
                        {agent.name
                          .split(" ")
                          .map((x) => x[0])
                          .join("")}
                      </span>
                    </div>
                    <div>
                      <b>{agent.name}</b>
                      <p>{primaryTask ? primaryTask.title : "Available for assignment"}</p>
                      <small>
                        <i className={agentStatusMeta[agent.status].dot} /> {locationLabel} ·{" "}
                        {agentStatusMeta[agent.status].label}
                      </small>
                    </div>
                    <ChevronRight size={17} />
                  </a>
                );
              })
            ) : (
              <div className="roster-empty">
                <p>
                  {agents.length === 0
                    ? "No coworkers in your studio yet."
                    : `No ${activeTab.label.toLowerCase()} coworkers found.`}
                </p>
                {agents.length === 0 && <small>Add a coworker below to get started.</small>}
              </div>
            )}
          </div>
          <div className="roster-actions">
            <button type="button" className="roster-hire" onClick={onHire} disabled={!serviceReady}>
              <Plus size={15} /> Add coworker
            </button>
            <button
              type="button"
              className="roster-schedule"
              onClick={onAddWork}
              disabled={!serviceReady || agents.length === 0}
            >
              + Assign work
            </button>
          </div>
          <button
            type="button"
            className="roster-secondary-action"
            onClick={onSchedule}
            disabled={!serviceReady || agents.length === 0}
          >
            ◷ Schedule timed task
          </button>
        </div>
        <div className="pixel-notice">{notice}</div>
      </aside>
    </div>
  );
}

function ActivityFeed({ events }: { events: ActivityEventRecord[] }) {
  if (events.length === 0) {
    return <p className="empty-inline">No studio activity recorded yet. Actions in your studio will appear here.</p>;
  }
  return (
    <div className="activity-list">
      {events.map((event) => (
        <div className="activity" key={event.id}>
          <time>
            {new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </time>
          <i className={`activity-dot ${event.tone}`} />
          <p>
            <b>{event.agentName}</b> {event.message}
          </p>
        </div>
      ))}
    </div>
  );
}

function AgentDrawer({
  agent,
  tasks,
  taskSteps,
  scheduledTasks,
  activityEvents,
  onClose,
  onUpdateAgent,
  onCreateTaskForAgent,
  onUpdateTask,
  onCreateStep,
  onToggleStep,
  onAddWork,
  onRunTask,
  notice,
}: {
  agent: AgentRecord;
  tasks: TaskRecord[];
  taskSteps: TaskStepRecord[];
  scheduledTasks: ScheduledTaskRecord[];
  activityEvents: ActivityEventRecord[];
  onClose: () => void;
  onUpdateAgent: (patch: Partial<Pick<AgentRecord, "name" | "role" | "environment" | "capacity">>) => Promise<void>;
  onCreateTaskForAgent: (title: string) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "title" | "description" | "status" | "progress" | "blocker" | "evidence" | "nextDecision">>,
  ) => Promise<void>;
  onCreateStep: (taskId: string, title: string) => Promise<void>;
  onToggleStep: (stepId: string) => Promise<void>;
  onAddWork: () => void;
  onRunTask: (task?: TaskRecord) => void;
  notice: string;
}) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(agent.name);
  const [editingTask, setEditingTask] = useState(false);
  const [taskDraft, setTaskDraft] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [newStepTitle, setNewStepTitle] = useState("");

  const activeTask = tasks.find((t) => t.id === selectedTaskId) ?? tasks[0];
  const steps = activeTask ? taskSteps.filter((step) => step.taskId === activeTask.id) : [];
  const activeCount = tasks.filter((t) => t.status !== "done").length;
  const followUps = scheduledTasks
    .filter((task) => task.agentId === agent.id)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const latestSignal = activityEvents.find((evt) => evt.agentId === agent.id);

  useEffect(() => {
    setNameDraft(agent.name);
    setEditingName(false);
    setEditingTask(false);
    setSelectedTaskId("");
  }, [agent.id, agent.name]);

  const commitName = async () => {
    setEditingName(false);
    if (nameDraft.trim() && nameDraft.trim() !== agent.name) {
      await onUpdateAgent({ name: nameDraft.trim() });
    }
  };

  const commitTask = async () => {
    setEditingTask(false);
    const trimmed = taskDraft.trim();
    if (!trimmed) return;
    if (activeTask) {
      if (trimmed !== activeTask.title) {
        await onUpdateTask(activeTask.id, { title: trimmed });
      }
    } else {
      await onCreateTaskForAgent(trimmed);
    }
  };

  const submitNewStep = async () => {
    if (!activeTask || !newStepTitle.trim()) return;
    const title = newStepTitle.trim();
    setNewStepTitle("");
    await onCreateStep(activeTask.id, title);
  };

  return (
    <aside className="agent-drawer">
      <div className="drawer-top">
        <span>
          <Users size={16} /> COWORKER DOSSIER
        </span>
        <a
          className="drawer-close"
          href="/workspace"
          onClick={(e) => {
            e.preventDefault();
            onClose();
          }}
          aria-label="Close coworker dossier"
        >
          <X size={19} />
        </a>
      </div>

      <div className="agent-hero">
        <div className="portrait" style={{ background: agent.color }}>
          {agent.name
            .split(" ")
            .map((x) => x[0])
            .join("")}
        </div>
        <div>
          {editingName ? (
            <input
              autoFocus
              className="name-input"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              onBlur={() => void commitName()}
              onKeyDown={(event) => event.key === "Enter" && void commitName()}
            />
          ) : (
            <h2 onClick={() => setEditingName(true)} title="Edit coworker name">
              {agent.name} <small>✎</small>
            </h2>
          )}
          <p>{agent.role}</p>
          <div className="drawer-badges">
            <span className={`status-pill ${agentStatusMeta[agent.status].dot}`}>
              <i /> {agentStatusMeta[agent.status].label}
            </span>
            <button
              type="button"
              className="env-toggle"
              onClick={() =>
                void onUpdateAgent({ environment: agent.environment === "Local" ? "Remote" : "Local" })
              }
              title="Toggle In office / Remote"
            >
              {agent.environment === "Remote" ? "Remote" : "In office"} ⇄
            </button>
          </div>
        </div>
      </div>

      <div className="drawer-section">
        <div className="section-row">
          <p className="section-label">ASSIGNED WORKS ({tasks.length})</p>
          <button type="button" className="mini-link-btn" onClick={onAddWork}>
            + New work
          </button>
        </div>

        {tasks.length > 1 && (
          <div className="drawer-task-switcher">
            {tasks.map((t) => (
              <button
                type="button"
                key={t.id}
                className={activeTask?.id === t.id ? "active" : undefined}
                onClick={() => setSelectedTaskId(t.id)}
              >
                {t.title}
              </button>
            ))}
          </div>
        )}

        <div className="assignment">
          <div>
            {editingTask ? (
              <input
                autoFocus
                className="task-input"
                value={taskDraft}
                onChange={(event) => setTaskDraft(event.target.value)}
                onBlur={() => void commitTask()}
                onKeyDown={(event) => event.key === "Enter" && void commitTask()}
              />
            ) : (
              <button
                type="button"
                className="assignment-edit"
                onClick={() => {
                  setTaskDraft(activeTask?.title ?? "");
                  setEditingTask(true);
                }}
                title="Assign or edit task"
              >
                <b>{activeTask ? activeTask.title : "Assign a task"}</b>
                <span>
                  {activeTask
                    ? `${activeTask.progress}% complete · ${taskStatusMeta[activeTask.status].label} · click to edit`
                    : "Click to assign work to this coworker"}
                </span>
              </button>
            )}
          </div>
          <button
            type="button"
            className="assignment-arrow"
            onClick={() => {
              setTaskDraft(activeTask?.title ?? "");
              setEditingTask(true);
            }}
            aria-label="Edit task"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        {activeTask && (
          <>
            <div className="progress agent-progress">
              <i style={{ width: `${activeTask.progress}%` }} />
            </div>
            <div className="drawer-status-row">
              {(["queued", "running", "blocked", "needs_review", "done"] as TaskStatus[]).map((statusKey) => (
                <button
                  type="button"
                  key={statusKey}
                  className={activeTask.status === statusKey ? "active" : undefined}
                  onClick={() => void onUpdateTask(activeTask.id, { status: statusKey })}
                >
                  {taskStatusMeta[statusKey].label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="drawer-section">
        <p className="section-label">WORK PLAN</p>
        {steps.length > 0 ? (
          <ol className="task-checklist">
            {steps.map((step, index) => (
              <li className={step.status} key={step.id}>
                <button
                  type="button"
                  className="step-toggle"
                  onClick={() => void onToggleStep(step.id)}
                  title="Cycle step status"
                >
                  <i>{step.status === "complete" ? "✓" : index + 1}</i>
                  <span>{step.title}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="drawer-empty">
            {activeTask ? "No checklist steps yet. Add a step below." : "Assign a task to track work plan steps."}
          </p>
        )}
        {activeTask && (
          <div className="inline-step-form">
            <input
              value={newStepTitle}
              onChange={(e) => setNewStepTitle(e.target.value)}
              placeholder="Add work plan step..."
              onKeyDown={(e) => e.key === "Enter" && void submitNewStep()}
            />
            <button type="button" onClick={() => void submitNewStep()} disabled={!newStepTitle.trim()}>
              Add
            </button>
          </div>
        )}
      </div>

      {activeTask && (
        <div className="drawer-section task-context">
          <p className="section-label">HANDOFF CONTEXT</p>
          <div>
            <span>BLOCKER</span>
            <b>{activeTask.blocker ?? "None"}</b>
          </div>
          <div>
            <span>PROOF NEEDED</span>
            <b>{activeTask.evidence}</b>
          </div>
          <div>
            <span>NEXT DECISION</span>
            <b>{activeTask.nextDecision}</b>
          </div>
        </div>
      )}

      <div className="drawer-section">
        <p className="section-label">SCHEDULED FOLLOW-UPS</p>
        {followUps.length ? (
          <div className="drawer-followups">
            {followUps.map((task) => (
              <div key={task.id} className={task.completed ? "complete" : ""}>
                <b>{task.title}</b>
                <span>
                  {task.completed
                    ? "Completed"
                    : new Date(task.dueAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="drawer-empty">No timed follow-ups for this coworker.</p>
        )}
      </div>

      <div className="drawer-section">
        <p className="section-label">CAPACITY</p>
        <div className="capacity">
          <span>Active work</span>
          <b>
            {activeCount} / {agent.capacity} tasks
          </b>
        </div>
        <div className="capacity-bars">
          {Array.from({ length: agent.capacity }, (_, i) => (
            <i key={i} className={i < activeCount ? "filled" : undefined} />
          ))}
        </div>
      </div>

      <div className="drawer-section">
        <p className="section-label">SCOPED TOOLS · {agent.environment}</p>
        <div className="skill-list">
          {agent.tools.map((tool) => (
            <span key={tool}>{tool}</span>
          ))}
        </div>
      </div>

      <div className="drawer-section">
        <p className="section-label">RECENT SIGNAL</p>
        <div className="signal-note">
          {activeTask?.output
            ? activeTask.output.slice(0, 180)
            : latestSignal
              ? `${latestSignal.agentName} ${latestSignal.message}`
              : notice}
        </div>
      </div>

      <button type="button" className="drawer-cta" onClick={() => onRunTask(activeTask)}>
        <ClipboardList size={17} /> Run scoped task
      </button>
    </aside>
  );
}

function TaskBoard({
  agents,
  projects,
  tasks,
  onAddWork,
  onUpdateTask,
  onSelectAgent,
}: {
  agents: AgentRecord[];
  projects: ProjectRecord[];
  tasks: TaskRecord[];
  onAddWork: () => void;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "blocker">>,
  ) => Promise<void>;
  onSelectAgent: (agentId: string) => void;
}) {
  return (
    <div className="task-contract-page">
      <div className="contract-heading">
        <div>
          <p className="eyebrow">OBSERVABLE EXECUTION</p>
          <h1>Scoped work queue</h1>
          <p>Every task belongs exclusively to your studio and declares one owner, blocker, required evidence, and next decision.</p>
        </div>
        <button type="button" className="primary-btn" onClick={onAddWork} disabled={agents.length === 0}>
          <Plus size={16} /> Add work
        </button>
      </div>
      <div className="contract-rules">
        <span>1 owner / task</span>
        <span>Private to your account</span>
        <span>Evidence before hand-off</span>
        <span>Human gates are explicit</span>
      </div>
      {tasks.length === 0 ? (
        <div className="empty-card">
          <h2>No tasks in your studio yet</h2>
          <p>
            {agents.length === 0
              ? "Add a coworker first, then assign scoped work to see tasks here."
              : "Click Add work to create a task and assign it to one of your coworkers."}
          </p>
        </div>
      ) : (
        <div className="contract-list">
          {tasks.map((task) => {
            const owner = agents.find((a) => a.id === task.agentId);
            const project = projects.find((p) => p.id === task.projectId);
            const meta = taskStatusMeta[task.status];
            return (
              <article className={`contract-card ${meta.cardClass}`} key={task.id}>
                <header>
                  <div>
                    <span className="contract-status">{meta.label}</span>
                    {project && <span className="contract-project">{project.name}</span>}
                    <h2>{task.title}</h2>
                  </div>
                  <b>{task.progress}%</b>
                </header>
                <div className="contract-meta">
                  <span>
                    <i>OWNER</i>
                    <button
                      type="button"
                      className="inline-owner-link"
                      onClick={() => owner && onSelectAgent(owner.id)}
                    >
                      {owner?.name ?? "Unassigned"}
                    </button>
                  </span>
                  <span>
                    <i>RUNNER</i>
                    {task.environment}
                  </span>
                  <span className={task.blocker ? "blocked" : "clear"}>
                    <i>BLOCKER</i>
                    {task.blocker ?? "None"}
                  </span>
                </div>
                <div className="contract-proof">
                  <div>
                    <i>REQUIRED EVIDENCE</i>
                    <b>{task.evidence}</b>
                  </div>
                  <div>
                    <i>NEXT DECISION</i>
                    <b>{task.nextDecision}</b>
                  </div>
                </div>
                <div className="contract-progress">
                  <i style={{ width: `${task.progress}%` }} />
                </div>
                <div className="contract-actions">
                  {(["queued", "running", "blocked", "needs_review", "done"] as TaskStatus[]).map((statusKey) => (
                    <button
                      type="button"
                      key={statusKey}
                      className={task.status === statusKey ? "active" : undefined}
                      onClick={() =>
                        void onUpdateTask(task.id, {
                          status: statusKey,
                          blocker:
                            statusKey === "blocked"
                              ? task.blocker ?? "Blocked pending input"
                              : statusKey === "done"
                                ? null
                                : task.blocker,
                        })
                      }
                    >
                      {taskStatusMeta[statusKey].label}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DashboardView({
  title,
  snapshot,
  loading,
  serviceReady,
  onSelectAgent,
  onHire,
  onAddWork,
  onCreateProject,
  onUpdateTask,
  onUpdateProfile,
  onSignOut,
}: {
  title: string;
  snapshot: FactorySnapshot;
  loading: boolean;
  serviceReady: boolean;
  onSelectAgent: (id: string) => void;
  onHire: () => void;
  onAddWork: () => void;
  onCreateProject: () => void;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "blocker">>,
  ) => Promise<void>;
  onUpdateProfile: (patch: { name?: string; workspaceName?: string }) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const { user, projects, agents, tasks, scheduledTasks, activityEvents, agentRuns } = snapshot;
  const [nameDraft, setNameDraft] = useState(user.name);
  const [workspaceDraft, setWorkspaceDraft] = useState(user.workspaceName);
  const [profileSaved, setProfileSaved] = useState("");

  useEffect(() => {
    setNameDraft(user.name);
    setWorkspaceDraft(user.workspaceName);
  }, [user.name, user.workspaceName]);

  if (title === "Agents") {
    return (
      <div className="dashboard-page">
        <div className="view-heading row-between">
          <div>
            <p className="eyebrow">YOUR AI WORKFORCE</p>
            <h1>Agent command center</h1>
            <p>Manage your studio&apos;s coworkers, their assigned tasks, and work location.</p>
          </div>
          <button type="button" className="primary-btn" onClick={onHire} disabled={!serviceReady}>
            <Plus size={16} /> Add coworker
          </button>
        </div>
        {loading ? (
          <p className="empty-inline">Loading coworkers...</p>
        ) : agents.length === 0 ? (
          <div className="empty-card">
            <h2>No coworkers yet</h2>
            <p>Your studio is empty. Click Add coworker to create your first team member.</p>
          </div>
        ) : (
          <div className="agent-grid">
            {agents.map((a) => {
              const agentWorks = getAgentTasks(a.id, tasks);
              const primaryTask = agentWorks[0];
              const assignedCount = agentWorks.filter((t) => t.status !== "done").length;
              return (
                <button type="button" className="agent-card" key={a.id} onClick={() => onSelectAgent(a.id)}>
                  <div className={`portrait sm grid-avatar avatar-${a.avatarIndex % 5}`}>
                    {a.name
                      .split(" ")
                      .map((x) => x[0])
                      .join("")}
                  </div>
                  <span className={`status-pill ${agentStatusMeta[a.status].dot}`}>
                    <i /> {agentStatusMeta[a.status].label}
                  </span>
                  <h3>{a.name}</h3>
                  <p>
                    {a.role} · {a.environment === "Remote" ? "Remote" : "In office"}
                  </p>
                  <div className="skill-list">
                    {a.skills.slice(0, 3).map((x) => (
                      <span key={x}>{x}</span>
                    ))}
                  </div>
                  <div className="mini-progress">
                    <span>
                      {primaryTask ? primaryTask.title : "No active task"} ({assignedCount}/{a.capacity})
                    </span>
                    <b>{primaryTask ? `${primaryTask.progress}%` : "—"}</b>
                    <div className="progress">
                      <i style={{ width: `${primaryTask?.progress ?? 0}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (title === "Tasks") {
    return (
      <TaskBoard
        agents={agents}
        projects={projects}
        tasks={tasks}
        onAddWork={onAddWork}
        onUpdateTask={onUpdateTask}
        onSelectAgent={onSelectAgent}
      />
    );
  }

  if (title === "Projects") {
    return (
      <div className="dashboard-page">
        <div className="view-heading row-between">
          <div>
            <p className="eyebrow">YOUR WORKSTREAMS</p>
            <h1>Projects</h1>
            <p>Track project progress calculated directly from your coworkers&apos; tasks.</p>
          </div>
          <button type="button" className="primary-btn" onClick={onCreateProject} disabled={!serviceReady}>
            <Plus size={16} /> New project
          </button>
        </div>
        {projects.length === 0 ? (
          <div className="empty-card">
            <h2>No projects yet</h2>
            <p>Create a project to organize your coworkers&apos; tasks.</p>
          </div>
        ) : (
          <div className="summary-grid">
            {projects.map((project) => {
              const projectTasks = tasks.filter((t) => t.projectId === project.id);
              const doneTasks = projectTasks.filter((t) => t.status === "done").length;
              const pct = projectTasks.length
                ? Math.round(projectTasks.reduce((sum, t) => sum + t.progress, 0) / projectTasks.length)
                : 0;
              return (
                <div className="data-panel" key={project.id}>
                  <p className="eyebrow">{project.status.toUpperCase()}</p>
                  <h2>{project.name}</h2>
                  <p>{project.description}</p>
                  <div className="metric-main">
                    <b>{pct}%</b>
                    <span>
                      {doneTasks}/{projectTasks.length} tasks done
                    </span>
                  </div>
                  <div className="progress">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (title === "Activity") {
    return (
      <div className="dashboard-page">
        <div className="view-heading">
          <p className="eyebrow">STUDIO TIMELINE</p>
          <h1>Activity</h1>
          <p>Live events from your own coworkers, tasks, schedules, and scoped runs.</p>
        </div>
        <div className="timeline-panel">
          <ActivityFeed events={activityEvents} />
        </div>
      </div>
    );
  }

  if (title === "Settings") {
    const saveProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      setProfileSaved("");
      await onUpdateProfile({ name: nameDraft, workspaceName: workspaceDraft });
      setProfileSaved("Profile saved.");
    };

    return (
      <div className="dashboard-page">
        <div className="view-heading row-between">
          <div>
            <p className="eyebrow">ACCOUNT & STUDIO</p>
            <h1>Settings</h1>
            <p>Manage your personal studio profile and active session.</p>
          </div>
          <button type="button" className="ghost-btn" onClick={() => void onSignOut()}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
        <div className="summary-grid">
          <form className="data-panel settings-form" onSubmit={(e) => void saveProfile(e)}>
            <p className="eyebrow">PROFILE</p>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
            <label>
              Display name
              <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} required />
            </label>
            <label>
              Studio name
              <input value={workspaceDraft} onChange={(e) => setWorkspaceDraft(e.target.value)} required />
            </label>
            {profileSaved && <p className="settings-saved">{profileSaved}</p>}
            <button type="submit" className="primary-btn">
              Save preferences
            </button>
          </form>

          <div className="data-panel">
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2>Private Scope</h2>
            <p>All coworkers, tasks, and activity shown here are isolated to your account.</p>
            <div className="db-counts">
              <span>
                Coworkers: <b>{agents.length}</b>
              </span>
              <span>
                Projects: <b>{projects.length}</b>
              </span>
              <span>
                Tasks: <b>{tasks.length}</b>
              </span>
              <span>
                Scheduled follow-ups: <b>{scheduledTasks.filter((s) => !s.completed).length}</b>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const doneCount = tasks.filter((t) => t.status === "done").length;
  const activeCount = tasks.filter((t) => t.status === "running" || t.status === "queued").length;
  const blockedCount = tasks.filter((t) => t.status === "blocked").length;
  const reviewCount = tasks.filter((t) => t.status === "needs_review").length;
  const completionPct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const localAgents = agents.filter((a) => a.environment === "Local").length;
  const remoteAgents = agents.filter((a) => a.environment === "Remote").length;
  const pendingSchedules = scheduledTasks.filter((s) => !s.completed).length;

  const analyticsCards = [
    {
      label: "TASKS TRACKED",
      title: `${tasks.length} total`,
      value: `${completionPct}%`,
      sub: `${doneCount} completed`,
      desc: `${reviewCount} waiting human review`,
    },
    {
      label: "ACTIVE EXECUTION",
      title: `${activeCount} active`,
      value: String(blockedCount),
      sub: "blocked tasks",
      desc: `${pendingSchedules} scheduled follow-ups pending`,
    },
    {
      label: "WORKFORCE SPLIT",
      title: `${agents.length} coworkers`,
      value: `${localAgents}/${remoteAgents}`,
      sub: "in office / remote",
      desc: "Coworkers in your studio",
    },
    {
      label: "EXECUTION RUNS",
      title: "Scoped runs",
      value: String(agentRuns.length),
      sub: "saved runs",
      desc: `${activityEvents.length} logged studio events`,
    },
  ];

  return (
    <div className="dashboard-page">
      <div className="view-heading">
        <p className="eyebrow">REALTIME STUDIO METRICS</p>
        <h1>Analytics</h1>
        <p>Metrics computed from your own coworkers and tasks.</p>
      </div>
      <div className="summary-grid">
        {analyticsCards.map((card) => (
          <div className="data-panel" key={card.label}>
            <p className="eyebrow">{card.label}</p>
            <h2>{card.title}</h2>
            <p>{card.desc}</p>
            <div className="metric-main">
              <b>{card.value}</b>
              <span>{card.sub}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
