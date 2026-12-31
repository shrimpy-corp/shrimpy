import type { AgentChange, ModelRef } from "@earendil-works/pi-durable";
import type { Effort } from "../../contracts/agent/index.ts";
import type { SessionRecord } from "./documents.durable.ts";

/**
 * What the home says every session of the agent is configured with, apart from
 * a model or an effort of the session's own. Its model changes only when a
 * reading of the home finds another. Whoever makes a session reads it then, so a
 * session made after that starts with the new model.
 */
export interface SessionDefaults {
  /** The model of the threads that have none of their own. */
  readonly model: ModelRef;
  /** The directory a session's tools work in. */
  readonly cwd: string;
  /** The effort of the threads that have none of their own. */
  readonly effort: Effort;
}

/** The effort of an agent whose `agent.json` names none, the same as Pi's coding agent. Pi's engine defaults to `off`. */
export const DEFAULT_EFFORT: Effort = "medium";

/** What Pi is told to run a session on `defaults`, with the thread's own model and effort if it has them. */
export const sessionAgent = (defaults: SessionDefaults, own: Pick<SessionRecord, "model" | "effort">): AgentChange => ({
  model: own.model ?? defaults.model,
  cwd: defaults.cwd,
  thinkingLevel: own.effort ?? defaults.effort,
});
