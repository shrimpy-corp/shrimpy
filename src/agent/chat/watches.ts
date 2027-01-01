import { type ChatEvent, MAX_PAGE_SIZE, type Message } from "../../contracts/chat/index.ts";
import { isRefusal } from "../../lib/refusal/index.ts";
import { attachedOf, type Watch, type WatchedMessage, type WatchResult } from "../inputs/index.ts";
import { findReply } from "./answer.ts";
import { type FilesContext, inHome } from "./files.ts";
import type { Receipted } from "./wake.ts";

/** What an event means to an open watch: it belongs to the watched reply, or it is the receipt that settles it. */
export type Watched = { kind: "belongs" } | { kind: "receipt"; watch: Watch; receipt: Receipted };

/**
 * What an event means to open watches on other agents' DM threads.
 * While a watch is open on `toThread`, posts and edits by `onAgent` after
 * `watch.seq` belong to the watch and do not wake a session in `toThread`.
 * When `onAgent` leaves its receipt on `watch.event`, that settles the watch.
 */
export function toWatch(event: ChatEvent, open: readonly Watch[]): Watched | undefined {
  for (const watch of open) {
    if (event.actor.id !== watch.onAgent.id || event.threadId !== watch.toThread) continue;
    if (event.kind === "receipted" && event.event === watch.event) return { kind: "receipt", watch, receipt: event };
    const post = event.kind === "posted" || event.kind === "edited";
    if (post && event.seq > watch.seq) return { kind: "belongs" };
  }
  return undefined;
}

/**
 * What a watch settles with, from the receipt that settles it, with the files
 * of each message shown saved in the home. A `skipped` receipt settles nothing.
 */
export async function resultOf(
  files: FilesContext,
  { watch, receipt }: Extract<Watched, { kind: "receipt" }>,
  onError: (error: Error) => void,
): Promise<WatchResult | undefined> {
  const { status, reply, detail } = receipt;
  switch (status) {
    case "skipped":
      return undefined;
    case "silent": {
      const messages = await postedSince(files, watch, receipt, onError);
      return messages.length === 0 ? { kind: "silent" } : { kind: "posted", messages };
    }
    case "stopped":
      return { kind: "stopped" };
    case "failed":
      return { kind: "failed", reason: detail ?? "" };
    case "answered": {
      const note = detail === null ? {} : { detail };
      const found = reply === null ? undefined : await findReply(files.chat, receipt.threadId, receipt.seq, reply, files.signal);
      if (found === undefined) {
        onError(
          new Error(
            `The receipt ${receipt.id} says ${receipt.actor.name} answered in a watched DM thread, but the reply it points to ` +
              "was not among the newest of its thread, so the result says only that it was answered.",
          ),
        );
      }
      return found === undefined || found.deleted ? { kind: "answered", ...note } : { kind: "answered", reply: await shown(files, found), ...note };
    }
  }
}

/** The messages the watched agent wrote in the thread after the watched post and before `receipt`, oldest first. */
async function postedSince(files: FilesContext, watch: Watch, receipt: Receipted, onError: (error: Error) => void): Promise<WatchedMessage[]> {
  const posted: Message[] = [];
  let before = receipt.seq;
  try {
    while (before > watch.seq) {
      const page = await files.chat.read(watch.toThread, before, MAX_PAGE_SIZE, files.signal);
      const [oldest] = page;
      if (oldest === undefined) break;
      posted.unshift(
        ...page.filter((item): item is Message => item.kind === "message" && item.seq > watch.seq && item.author.id === watch.onAgent.id && !item.deleted),
      );
      before = oldest.seq;
    }
  } catch (error) {
    if (!isRefusal(error)) throw error;
    onError(new Error(`Chat refused to show what ${receipt.actor.name} posted in the watched DM thread ${watch.toThread}: ${error.message}`));
  }
  const messages: WatchedMessage[] = [];
  for (const message of posted) messages.push(await shown(files, message));
  return messages;
}

async function shown(files: FilesContext, { text, sentAt, attachments }: Message): Promise<WatchedMessage> {
  const attached = attachedOf(attachments).attachments;
  return { text, at: sentAt, ...(attached === undefined ? {} : { attachments: await inHome(files, attached, sentAt) }) };
}
