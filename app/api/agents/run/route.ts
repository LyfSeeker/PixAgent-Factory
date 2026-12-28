import OpenAI from "openai";
import { apiErrorResponse, requireAuthUser } from "../../../../lib/api-utils";
import { getAgent, getTask, recordAgentRun, startTask } from "../../../../lib/factory-store";

export const runtime = "nodejs";

type AgentTaskPayload = {
  taskId?: unknown;
  agentId?: unknown;
  agentName?: unknown;
  role?: unknown;
  task?: unknown;
  skills?: unknown;
  tools?: unknown;
};

function text(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if ("response" in auth) return auth.response;

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "Task runner is not enabled for this workspace." }, { status: 503 });
  }

  let body: AgentTaskPayload;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON task payload." }, { status: 400 });
  }

  try {
    const storedTask = await getTask(text(body.taskId, 100), auth.user.id);
    const storedAgent = await getAgent(storedTask?.agentId ?? text(body.agentId, 100), auth.user.id);
    if (!storedAgent) {
      return Response.json({ error: "Coworker not found in your workspace." }, { status: 404 });
    }

    const agentId = storedAgent.id;
    const agentName = storedAgent.name;
    const role = storedAgent.role;
    const task = storedTask?.description ?? text(body.task, 4_000);
    const skills = storedAgent.skills;
    const tools = storedAgent.tools;

    if (!task) {
      return Response.json({ error: "A scoped task description is required." }, { status: 400 });
    }

    if (storedTask) {
      await startTask(storedTask.id, auth.user.id);
    }

    const model = process.env.OPENAI_MODEL ?? "gpt-5.6-luna";
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model,
      store: false,
      instructions: [
        "You are one worker in PixAgent Factory, a software studio.",
        "Work only on the task below. Do not invent dependencies, claim to have executed tools, or make decisions outside the stated scope.",
        "Return a compact progress report with: proposed work, evidence to produce, blocker (or none), and next decision.",
      ].join(" "),
      input: `Worker: ${agentName}\nRole: ${role}\nAllowed skills: ${skills.join(", ") || "None listed"}\nAllowed tools: ${tools.join(", ") || "None listed"}\n\nScoped task:\n${task}`,
    });

    await recordAgentRun(auth.user.id, {
      taskId: storedTask?.id ?? null,
      agentId,
      agentName,
      model,
      status: "succeeded",
      output: response.output_text,
    });

    return Response.json({
      agentId,
      taskId: storedTask?.id,
      output: response.output_text,
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to run scoped agent task.");
  }
}
