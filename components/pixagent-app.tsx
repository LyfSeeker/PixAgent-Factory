"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Bot, ChevronRight, CircleHelp, ClipboardList, Code2, FolderKanban, LayoutDashboard, Menu, Plus, Settings, Sparkles, Users, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Status = "working" | "waiting" | "approval" | "blocked" | "idle" | "complete";
type Agent = { id: string; name: string; role: string; skills: string[]; tools: string[]; environment: "Local" | "Remote"; status: Status; task: string; progress: number; color: string; queue: number; spot: string };
type ScheduledTask = { id: string; agentId: string; title: string; dueAt: string; completed: boolean };

const seedAgents: Agent[] = [
  { id: "maya", name: "Maya Park", role: "Frontend Engineer", skills: ["React", "Next.js", "TypeScript"], tools: ["UI editor", "Browser", "Component tests"], environment: "Local", status: "working", task: "Build event dashboard", progress: 68, color: "#f18955", queue: 2, spot: "desk-a" },
  { id: "alex", name: "Alex Rivera", role: "Backend Engineer", skills: ["Node.js", "PostgreSQL", "APIs"], tools: ["Database", "API client", "Terminal"], environment: "Remote", status: "working", task: "Create events API", progress: 81, color: "#5ea8e5", queue: 1, spot: "desk-b" },
  { id: "leo", name: "Leo Bennett", role: "UI / UX Engineer", skills: ["Design systems", "Tailwind", "UX"], tools: ["Figma", "Visual checks", "Tokens"], environment: "Local", status: "complete", task: "Design component system", progress: 100, color: "#b987df", queue: 0, spot: "desk-c" },
  { id: "sara", name: "Sara Okafor", role: "QA Engineer", skills: ["Playwright", "Testing", "Debugging"], tools: ["Playwright", "Test runner", "Trace viewer"], environment: "Remote", status: "blocked", task: "Verify registration flow", progress: 32, color: "#efb557", queue: 2, spot: "desk-d" },
  { id: "max", name: "Max Chen", role: "Code Reviewer", skills: ["Architecture", "Security", "Review"], tools: ["Diff viewer", "Policy gates", "CI evidence"], environment: "Local", status: "approval", task: "Approve deployment plan", progress: 92, color: "#62c9a1", queue: 1, spot: "desk-e" },
];

const taskContracts = [
  { title: "Define event API contract", owner: "Alex Rivera", status: "in progress", blocker: "None", evidence: "OpenAPI schema + contract tests", decision: "Publish v1 contract", environment: "Remote", progress: 81 },
  { title: "Build event dashboard", owner: "Maya Park", status: "in progress", blocker: "Waiting for API schema v1", evidence: "Responsive page + visual test", decision: "Confirm empty-state copy", environment: "Local", progress: 68 },
  { title: "Verify registration flow", owner: "Sara Okafor", status: "blocked", blocker: "API returns 409 without error code", evidence: "Playwright trace + failing spec", decision: "Alex to classify conflict response", environment: "Remote", progress: 32 },
  { title: "Review deployment plan", owner: "Max Chen", status: "review", blocker: "Human approval required", evidence: "Security checklist + CI green", decision: "Approve staged deployment", environment: "Local", progress: 92 },
];

const agentChecklists: Record<string, string[]> = {
  maya: ["Map dashboard states", "Build responsive event cards", "Capture visual evidence"],
  alex: ["Define request schema", "Implement event endpoints", "Publish contract evidence"],
  leo: ["Audit interface patterns", "Refine component tokens", "Hand off design notes"],
  sara: ["Reproduce registration issue", "Run trace against API", "Verify the final fix"],
  max: ["Review deployment plan", "Check CI evidence", "Approve release gate"],
};

const nav = [
  { label: "Studio", href: "/workspace", icon: LayoutDashboard }, { label: "Agents", href: "/agents", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderKanban }, { label: "Tasks", href: "/tasks", icon: ClipboardList },
  { label: "Activity", href: "/activity", icon: Bell }, { label: "Analytics", href: "/analytics", icon: Code2 },
];

type RosterFilter = "all" | "Local" | "Remote";

const rosterTabs: ReadonlyArray<{ id: RosterFilter; label: string; heading: string }> = [
  { id: "all", label: "All", heading: "Everyone" },
  { id: "Local", label: "In office", heading: "In office" },
  { id: "Remote", label: "Remote", heading: "Remote" },
];

const statusMeta: Record<Status, { label: string; dot: string }> = {
  working: { label: "Working", dot: "green" }, waiting: { label: "Waiting", dot: "amber" }, approval: { label: "Needs approval", dot: "blue" }, blocked: { label: "Blocked", dot: "red" }, idle: { label: "Idle", dot: "gray" }, complete: { label: "Completed", dot: "green" },
};

export function PixAgentApp() {
  const pathname = usePathname(); const router = useRouter(); const searchParams = useSearchParams();
  const selectedFromUrl = searchParams.get("agent") ?? ""; const boardFromUrl = searchParams.get("board") === "1";
  const [agents, setAgents] = useState(seedAgents); const [selectedId, setSelectedId] = useState(selectedFromUrl);
  const [showHire, setShowHire] = useState(false); const [showSchedule, setShowSchedule] = useState(false); const [showBoard, setShowBoard] = useState(boardFromUrl); const [demoStep, setDemoStep] = useState(0); const [notice, setNotice] = useState("Review required");
  const [now, setNow] = useState<Date>(() => new Date()); const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const selected = agents.find(a => a.id === selectedId) ?? agents[0];
  const active = nav.find(n => n.href === pathname)?.label ?? "Studio";
  const metrics = useMemo(() => ({ done: agents.filter(a => a.status === "complete").length + 8, work: agents.filter(a => a.status === "working").length + 2, blockers: agents.filter(a => a.status === "blocked").length }), [agents]);
  const nextSchedule = useMemo(() => scheduledTasks.filter(task => !task.completed).sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0], [scheduledTasks]);
  const navigate = (href: string) => router.push(href);
  const updateName = (name: string) => setAgents(old => old.map(a => a.id === selected.id ? { ...a, name } : a));
  const updateTask = (task: string) => setAgents(old => old.map(a => a.id === selected.id ? { ...a, task, status: task.trim() ? "working" : "idle" } : a));
  useEffect(() => { setSelectedId(selectedFromUrl); setShowBoard(boardFromUrl); }, [selectedFromUrl, boardFromUrl]);
  useEffect(() => { setNow(new Date()); const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (!now) return;
    const due = scheduledTasks.filter(task => !task.completed && new Date(task.dueAt).getTime() <= now.getTime());
    if (!due.length) return;
    setScheduledTasks(old => old.map(task => due.some(item => item.id === task.id) ? { ...task, completed: true } : task));
    setAgents(old => old.map(agent => due.some(task => task.agentId === agent.id) ? { ...agent, status: "complete", progress: 100, task: due.find(task => task.agentId === agent.id)?.title ?? agent.task, queue: Math.max(0, agent.queue - 1) } : agent));
    const finished = due[0]; const owner = agents.find(agent => agent.id === finished.agentId);
    setNotice(`${owner?.name ?? "Coworker"} completed scheduled task: ${finished.title}`);
  }, [now, scheduledTasks, agents]);
  const scheduleTask = ({ title, agentId, dueAt }: Omit<ScheduledTask, "id" | "completed">) => {
    setScheduledTasks(old => [...old, { id: `schedule-${Date.now()}`, title, agentId, dueAt, completed: false }]);
    const agent = agents.find(item => item.id === agentId);
    setAgents(old => old.map(item => item.id === agentId ? { ...item, status: "waiting", task: title, queue: Math.max(1, item.queue) } : item));
    setNotice(`${agent?.name ?? "Coworker"} scheduled for ${new Date(dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
  };
  const completeScheduledTask = (id: string) => {
    const task = scheduledTasks.find(item => item.id === id); if (!task || task.completed) return;
    const owner = agents.find(agent => agent.id === task.agentId);
    setScheduledTasks(old => old.map(item => item.id === id ? { ...item, completed: true } : item));
    setAgents(old => old.map(agent => agent.id === task.agentId ? { ...agent, status: "complete", progress: 100, task: task.title, queue: Math.max(0, agent.queue - 1) } : agent));
    setNotice(`${owner?.name ?? "Coworker"} marked ${task.title} complete.`);
  };
  const runDemo = async () => { const worker = agents.find(a => a.id === "maya") ?? agents[0]; setNotice(`${worker.name} is working on a scoped task…`); try { const result = await fetch("/api/agents/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: "task-dashboard", agentId: worker.id, agentName: worker.name, role: worker.role, task: worker.task, skills: worker.skills, tools: worker.tools }) }); const payload = await result.json() as { output?: string; error?: string }; if (!result.ok) throw new Error(payload.error ?? "The task runner could not start."); setDemoStep(s => (s + 1) % 4); setAgents(old => old.map(a => a.id === worker.id ? { ...a, progress: Math.min(a.progress + 4, 99), status: "working" } : a)); setNotice(`${worker.name}: ${(payload.output ?? "Task response received.").replace(/\s+/g, " ").slice(0, 150)}`); } catch (error) { setNotice(error instanceof Error ? error.message : "The task runner could not start."); } };

  return <main className={`app-shell ${active === "Studio" ? "studio-mode" : ""}`}>
    <aside className="rail">
      <a className="brand" onClick={() => navigate("/workspace")}><span className="factory-sigil" aria-hidden="true"/><span className="factory-wordmark">PIXAGENT</span></a>
      <div className="nav-stack">{nav.map(item => <button key={item.label} onClick={() => navigate(item.href)} className={`nav-item ${active === item.label ? "active" : ""}`}><item.icon size={19}/><span>{item.label}</span></button>)}</div>
      <button className="nav-item rail-bottom" onClick={() => navigate("/settings")}><Settings size={19}/><span>Settings</span></button>
    </aside>
    <section className="workspace">
      <header className="topbar"><div className="crumb"><span className="pulse-dot"/> <span>Northstar workspace</span><ChevronRight size={15}/><strong>{active}</strong></div><div className="top-actions"><button className="icon-button"><CircleHelp size={18}/></button><button className="notification"><Bell size={18}/><i/></button><div className="user-avatar">LK</div></div></header>
      {active === "Studio" ? <ReferenceStudio agents={agents} scheduledTasks={scheduledTasks} now={now} nextSchedule={nextSchedule} onSelect={setSelectedId} onHire={() => setShowHire(true)} onSchedule={() => setShowSchedule(true)} onOpenBoard={() => setShowBoard(true)} onDemo={runDemo} demoStep={demoStep} notice={notice} onNavigate={navigate}/> : <DashboardView title={active} agents={agents} metrics={metrics} onSelect={setSelectedId} onNavigate={navigate}/>}
    </section>
    {active === "Studio" && selectedId && <AgentDrawer agent={selected} scheduledTasks={scheduledTasks} onClose={() => setSelectedId("")} onName={updateName} onTask={updateTask} notice={notice}/>}
    {showHire && <HireModal onClose={() => setShowHire(false)} onHire={(agent) => { setAgents(a => [...a, agent]); setSelectedId(agent.id); setShowHire(false); }}/>} 
    {showSchedule && <ScheduleModal agents={agents} onClose={() => setShowSchedule(false)} onSchedule={(task) => { scheduleTask(task); setShowSchedule(false); }}/>}
    {showBoard && <StudioBoardModal agents={agents} scheduledTasks={scheduledTasks} onClose={() => setShowBoard(false)} onSelect={(id) => { setSelectedId(id); setShowBoard(false); }} onSchedule={() => { setShowBoard(false); setShowSchedule(true); }} onComplete={completeScheduledTask}/>}
  </main>;
}

function ReferenceStudio({ agents, scheduledTasks, now, nextSchedule, onSelect, onHire, onSchedule, onOpenBoard, onDemo, demoStep, notice, onNavigate }: { agents: Agent[]; scheduledTasks: ScheduledTask[]; now: Date; nextSchedule?: ScheduledTask; onSelect: (id: string) => void; onHire: () => void; onSchedule: () => void; onOpenBoard: () => void; onDemo: () => void; demoStep: number; notice: string; onNavigate: (url:string) => void }) {
  const [catMood, setCatMood] = useState("Pet cat");
  const [roamStep, setRoamStep] = useState(-1);
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>("all");
  useEffect(() => { const firstWalk = window.setTimeout(() => setRoamStep(0), 4200); const loop = window.setInterval(() => setRoamStep(step => step + 1), 9000); return () => { window.clearTimeout(firstWalk); window.clearInterval(loop); }; }, []);
  const roamerIndex = roamStep >= 0 ? roamStep % agents.length : -1;
  const roamer = roamerIndex >= 0 ? agents[roamerIndex] : undefined;
  const activeTab = rosterTabs.find(tab => tab.id === rosterFilter) ?? rosterTabs[0];
  const visibleRoster = useMemo(
    () =>
      agents
        .map((agent, index) => ({ agent, index }))
        .filter(({ agent }) => rosterFilter === "all" || agent.environment === rosterFilter),
    [agents, rosterFilter],
  );
  return <div className="reference-studio">
    <section className="pixel-office">
      <div className="pixel-titlebar"><span className="tiny-grid">▦</span><b>PIXAGENT FACTORY</b><span>Northstar Studio</span><div><button onClick={onHire}>+ hire</button><button onClick={onDemo}>{demoStep ? "advance" : "demo"}</button></div></div>
      <div className="office-room">
        <div className="office-window"><span className="building one"/><span className="building two"/><span className="building three"/><i/></div>
        <div className="live-clock" suppressHydrationWarning aria-label={`Current local time ${now.toLocaleTimeString()}`}><span>LIVE LOCAL TIME</span><b suppressHydrationWarning>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</b><time suppressHydrationWarning>{now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</time><small>{nextSchedule ? `NEXT · ${new Date(nextSchedule.dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "NO JOBS SCHEDULED"}</small></div>
        <div className="bookcase"><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="picture">✦</div><div className="clock">◷</div>
        <div className="retro-board"><b>SPRINT 04</b><span>ship the student events flow</span><i/><i/><i/><i/></div><div className="hanging-shelf"><i/><i/><i/><i/></div><div className="filing-cabinet"><i/><i/><i/><i/></div>
        <section className="studio-task-board" aria-label="Today's task board"><header><span>▦ TODAY'S BOARD</span><b>{scheduledTasks.filter(task => !task.completed).length || agents.filter(agent => agent.status === "working").length} ACTIVE</b></header><div>{agents.slice(0, 3).map(agent => <a className="board-task-link" href={`/workspace?agent=${agent.id}`} key={agent.id} onClick={() => onSelect(agent.id)}><i className={statusMeta[agent.status].dot}/><span>{agent.task}</span><small>{agent.name.split(" ")[0]} · {statusMeta[agent.status].label}</small></a>)}</div><footer><a href="/workspace?board=1" onClick={onOpenBoard}>OPEN TASK QUEUE →</a></footer></section>
        <div className="office-plant plant-left">♣</div><div className="office-plant plant-top">♣</div><div className="office-plant plant-right">♣</div><div className="office-plant plant-bottom">♣</div>
        <div className="office-rug rug-blue"/><div className="office-rug rug-green"/><div className="office-rug rug-rose"/><div className="sleepy-cat">⌁</div><div className="coffee-station">☕<i/><i/></div>
        {agents.map((agent, index) => <a className={`retro-desk ${agent.spot} ${index === roamerIndex ? "worker-away" : ""}`} key={agent.id} href={`/workspace?agent=${agent.id}`} onClick={() => onSelect(agent.id)} onPointerDown={() => onSelect(agent.id)} aria-label={`Open ${agent.name}'s profile`}><div className="retro-monitor"><i/><span/></div><div className="retro-lamp"/><div className="retro-mug">☕</div><div className="retro-keyboard"/><span className={`seated-sprite worker-${index % 5}`} aria-hidden="true"/></a>)}
        {roamer && <div className={`office-roamer route-${roamerIndex} worker-${roamerIndex}`} key={`walk-${roamStep}`} aria-label={`${roamer.name} is walking through the office and returning to their desk`} style={{ "--roamer-hair": roamer.color } as React.CSSProperties}><i/><b/></div>}
        <button className="cat-action" onClick={() => setCatMood(catMood === "Pet cat" ? "Feed cat" : catMood === "Feed cat" ? "Purring!" : "Pet cat")}><span>🐾</span>{catMood}</button>
      </div>
      <footer className="pixel-footer"><span>▣ inbox <b>1</b></span><strong>Company Studio</strong><span>● all systems synced</span></footer>
    </section>
    <aside className="coworker-panel"><div className="panel-chrome"><Users size={19}/><span/><i/><i/><b>▣</b></div><div className="cream-panel"><p className="cream-eyebrow">YOUR COWORKERS</p><div className="roster-title"><h1>{activeTab.heading}</h1><b>{visibleRoster.length}</b></div><div className="roster-tabs" role="group" aria-label="Filter coworkers by location">{rosterTabs.map(tab => <button type="button" key={tab.id} className={rosterFilter === tab.id ? "selected" : undefined} aria-pressed={rosterFilter === tab.id} onClick={() => setRosterFilter(tab.id)}>{tab.label}</button>)}</div><div className="roster-list">{visibleRoster.map(({ agent, index }) => <a className="roster-agent" key={agent.id} href={`/workspace?agent=${agent.id}`} onClick={() => onSelect(agent.id)}><div className={`roster-avatar avatar-${index % 5}`}><span>{agent.name.split(" ").map(x=>x[0]).join("")}</span></div><div><b>{agent.name}</b><p>{agent.status === "idle" ? "Available for assignment" : agent.task}</p><small><i className={statusMeta[agent.status].dot}/> {agent.environment === "Remote" ? "Remote" : "In office"} · {statusMeta[agent.status].label}</small></div><ChevronRight size={17}/></a>)}</div><div className="roster-actions"><button className="roster-hire" onClick={onHire}><Plus size={15}/> Add coworker</button><button className="roster-schedule" onClick={onSchedule}>◷ Schedule task</button></div></div><div className="pixel-notice">{notice}</div></aside>
  </div>;
}

function Studio({ agents, selected, onSelect, onHire, onDemo, demoStep, metrics, notice, onNavigate }: { agents: Agent[]; selected: Agent; onSelect: (id: string) => void; onHire: () => void; onDemo: () => void; demoStep: number; metrics: {done:number;work:number;blockers:number}; notice:string; onNavigate:(url:string)=>void }) {
  return <div className="studio-page"><section className="studio-heading"><div><p className="eyebrow">AI SOFTWARE STUDIO</p><h1>Good morning, Lyf <span>✦</span></h1><p className="subtle">Your agents are making steady progress on Student Events.</p></div><div className="heading-actions"><button className="ghost-btn" onClick={onHire}><Plus size={17}/> Hire agent</button><button className="primary-btn" onClick={onDemo}><Sparkles size={17}/>{demoStep ? "Advance demo" : "Run demo project"}</button></div></section>
    <section className="office-wrap"><div className="office-toolbar"><div><span className="live-indicator">LIVE</span><b>Company studio</b><span className="office-sub">5 agents online</span></div><button className="minimap"><Menu size={15}/> Office map</button></div>
      <div className="office-scene">
        <div className="window"><div className="city"/><span className="sun"/></div><div className="shelf"><i/><i/><i/><i/></div><div className="whiteboard"><span>SPRINT 04</span><b>Ship event flow</b><i/><i/></div><div className="server"><i/><i/><i/><i/><i/></div><div className="plant p1">♣</div><div className="plant p2">♣</div><div className="plant p3">♣</div><div className="rug rug1"/><div className="rug rug2"/><div className="cat">⌁</div>
        {agents.map((agent, idx) => <button key={agent.id} className={`desk ${agent.spot} ${selected.id === agent.id ? "desk-selected" : ""}`} onClick={() => onSelect(agent.id)}><div className="screen"><span/></div><div className="desk-lamp"/><div className="keyboard"/><div className="person" style={{ "--hair": agent.color } as React.CSSProperties}><i className="head"/><i className="body"/></div>{agent.status === "blocked" && <b className="agent-badge danger">!</b>}{agent.status === "approval" && <b className="agent-badge approve">?</b>}{agent.status === "complete" && <b className="agent-badge done">✓</b>}<span className="agent-label">{agent.name.split(" ")[0]} <em className={statusMeta[agent.status].dot}/></span></button>)}
        <button className="manager-desk" onClick={() => onNavigate("/projects")}><Bot size={25}/><span>ORCHESTRATOR</span><small>Click to see plan</small></button>
      </div>
      <div className="office-footer"><span>● Studio online</span><span>🌤 21°</span><span>Tue, 19 Sep</span></div>
    </section>
    <section className="below-office"><div className="project-strip"><div className="project-icon">SE</div><div><p className="eyebrow">ACTIVE PROJECT</p><h3>Student Event Management Platform</h3><p>12 of 14 tasks complete · Target: today</p></div><div className="project-progress"><div><span>86% complete</span><b>12/14</b></div><div className="progress"><i style={{width:"86%"}}/></div></div><button onClick={() => onNavigate("/tasks")} className="open-btn">Open board <ChevronRight size={16}/></button></div>
      <div className="bottom-grid"><div className="activity-card"><div className="card-title"><div><p className="eyebrow">LIVE SIGNALS</p><h3>Agent activity</h3></div><button onClick={() => onNavigate("/activity")}>View all</button></div><Activity notice={notice}/></div><div className="metrics-card"><p className="eyebrow">PROJECT PULSE</p><div className="metric-main"><b>86%</b><span>on track</span></div><div className="metric-row"><span>In progress <b>{metrics.work}</b></span><span>Blocked <b className="red-text">{metrics.blockers}</b></span><span>Done <b>{metrics.done}</b></span></div><button className="approval-alert"><span>✦</span><div><b>Decision needed</b><small>Approve deployment policy</small></div><ChevronRight size={17}/></button></div></div>
    </section>
  </div>;
}

function Activity({ notice }: {notice:string}) { const lines = [["10:48", "Alex", "published the event API contract", "green"], ["10:49", "Maya", "started API integration", "green"], ["10:52", "Sara", "is blocked by registration edge case", "red"], ["10:55", "Max", notice.toLowerCase(), "blue"]]; return <div className="activity-list">{lines.map((l, i) => <div className="activity" key={i}><time>{l[0]}</time><i className={`activity-dot ${l[3]}`}/><p><b>{l[1]}</b> {l[2]}</p></div>)}</div> }

function AgentDrawer({ agent, scheduledTasks, onClose, onName, onTask, notice }: {agent:Agent;scheduledTasks:ScheduledTask[];onClose:()=>void;onName:(name:string)=>void;onTask:(task:string)=>void;notice:string}) {
  const [editingName, setEditingName] = useState(false); const [editingTask, setEditingTask] = useState(false);
  const contract = taskContracts.find(task => task.owner === agent.name);
  const checklist = agentChecklists[agent.id] ?? ["Review task brief", "Complete scoped work", "Share evidence for review"];
  const followUps = scheduledTasks.filter(task => task.agentId === agent.id).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return <aside className="agent-drawer"><div className="drawer-top"><span><Users size={16}/> COWORKER DOSSIER</span><a className="drawer-close" href="/workspace" onClick={onClose} aria-label="Close coworker dossier"><X size={19}/></a></div><div className="agent-hero"><div className="portrait" style={{background:agent.color}}>{agent.name.split(" ").map(x=>x[0]).join("")}</div><div>{editingName ? <input autoFocus className="name-input" value={agent.name} onChange={event=>onName(event.target.value)} onBlur={()=>setEditingName(false)} onKeyDown={event=> event.key === "Enter" && setEditingName(false)}/> : <h2 onClick={()=>setEditingName(true)} title="Edit coworker name">{agent.name} <small>✎</small></h2>}<p>{agent.role}</p><span className={`status-pill ${statusMeta[agent.status].dot}`}><i/> {statusMeta[agent.status].label}</span></div></div><div className="drawer-section"><p className="section-label">CURRENT ASSIGNMENT</p><div className="assignment"><div>{editingTask ? <input autoFocus className="task-input" value={agent.task} onChange={event=>onTask(event.target.value)} onBlur={()=>setEditingTask(false)} onKeyDown={event=> event.key === "Enter" && setEditingTask(false)}/> : <button className="assignment-edit" onClick={()=>setEditingTask(true)} title="Assign or edit task"><b>{agent.task || "Assign a task"}</b><span>{agent.progress}% complete · click to edit</span></button>}</div><button className="assignment-arrow" onClick={()=>setEditingTask(true)} aria-label="Edit task"><ChevronRight size={18}/></button></div><div className="progress agent-progress"><i style={{width:`${agent.progress}%`}}/></div></div><div className="drawer-section"><p className="section-label">WORK PLAN</p><ol className="task-checklist">{checklist.map((item, index) => <li className={index === 0 && agent.progress > 20 ? "complete" : index === 1 && agent.status === "working" ? "active" : ""} key={item}><i>{index === 0 && agent.progress > 20 ? "✓" : index + 1}</i><span>{item}</span></li>)}</ol></div>{contract && <div className="drawer-section task-context"><p className="section-label">HANDOFF CONTEXT</p><div><span>BLOCKER</span><b>{contract.blocker}</b></div><div><span>PROOF NEEDED</span><b>{contract.evidence}</b></div><div><span>NEXT DECISION</span><b>{contract.decision}</b></div></div>}<div className="drawer-section"><p className="section-label">SCHEDULED FOLLOW-UPS</p>{followUps.length ? <div className="drawer-followups">{followUps.map(task => <div key={task.id} className={task.completed ? "complete" : ""}><b>{task.title}</b><span>{task.completed ? "Completed" : new Date(task.dueAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span></div>)}</div> : <p className="drawer-empty">No timed follow-ups. This coworker is ready for the next handoff.</p>}</div><div className="drawer-section"><p className="section-label">CAPACITY</p><div className="capacity"><div><span>Active work</span><b>{agent.queue} / 3 tasks</b></div><div className="capacity-bars"><i/><i className="filled"/><i className="filled"/></div></div></div><div className="drawer-section"><p className="section-label">SCOPED TOOLS · {agent.environment}</p><div className="skill-list">{agent.tools.map(tool=><span key={tool}>{tool}</span>)}</div></div><div className="drawer-section"><p className="section-label">RECENT SIGNAL</p><div className="signal-note">{notice}</div></div><button className="drawer-cta"><ClipboardList size={17}/> Task history is being tracked</button></aside>
}

function HireModal({onClose,onHire}:{onClose:()=>void;onHire:(agent:Agent)=>void}) { const [name,setName]=useState(""); const [role,setRole]=useState("Full-stack Engineer"); return <div className="modal-backdrop"><div className="hire-modal"><button className="modal-close" onClick={onClose}><X size={19}/></button><span className="modal-icon"><Bot size={23}/></span><p className="eyebrow">EXPAND YOUR CREW</p><h2>Hire an AI coworker</h2><p className="subtle">Give them a name and choose the specialization for your studio.</p><label>Agent name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Nia Patel" autoFocus/></label><label>Primary role<select value={role} onChange={e=>setRole(e.target.value)}><option>Full-stack Engineer</option><option>Product Designer</option><option>DevOps Engineer</option><option>Data Engineer</option></select></label><button className="primary-btn wide" disabled={!name.trim()} onClick={()=>onHire({id:`agent-${Date.now()}`,name:name.trim(),role,skills:["TypeScript","Problem solving","Collaboration"],tools:["Scoped editor","Terminal","Test runner"],environment:"Local",status:"idle",task:"Available for assignment",progress:0,color:"#e9809c",queue:0,spot:"desk-e"})}>Hire {name || "agent"}</button></div></div> }

function ScheduleModal({ agents, onClose, onSchedule }: { agents: Agent[]; onClose: () => void; onSchedule: (task: Omit<ScheduledTask, "id" | "completed">) => void }) {
  const defaultTime = new Date(Date.now() + 5 * 60_000).toISOString().slice(0, 16);
  const [title, setTitle] = useState("Review scheduled build"); const [agentId, setAgentId] = useState(agents[0]?.id ?? ""); const [dueAt, setDueAt] = useState(defaultTime);
  return <div className="modal-backdrop"><div className="hire-modal schedule-modal"><button className="modal-close" onClick={onClose}><X size={19}/></button><span className="modal-icon">◷</span><p className="eyebrow">TIME-BOXED WORK</p><h2>Schedule a task</h2><p className="subtle">The office clock will complete this scoped task at the selected local time.</p><label>Task title<input value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Review test evidence" autoFocus/></label><label>Task owner<select value={agentId} onChange={event => setAgentId(event.target.value)}>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name} · {agent.role}</option>)}</select></label><label>Complete at<input type="datetime-local" value={dueAt} min={new Date().toISOString().slice(0, 16)} onChange={event => setDueAt(event.target.value)}/></label><button className="primary-btn wide" disabled={!title.trim() || !agentId || !dueAt} onClick={() => onSchedule({ title: title.trim(), agentId, dueAt: new Date(dueAt).toISOString() })}>Schedule task →</button></div></div>
}

function StudioBoardModal({ agents, scheduledTasks, onClose, onSelect, onSchedule, onComplete }: { agents: Agent[]; scheduledTasks: ScheduledTask[]; onClose: () => void; onSelect: (id: string) => void; onSchedule: () => void; onComplete: (id: string) => void }) {
  const pending = scheduledTasks.filter(task => !task.completed).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const completed = scheduledTasks.filter(task => task.completed).slice(-3).reverse();
  return <div className="modal-backdrop"><section className="studio-board-modal"><header><div><p className="eyebrow">LIVE OFFICE QUEUE</p><h2>Today's Board</h2></div><button className="modal-close" onClick={onClose}><X size={20}/></button></header><div className="board-summary"><span><b>{pending.length}</b> scheduled</span><span><b>{agents.filter(agent => agent.status === "working").length}</b> building</span><span><b>{agents.filter(agent => agent.status === "blocked").length}</b> blocked</span></div><div className="board-columns"><section><div className="board-column-title"><span>NOW</span><b>{agents.length}</b></div>{agents.map(agent => <button className="board-agent" key={agent.id} onClick={() => onSelect(agent.id)}><i className={statusMeta[agent.status].dot}/><div><b>{agent.task}</b><small>{agent.name} · {statusMeta[agent.status].label}</small></div><ChevronRight size={15}/></button>)}</section><section><div className="board-column-title"><span>SCHEDULED</span><b>{pending.length}</b></div>{pending.length ? pending.map(task => { const owner = agents.find(agent => agent.id === task.agentId); return <article className="scheduled-card" key={task.id}><div><b>{task.title}</b><small>{owner?.name ?? "Unassigned"} · {new Date(task.dueAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}</small></div><button onClick={() => onComplete(task.id)}>Done</button></article>; }) : <p className="board-empty">No timed work yet. Schedule the next handoff.</p>}</section></div>{completed.length > 0 && <div className="board-complete"><span>RECENTLY COMPLETED</span>{completed.map(task => <b key={task.id}>✓ {task.title}</b>)}</div>}<footer><button className="board-cancel" onClick={onClose}>Return to studio</button><button className="board-schedule" onClick={onSchedule}>+ Schedule task</button></footer></section></div>;
}

function TaskBoard() { return <div className="task-contract-page"><div className="contract-heading"><p className="eyebrow">OBSERVABLE EXECUTION</p><h1>Scoped work queue</h1><p>Every task declares one owner, bounded tools, its current blocker, required evidence and the next human decision.</p></div><div className="contract-rules"><span>1 owner / task</span><span>Scoped tool capability</span><span>Evidence before hand-off</span><span>Human gates are explicit</span></div><div className="contract-list">{taskContracts.map(task => <article className={`contract-card ${task.status.replace(" ", "-")}`} key={task.title}><header><div><span className="contract-status">{task.status}</span><h2>{task.title}</h2></div><b>{task.progress}%</b></header><div className="contract-meta"><span><i>OWNER</i>{task.owner}</span><span><i>RUNNER</i>{task.environment}</span><span className={task.blocker === "None" ? "clear" : "blocked"}><i>BLOCKER</i>{task.blocker}</span></div><div className="contract-proof"><div><i>REQUIRED EVIDENCE</i><b>{task.evidence}</b></div><div><i>NEXT DECISION</i><b>{task.decision}</b></div></div><div className="contract-progress"><i style={{width:`${task.progress}%`}}/></div></article>)}</div></div> }

function DashboardView({title,agents,metrics,onSelect,onNavigate}:{title:string;agents:Agent[];metrics:{done:number;work:number;blockers:number};onSelect:(x:string)=>void;onNavigate:(x:string)=>void}) { if(title === "Agents") return <div className="dashboard-page"><div className="view-heading"><p className="eyebrow">YOUR AI WORKFORCE</p><h1>Agent command center</h1><p>Manage capacity, skills and execution state across your studio.</p></div><div className="agent-grid">{agents.map((a,index)=><button className="agent-card" key={a.id} onClick={()=>{onSelect(a.id);onNavigate("/workspace")}}><div className={`portrait sm grid-avatar avatar-${index % 5}`}>{a.name.split(" ").map(x=>x[0]).join("")}</div><span className={`status-pill ${statusMeta[a.status].dot}`}><i/> {statusMeta[ a.status].label}</span><h3>{a.name}</h3><p>{a.role}</p><div className="skill-list">{a.skills.slice(0,2).map(x=><span key={x}>{x}</span>)}</div><div className="mini-progress"><span>{a.task}</span><b>{a.progress}%</b><div className="progress"><i style={{width:`${a.progress}%`}}/></div></div></button>)}</div></div>;
  if(title === "Tasks") return <TaskBoard />;
  const cards = title === "Tasks" ? ["Backlog", "Ready", "In progress", "Waiting", "Blocked", "Review", "Done"] : title === "Analytics" ? ["14 tasks", `${metrics.done} completed`, `${metrics.work} active`, `${metrics.blockers} blocked`] : ["Student Event Management", "Developer portal refresh", "API reliability sprint"];
  return <div className="dashboard-page"><div className="view-heading"><p className="eyebrow">NORTHSTAR WORKSPACE</p><h1>{title === "Tasks" ? "Factory task board" : title}</h1><p>{title === "Tasks" ? "Every task, owner and dependency in one observable flow." : "An original control surface for your AI software factory."}</p></div>{title === "Activity" ? <div className="timeline-panel"><Activity notice="requested review for deployment policy"/><Activity notice="completed component specifications"/></div> : <div className={title === "Tasks" ? "task-columns" : "summary-grid"}>{cards.map((x,i)=><div className="data-panel" key={x}><p className="eyebrow">{title === "Tasks" ? x.toUpperCase() : "PROJECT SIGNAL"}</p><h2>{x}</h2><p>{title === "Tasks" ? (i===2 ? "Build API integration · Maya Park" : i===4 ? "Registration edge case · Sara" : "No tasks waiting") : "Live studio data will appear here in the connected production version."}</p>{title === "Analytics" && <div className="metric-main"><b>{["86%","12","37","1"][i]}</b><span>{["delivery health","tasks shipped","agent actions","open issue"][i]}</span></div>}</div>)}</div>}</div> }
