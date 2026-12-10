// tools/replay/shapes.ts — what the tester's page is handed and what it hands back. Both sides of a run (the
// page in the browser, the checks in Node) read these, and nothing else crosses between them.
import type { Finding, Json, Manifest, TrafficEntry } from '../host.ts';

/** A fact about a site: a request, and what the site answered (tester.md, Recordings). */
export interface Recording {
  request: { method: 'GET' | 'POST'; url: string; body?: string; headers: Record<string, string> };
  answer: { status: number; url: string; headers: Record<string, string>; body: string };
  at: string;
  signedIn?: true;
}
/** A recording as a run carries it: its name in the store, and its body's bytes in base64. */
export interface Loaded extends Recording { name: string; bytes: string }

/** One call with what it needs and what it must give (tester.md, Cases). `name` is its file's. */
export interface Case {
  name: string; call: string; args: Json[]; asks: string[]; gives?: string; throws?: string; proves?: string[];
  /** What the person chose, by setting, for this case. A setting it doesn't name has its default. */
  settings?: Record<string, Json>;
}

export interface Input {
  /** `replay` answers from the recordings on a clock of the tester's own. `live` asks the site, at the world's pace. */
  mode: 'replay' | 'live';
  boot: string;
  source: string;
  manifest: Manifest;
  recordings: Loaded[];
  cases: Case[];
}

/** One request as the library's sender was handed it. */
export interface Asked {
  method: 'GET' | 'POST'; url: string; body?: string; headers: Record<string, string>;
  referer?: string; origin?: string; session: boolean; as: 'browser' | 'client'; picture: boolean;
  /** When, on the run's clock. */
  at: number;
  /** The recording that answered it. Null in replay where none did. */
  recording: string | null;
  status?: number;
}
/** A picture an answer carried, by what can be compared. */
export interface PictureSeen { picture: true; type: string; width: number; height: number; size: number; sha256: string }
export interface Outcome {
  value?: Json; error?: { code: string; message: string }; asked: Asked[];
  /** The reports the call made (`h.tell`). The tester sends none: what one says here is of a stand-in. */
  told: { url: string; body?: string }[];
}
/** What the tester worked out for one ref an answer held, with no request (S1.14, S1.15). */
export interface RefSeen { ref: string; of: 'item' | 'chapter'; link?: string | null; reads?: Json; short?: string; error?: string }

export interface Ran extends Outcome {
  name: string;
  /** The same call again, in the frame the first one used (S1.4). */
  again: Outcome;
  findings: (Finding & { call: string })[];
  refs: RefSeen[];
  /** `derive` of an item's `extra`, where the call answered an item (S2.11). */
  derived?: Outcome;
  traffic: TrafficEntry[];
}
export interface Output { calls: string[]; ran: Ran[]; failed?: string }
