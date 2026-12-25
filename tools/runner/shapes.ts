// tools/runner/shapes.ts — what the development start hands its main process (a job, written as a file before
// Electron starts) and what the main process hands back (a result, written as a file before it ends).
import type { App, BrowserWindow, Session } from 'electron';
import type { Json, Manifest } from '../host.ts';
import type { Case, PageCase, PageSeen } from '../replay/shapes.ts';

export interface Job {
  /**
   * `record`: what is recorded already is answered from the recordings; the rest is asked of the site and recorded.
   * `live`: every request is asked of the site afresh, and nothing is written. `sign-in`: the source's sign-in
   * window alone, until it is closed: the site's own page, the window its site's cookies are pasted in, or, for a
   * sign-in by a key, the window it is entered in. `pass`: a page of the source's site alone (`page`), until its window
   * is closed, for the owner to pass what the site shows a person first. `look`: pages of the site opened, one after another,
   * each in a hidden window, for what `capture.ts` says of them and a snapshot of each (spec/capture.md).
   */
  mode: 'record' | 'live' | 'sign-in' | 'pass' | 'look';
  page?: string;
  /** For `look`: the pages of the site to read, and the script that reads them (pages.ts lookScript). */
  looks?: { pages: PageCase[]; script: string; /** Whether how each looks is kept too. */ picture?: boolean };
  id: string;
  /** The package's manifest, as the tools read it. */
  manifest: Manifest;
  /** The working folder built for the run: the manifest, `source.js` and `page.js`, as the desktop host reads them. */
  working: string;
  /** Where the package's recordings are kept, and the count of its live requests. */
  recordings: string;
  /** Where its recorded pictures are kept: on this computer, outside git. */
  pictures: string;
  /** The data folder of the browser host (browser.ts), where it asks the site: a package whose site's check Shiori Desktop's windows don't pass. */
  browser?: string;
  /** The data folder the host keeps between runs: its sessions, the site's cookies among them. */
  profile: string;
  /** The tools' runner page's script. */
  runner: string;
  cases: Case[];
  /** Where the main process writes its Result. */
  result: string;
  /** A module of the tools' own tests that prepares the session for a stand-in site (Prepare). */
  prepare?: string;
}

/** One case as it ran in the host's runner. */
export interface Ran {
  name: string;
  value?: Json;
  /** Its failure: the code, the words, and the status of the site's answer where one was read. */
  error?: { code: string; message: string; status?: number };
  /** The recordings it asked for, requests and exchanges with site pages together, in the order it asked. */
  asks: string[];
  /** How many exchanges with site pages it made. */
  pages: number;
  /** The reports it made (`h.tell`), none of them sent. */
  told: { url: string; body?: string }[];
}

export interface Result {
  ran: Ran[];
  /** How many requests reached the network in this run, and the hosts they reached. */
  live: number;
  hosts: string[];
  /** What the runner page said: its errors and warnings. */
  said: string[];
  /** Why the run didn't go through its cases. */
  failed?: string;
  /** What a `look` saw of each page: what `capture.ts` says (nothing where it saw no reader and no list in time), and the page cut down. */
  looked?: { name: string; title: string; address: string; seen?: PageSeen; html?: string; /** How it looks: a PNG, in base64. */ picture?: string; /** What a page that showed nothing is: its status, its first words and pictures. */ met?: string }[];
  /** A sign-in by a key, or by pasting: whether a key, or the cookies, are kept. */
  kept?: boolean;
  /** The cases left out because they run signed in and the owner hasn't signed in: no key entered, no session (start.ts). */
  waiting?: string[];
  /** The cases left out because they need what Shiori Desktop's runner can't give (`needs`, start.ts). */
  elsewhere?: string[];
}

/**
 * What a module of the tools' own tests may give the development start, to reach a stand-in site as the real one
 * would be reached: never part of the app, and never passed but by a test.
 */
export interface Prepare {
  /** Before the app is ready: its own switches (a resolver rule that leads the site's names to the stand-in). */
  early?(app: App): void;
  /** The sources' session, once made (the stand-in's certificate trusted there). */
  session?(session: Session): void;
  /** What a name resolves to, for the sender's own check of where a request goes. */
  resolve?(host: string): Promise<string[]>;
  /** How the browser host is started beside its own way (a resolver rule that leads the site's names to the stand-in). */
  browserArgs?: string[];
  /** The windows the sign-in makes (kept hidden by a test). */
  BrowserWindow?: typeof BrowserWindow;
}
