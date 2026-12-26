// tools/replay/shapes.ts — what the tester's page is handed and what it hands back. Both sides of a run (the
// page in the browser, the checks in Node) read these, and nothing else crosses between them.
import type { Finding, Json, Listed, Manifest, Need, Read, Shows, TrafficEntry } from '../host.ts';

/**
 * A fact about a site: a request, and what the site answered (tester.md, Recordings). A text body is the file beside it
 * (`body`); a picture is kept outside git, in the pictures' store on this computer, and named by what it was (`picture`).
 */
export interface Recording {
  request: { method: 'GET' | 'POST'; url: string; body?: string; headers: Record<string, string> };
  answer: { status: number; url: string; headers: Record<string, string>; body?: string; picture?: RecordedPicture };
  at: string;
  signedIn?: true;
}
/** A picture an answer carried: its type, its length in bytes, its hash (its name in the store), and its size where it says one. */
export interface RecordedPicture { type: string; size: number; sha256: string; width?: number; height?: number }
/** A recording as a run carries it: its name in the store, and its body's bytes in base64. `missing`: its picture isn't on this computer. */
export interface Loaded extends Recording { name: string; bytes: string; missing?: true }
/** Why a case that asks for a picture not on this computer is left out of a run. */
export const PICTURE_AWAY = 'the recorded picture isn\'t on this computer';
/** The cases that ask for a recorded picture that isn't on this computer: none runs until it's recorded again. */
export function picturesAway(cases: Pick<Case, 'name' | 'asks'>[], recordings: Loaded[]): string[] {
  const away = new Set(recordings.filter((r) => r.missing).map((r) => r.name));
  return cases.filter((c) => c.asks.some((name) => away.has(name))).map((c) => c.name);
}

/**
 * An exchange with a site page, recorded the same way (tester.md, Recordings): what was sent, and what came back. `nth`:
 * the same asked again in one case (a page asked until it's ready), from the second time on.
 */
export interface Exchange {
  exchange: { page: string; route: string; value?: Json };
  answer: { ok: true; value: Json } | { ok: false; code: string; message: string; status?: number; page?: string };
  at: string;
  nth?: number;
}
/** An exchange as a run carries it: its name in the store. */
export interface LoadedExchange extends Exchange { name: string }
/** What stands for the person's key wherever a recording's request carried it (and what replay hands a signed-in case). */
export const KEY = '<key>';
/**
 * What a recording is found by: the method, the address, the body, the part of the file a ranged read asks for
 * (`range`, the one header a source sets that changes the answer), whether a header carried the key, and whether it
 * went signed in by the session (`signedIn`, signedInBySession): asked with the key, or signed in, a request is another
 * than without (a key sent as a parameter is in the address already). Without a range, a key or a sign-in, as it
 * always was.
 */
export function requestKey(r: { method: string; url: string; body?: string; headers?: Record<string, string> }, signedIn = false): string {
  const range = Object.entries(r.headers ?? {}).find(([name]) => name.toLowerCase() === 'range')?.[1];
  const keyed = Object.values(r.headers ?? {}).some((value) => value.includes(KEY));
  return `${r.method} ${r.url}\n${r.body ?? ''}${range ? `\nrange: ${range}` : ''}${keyed ? '\nwith the key' : ''}${signedIn ? '\nsigned in' : ''}`;
}
/**
 * Whether a request went signed in by the session: asked for a case that runs signed in (`signedIn`), carrying the
 * session's cookies (`session`), of a source whose sign-in is the session's (in a window, or by pasting its site's
 * cookies). The site answers it as the person's, so it's another request than the same one signed out, as one with the
 * key is (requestKey). A sign-in by a key changes only the requests the key goes with.
 */
export const signedInBySession = (manifest: Pick<Manifest, 'auth'>, signedIn: boolean | undefined, session: boolean): boolean =>
  !!signedIn && session && (manifest.auth?.kind === 'window' || manifest.auth?.kind === 'cookies');
/** What a recording is found by (requestKey): signed in by the session where it was asked so (its `cookie: <session>`). */
export const recordingKey = (r: Pick<Recording, 'request' | 'signedIn'>, manifest: Pick<Manifest, 'auth'>): string =>
  requestKey(r.request, signedInBySession(manifest, r.signedIn, r.request.headers.cookie !== undefined));
/**
 * The headers a recording keeps as placeholders for what the host attaches by itself: the app's name (`<client>`, where
 * a host's rule says `as: client`), the session's cookies (`<session>`) and the person's key (`<key>`). They're shown,
 * and S4.3 holds the rest to the manifest: replay attaches no key, and a recording made before these were kept has none.
 */
export const attachedHeaders = (manifest: Pick<Manifest, 'auth'>): string[] => ['user-agent', 'cookie', ...(manifest.auth?.key?.header ? [manifest.auth.key.header] : [])];
/** A recording's request headers without those the host attaches by itself (`attachedHeaders`). */
export const declaredHeaders = (headers: Record<string, string>, manifest: Pick<Manifest, 'auth'>): Record<string, string> => {
  const attached = attachedHeaders(manifest);
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !attached.includes(name)));
};

/** What a run looks an exchange up by: the page, the route and the value, as a request is by what it asks. */
export const exchangeKey = (e: Exchange['exchange']): string => JSON.stringify([e.page, e.route, e.value ?? null]);
/** …and which time in its case it is asked: the nth ask of the same is answered by the nth answer recorded. */
export const exchangeTurn = (e: Exchange['exchange'], nth = 1): string => `${exchangeKey(e)}\n${nth}`;

/** One call with what it needs and what it must give (tester.md, Cases). `name` is its file's. */
export interface Case {
  name: string; call: string; args: Json[]; asks: string[]; gives?: string; throws?: string; proves?: string[];
  /** What the person chose, by setting, for this case. A setting it doesn't name has its default. */
  settings?: Record<string, Json>;
  /**
   * It needs the person signed in: it's recorded and asked of the site only once the owner has signed in, and it alone
   * is handed the key. Until it's recorded (no `gives`, no `throws`), it waits for the owner (waitsForOwner).
   */
  signedIn?: true;
  /**
   * What it needs of its host beyond requests (package.md, `needs`): `check`, a host whose site pages pass the site's
   * check. A runner whose host can't give it leaves it out; until it's recorded it waits for a host that can (waitsForHost).
   */
  needs?: Need[];
}
/** A case that needs the owner signed in and was never recorded: nothing proves it until they have. */
export const waitsForOwner = (c: Pick<Case, 'signedIn' | 'gives' | 'throws'>): boolean => !!c.signedIn && !c.gives && !c.throws;
/** Of what a case needs, what a host giving `gives` can't give: it's recorded and asked in the runner of a host that can. */
export const neededElsewhere = (c: Pick<Case, 'needs'>, gives: readonly string[]): string[] => (c.needs ?? []).filter((need) => !gives.includes(need));
/** A case that needs what `gives` lacks and was never recorded: nothing proves it until a host that gives it has. */
export const waitsForHost = (c: Pick<Case, 'needs' | 'gives' | 'throws'>, gives: readonly string[]): boolean => neededElsewhere(c, gives).length > 0 && !c.gives && !c.throws;
/** What a case that needs `needs` of a host waits for, said. */
export const hostWait = (needs: string[]): string => (needs.includes('check')
  ? 'waits for a host whose site pages pass the site\'s check (Shiori Desktop\'s don\'t)'
  : `waits for a host that gives ${needs.map((need) => `"${need}"`).join(', ')}`);

export interface Input {
  /** Answered from the recordings on a clock of the tester's own. */
  mode: 'replay';
  boot: string;
  source: string;
  manifest: Manifest;
  recordings: Loaded[];
  exchanges: LoadedExchange[];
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
  /** Its place among what the call asked, requests and exchanges together. */
  seq: number;
}
/** One exchange with a site page, as the library asked it. */
export interface Exchanged { page: string; route: string; value?: Json; at: number; recording: string | null; seq: number }
/** A picture an answer carried, by what can be compared. */
export interface PictureSeen { picture: true; type: string; width: number; height: number; size: number; sha256: string }
export interface Outcome {
  value?: Json; error?: { code: string; message: string }; asked: Asked[]; exchanged: Exchanged[];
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

/** What `capture.ts` says of a page of the site (spec/capture.md). */
export interface PageSeen {
  open: Read | null;
  /** Each picture of the reader it knows, in the page's order. */
  pages: Shows[];
  listed: Listed[] | null;
  /** The page isn't as it was before it was asked. */
  changed?: true;
}
/** A case of `capture.ts`: one page of the site. */
export interface PageCase {
  name: string;
  address: string;
  /** The controls pressed first, in turn, each by the words on it: a way of reading only the reader's own menu turns on. */
  press?: string[];
  /** The source's list this page of the site shows, by its id: `live` holds the list against it (S3.1). */
  list?: string;
  /** Opened signed in, as a case of the source is: what an account alone is shown. Else signed out, where a visitor sees the page. */
  signedIn?: true;
  /** What the list is asked with to be held against the page, as a call's third argument: a filter the page itself starts with, which the source doesn't. */
  how?: Record<string, Json>;
  /** The part of the page the list is in, as a selector, where the page shows several: the rest is taken away first. */
  within?: string;
  /** A page that is no list and no reader, kept to show that nothing is seen on it (a title's own page is no list). */
  nothing?: true;
  /** What its snapshot keeps besides the reader's pictures, as selectors. */
  keep?: string[];
  /** What must be said of it. */
  gives?: PageSeen;
}
