// The AppFold SDK as the frontend sees it (src/web/appfold-sdk.js).
//
// This is the canonical copy, and it is shipped INTO every app's repository as
// `appfold.d.ts` (src/project-files.ts) - so an editor on someone's laptop and
// the build agent in its container are checking against the same declarations,
// and `tsc` in a clone works with no setup beyond `npm install`.
//
// packages/workspace/agent/types/appfold.d.ts is the same text baked into the
// agent image, used only for a repository created before the scaffolding
// existed and therefore carrying no appfold.d.ts of its own.
//
// Loose on purpose where the real shape is data the app defines (rows, kv
// values); exact where a wrong call would fail at run time. Apps may also
// `declare const AppFold: any` themselves; this just means they do not have to.
interface AppFoldContext {
  appId: string;
  appName: string;
  user: { id: string; name: string; email: string; username: string };
  isEditor: boolean;
  /** Share role from roles.json, or null when the app has not declared roles. */
  role: string | null;
  theme: "light" | "dark";
  online: boolean;
  menuInset: { top: number; right: number };
  /**
   * Why the page is starting again, in the iOS app; absent on an ordinary
   * open. None of these fire pagehide first, so this is how an app tells
   * them from a fresh open. "terminated": iOS killed the page's process
   * (it wanted the memory) and the same web view loaded it again -
   * sessionStorage survives, and history.state too when `keptPlace`, so an
   * app that keeps its place there (or in the hash) comes back to it.
   * "reloaded": the shell loaded it again in the same web view (sessionStorage
   * survives). "rebuilt": a new web view replaced the old one - an update,
   * Reload, a recovery - and only localStorage and the app's data survive.
   */
  relaunch?:
    | { cause: "terminated"; appState: "active" | "inactive" | "background"; ran: number; keptPlace: boolean }
    | { cause: "reloaded" | "rebuilt"; detail: string };
}

interface AppFoldWhere {
  [column: string]:
    | string
    | number
    | boolean
    | null
    | { gt?: unknown; gte?: unknown; lt?: unknown; lte?: unknown; like?: string; ilike?: string; in?: unknown[]; is_null?: boolean };
}

interface AppFoldQuery {
  where?: AppFoldWhere;
  order?: Record<string, 1 | -1>;
  limit?: number;
}

/**
 * A page of changes to a linked table (`since`): every row added or changed
 * after the cursor, and the ids removed. Start with `since: ""`, keep the
 * answer's `cursor` for the next call, and call again while `more` is true.
 * `reset: true` means the cursor is too old: drop what you kept and start
 * again from "". Cannot be combined with `where` - it mirrors the whole table
 * as far as the person may see it.
 */
interface AppFoldChangesQuery {
  since: string;
  limit?: number;
  /** Walk newest first, so what a screen shows arrives before the history behind it. */
  newest?: boolean;
  /** With `newest`: the `window` of the last answer, passed back unchanged. */
  window?: string;
}

interface AppFoldChangesPage<T = AppFoldRow> {
  rows: T[];
  deleted: string[];
  cursor: string;
  more: boolean;
  reset?: boolean;
  window?: string;
}

/**
 * Why a call through a link was refused: the rejected Error's `reason`
 * (its `code` is the server's `link_<reason>`). Never names the other app,
 * so each is safe to show as it is.
 *   no_access    this person isn't in the other app, or its rules hide this table from them
 *   not_ready    the owner of both apps hasn't allowed this link, or this table or action, yet
 *   stopped      the owner stopped the link (or the apps no longer share an owner)
 *   source_off   the other app is turned off for now
 *   source_gone  the other app was deleted
 *   changed      the table isn't in the other app anymore; this app's makers were told
 *   unknown      this version's appfold.json has no link by that name
 *   unreleased   a draft or build preview: links answer only the released app
 *   not_here     an Explore or public-link visitor, or a backend function - not a person in this app
 *   ai           an AI caller (agent, MCP, Bean), and the other app keeps AI away
 *   refused      anything else the other app said no to (a malformed where, or a change its rules refuse)
 *   too_many     more than 60 changes through this link in a minute, by this person; try again in a minute
 *   offline      the call never reached the server; try again later
 *   update_app   this device's AppFold app is too old for links; updating it fixes this
 */
type AppFoldLinkReason =
  | "no_access"
  | "not_ready"
  | "stopped"
  | "source_off"
  | "source_gone"
  | "changed"
  | "unknown"
  | "unreleased"
  | "not_here"
  | "ai"
  | "refused"
  | "too_many"
  | "offline"
  | "update_app";

/**
 * A refusal's `code`, for telling apart what `reason` groups together: a
 * `refused` write is `row_not_found` (404: not there, or not this person's to
 * see in the other app) or `row_too_big` (413: over 64 KB); the other
 * reasons come as `link_<reason>`.
 */
type AppFoldLinkCode = "row_not_found" | "row_too_big" | `link_${AppFoldLinkReason}` | (string & {});

interface AppFoldLinkError extends Error {
  reason: AppFoldLinkReason;
  code?: AppFoldLinkCode;
  status?: number;
}

/** One data link, named in this app's appfold.json `links`. Every call rejects with an AppFoldLinkError. */
interface AppFoldLink {
  /** The rows of a linked table this person may see in the other app. */
  query<T = AppFoldRow>(table: string, query: AppFoldChangesQuery): Promise<AppFoldChangesPage<T>>;
  query<T = AppFoldRow>(table: string, query?: AppFoldQuery): Promise<T[]>;
  /** The same as query, named like AppFold.db.select. */
  select<T = AppFoldRow>(table: string, query: AppFoldChangesQuery): Promise<AppFoldChangesPage<T>>;
  select<T = AppFoldRow>(table: string, query?: AppFoldQuery): Promise<T[]>;
  /**
   * Adds one row to a linked table, as this person, if the link says "add"
   * for it. Answers the row as written. At most 64 KB a row: a bigger one
   * is rejected (`refused`, code `row_too_big`, status 413). Not queued
   * offline: it rejects with `offline`, and the app decides whether to try
   * again.
   */
  insert<T = AppFoldRow>(table: string, row: Record<string, any>): Promise<T>;
  /**
   * Changes one row of a linked table, as this person, if the link says
   * "edit" for it. A row they can't see in the other app is rejected
   * (`refused`, code `row_not_found`, status 404), the same as one that
   * isn't there. At most 64 KB a row (`row_too_big`, 413), as insert.
   */
  update<T = AppFoldRow>(table: string, id: string, patch: Record<string, any>): Promise<T>;
}

interface AppFoldRow {
  id: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  [column: string]: any;
}

/** One motion reading: m/s², degrees/s and degrees, in the W3C axes and signs on iOS, Android and the web alike. */
interface AppFoldMotion {
  /** Which way a marble on the screen would roll, -1..1, in the screen's x (right) and y (down) as it is held now. */
  tilt: { x: number; y: number } | null;
  /** Without gravity: the push the person gives the device. */
  acceleration: { x: number; y: number; z: number } | null;
  /** What the accelerometer feels; lying face up, z is +9.8. */
  accelerationIncludingGravity: { x: number; y: number; z: number } | null;
  /** Around the device's x (across), y (up the screen) and z (out of it). */
  rotationRate: { x: number; y: number; z: number } | null;
  /** deviceorientation's angles; alpha is not a compass heading. */
  orientation: { alpha: number | null; beta: number | null; gamma: number | null } | null;
}

/** Where the device is. Metres, degrees and m/s; null for what it did not measure. */
/** A long video (AppFold.video) or a sound (AppFold.media). duration_ms, width and height once it has been prepared; a sound has no width or height. */
interface AppFoldVideo {
  /** Its file id: store this. */
  id: string;
  /** "processing" for a few minutes after the upload, then "ready" - or "failed", with `message` for the person. */
  status: "uploading" | "processing" | "ready" | "failed";
  /** What it became: "audio" for a sound. null while an upload that took either (accept "any") is not yet known. */
  kind: "video" | "audio" | null;
  size_bytes: number;
  duration_ms: number | null;
  width: number | null;
  height: number | null;
  message?: string;
  [k: string]: any;
}

interface AppFoldVideoUploadOptions {
  shared?: boolean;
  row?: { table: string; id: string };
  /** After each part; `waiting` while the connection is down and it waits to carry on. */
  onProgress?: (p: { loaded: number; total: number; fraction: number; waiting: boolean }) => void;
  /** Stops the upload; the promise rejects with code "video_stopped". */
  signal?: AbortSignal;
}

interface AppFoldMediaUploadOptions extends AppFoldVideoUploadOptions {
  /** "video", "audio" (a video's sound is taken alone) or "any" (the default: a file with pictures is a video, one without a sound). */
  accept?: "video" | "audio" | "any";
}

interface AppFoldPosition {
  latitude: number;
  longitude: number;
  /** Metres either way, 68% sure. */
  accuracy: number;
  altitude: number | null;
  altitudeAccuracy: number | null;
  /** Degrees clockwise from true north, while moving. */
  heading: number | null;
  speed: number | null;
  /** When the fix was taken, ms since 1970. */
  timestamp: number;
}

type AppFoldCalendarState = "granted" | "ask" | "denied" | "reconnect" | "undeclared" | "unavailable";

interface AppFoldCalendarAccess {
  /** False in an AppFold too old for it, or one with no calendar service set up. */
  supported: boolean;
  /** Why not, when it is not. */
  reason: "not_set_up" | "update_app" | null;
  /** "reconnect": they said yes, but Google or Microsoft ended the link. request() fixes it. */
  read: AppFoldCalendarState;
  write: AppFoldCalendarState;
  /** Changing and deleting events this app did not add. "unavailable" beside a write that is not: this AppFold is too old to ask. */
  editAll: AppFoldCalendarState;
  /** A draft or preview: a made-up week, nobody's calendar, and nothing added is kept. */
  sample: boolean;
}

interface AppFoldCalendar {
  id: string;
  title: string;
  /** "#rrggbb", as the person sees it in their calendar app. */
  color: string;
  /** Which account it is in, e.g. "Google" or "Outlook 2". Never an address. */
  account: string;
  source: "google" | "microsoft";
  /** Whether events can be added to it at all. */
  writable: boolean;
}

interface AppFoldCalendarEvent {
  /** One per time a repeating event happens. */
  id: string;
  calendarId: string;
  /** "" when the calendar shares only that they are busy, or nobody named it. Show "Busy". */
  title: string;
  /** ISO time, or "YYYY-MM-DD" when allDay. */
  start: string;
  /** ISO time, or when allDay the day AFTER the last one. */
  end: string;
  allDay: boolean;
  location: string;
  notes: string;
  /** The link to join by, where it has one. */
  url: string | null;
  /** False for one marked free. */
  busy: boolean;
  repeats: boolean;
  /** This app added it. */
  own: boolean;
  /** What updateEvent and deleteEvent would be let do, now. Show no button for a false one. */
  canEdit: boolean;
  /** False for an Outlook online meeting: new notes would remove its link. */
  canEditNotes: boolean;
  canDelete: boolean;
  /** Others are invited, and hear of a change or a deletion: say so before doing it. */
  tellsGuests: boolean;
}

interface AppFoldCalendarMissing {
  account: string;
  source: "google" | "microsoft";
  /** "reconnect": request() lets them link it again. "unreachable": try later. */
  reason: "reconnect" | "unreachable";
}

interface AppFoldMailAccess {
  /** False in an AppFold too old for it, or one with no mail service set up. */
  supported: boolean;
  /** Why not, when it is not. */
  reason: "not_set_up" | "update_app" | null;
  /** "reconnect": they said yes, but Microsoft ended the link. request() fixes it. */
  read: "granted" | "ask" | "denied" | "reconnect" | "undeclared" | "unavailable";
  /** The same for compose(), which asks by itself. */
  send: "granted" | "ask" | "denied" | "undeclared" | "unavailable";
  /** The same for markRead(), which asks by itself. "reconnect": Microsoft has not allowed it yet. */
  mark: "granted" | "ask" | "denied" | "reconnect" | "undeclared" | "unavailable";
  /** A draft or preview: a made-up Inbox, nobody's mail. */
  sample: boolean;
}

interface AppFoldMailMessage {
  id: string;
  /** The conversation it is in, for mail.thread(). */
  thread: string;
  mailbox: string;
  from: { name: string; address: string };
  /** May be "". */
  subject: string;
  /** The first lines, as text. */
  preview: string;
  receivedAt: string;
  unread: boolean;
  attachments: boolean;
  /** Where it opens in Outlook, for AppFold.openUrl. */
  url: string | null;
}

interface AppFoldMailFullMessage extends Omit<AppFoldMailMessage, "attachments"> {
  /** Plain text. Never put it on the page as HTML. */
  body: string;
  /** The text is not all there. */
  cut: boolean;
  attachments: { name: string; size: number; type: string }[];
}

interface AppFoldMailPage {
  messages: AppFoldMailMessage[];
  more: boolean;
  /** Give it back as after for the next page. Null at the end, and after a search. */
  next: string | null;
  /** Mailboxes that did not answer: say so on screen. */
  missing: { account: string; source: "microsoft"; reason: "reconnect" | "unreachable" }[];
}

type AppFoldCalendarDate = Date | string | number;

interface AppFoldCalendarInput {
  title: string;
  /** "YYYY-MM-DD" makes it all day. */
  start: AppFoldCalendarDate;
  /** Default an hour after start, or one whole day. */
  end?: AppFoldCalendarDate;
  allDay?: boolean;
  location?: string | null;
  notes?: string | null;
  busy?: boolean;
}

/** "high" (the default) waits for a fix within ~50 m; "low" takes one within ~1 km, sooner and lighter on the battery. */
type AppFoldLocationAccuracy = "high" | "low";

/** A row in the app's files, as files.upload returns it. */
type AppFoldStoredFile = { id: string; filename: string; content_type?: string; [k: string]: any };

interface AppFoldCaptureOptions {
  /** "wide" | "ultraWide" | "telephoto" | "front", or a lens id from devices(). */
  lens?: string;
  iso?: number | "auto";
  /** Seconds, e.g. 1 / 250. */
  shutter?: number | "auto";
  /** Lens position, 0 near to 1 far. */
  focus?: number | "auto";
  exposureBias?: number;
  whiteBalance?: { temperature: number; tint?: number } | "auto";
  flash?: "off" | "on" | "auto";
  format?: "jpeg" | "heic";
  /** true: Bayer RAW, "proRaw": Apple ProRAW (Bayer on Android) - a second DNG file, where the lens has it. */
  raw?: boolean | "proRaw";
  /** Asks the person once whether this app may have where photos were taken. */
  location?: boolean;
  shared?: boolean;
  row?: { table: string; id: string };
}

interface AppFoldCameraDevices {
  pro: boolean;
  /** null until the person has allowed the camera. proRaw is always false on Android. */
  raw: boolean | null;
  proRaw: boolean | null;
  lenses: {
    id: string;
    kind: "wide" | "ultraWide" | "telephoto" | "front";
    position: "back" | "front";
    name: string;
    zoom: number;
    /** null on an Android lens that does not say. */
    aperture: number | null;
    /** null on an Android lens that cannot be set by hand (manualExposure false). */
    iso: { min: number; max: number } | null;
    shutter: { min: number; max: number } | null;
    /** Android only: false when ISO and shutter stay on auto. Every iPhone lens can. */
    manualExposure?: boolean;
    exposureBias: { min: number; max: number };
    manualFocus: boolean;
    manualWhiteBalance: boolean;
    flash: boolean;
  }[];
}

/** Every field may be null: check source before relying on EXIF. */
interface AppFoldPhotoMetadata {
  source: "camera" | "library" | "browser";
  width?: number | null;
  height?: number | null;
  capturedAt?: string | null;
  lens?: { make: string | null; model: string | null; lensModel: string | null; aperture: number | null; focalLength: number | null; focalLength35mm: number | null; [k: string]: any } | null;
  exposure?: { iso: number | null; shutter: number | null; shutterText: string | null; aperture: number | null; bias: number | null; mode: "auto" | "manual" | null; [k: string]: any } | null;
  /** null unless the person allowed this app photo locations. */
  location?: { latitude: number; longitude: number; altitude: number | null; accuracy: number | null } | null;
  /** Why the photo has a place or not; say it to the person when place matters. */
  locationStatus?: "added" | "not_requested" | "not_allowed" | "system_off" | "no_fix" | "none" | "unknown";
  /** Browser picks only. */
  filename?: string; size?: number; type?: string; modifiedAt?: string | null;
  [k: string]: any;
}

interface AppFoldShot {
  file: AppFoldStoredFile;
  raw: AppFoldStoredFile | null;
  metadata: AppFoldPhotoMetadata;
  /** What the sheet ended on, in the same terms as the options. */
  settings: Record<string, any>;
}

interface AppFoldScreenAction {
  description: string;
  /** Flat, by name; required unless `optional`. */
  parameters?: Record<string, { type: "string" | "number" | "integer" | "boolean"; description?: string; enum?: readonly string[]; optional?: true }>;
  /** Returns a few words for Bean, or nothing: he is then told the state. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run(args: any): unknown;
}

interface AppFoldSDK {
  ready(): Promise<AppFoldContext>;
  theme(): "light" | "dark";
  /** Returns a function that stops it, as every listener here does. */
  onThemeChange(fn: (theme: "light" | "dark") => void): () => void;
  /** Opened at one of this app's rows from outside it (a ticket shared in a chat): show that row. Register once at startup. */
  onOpenRow(fn: (row: { table: string; id: string }) => void): () => void;
  /** What the person is looking at, for Bean: on a spoken call over the app, "move this one" is the
      item that is open. Call it when an item's own screen opens, and call what it returns when that
      closes: React.useEffect(() => AppFold.screen.item("features", feature.id), [feature.id]).
      Sync; needs no capability; never fails. */
  screen: {
    item(table: string, id: string | number | null | undefined): () => void;
    /** What Bean may do to the view on such a call ("show me mine"): filters, tabs, opening an item.
        They run without a question, so never one that saves, sends or deletes. Throw a short sentence
        when nothing matches. Returns a function that takes them back. */
    actions(actions: Record<string, AppFoldScreenAction>): () => void;
    /** What the screen shows now, in a few plain values: Bean says it after an action. Names and counts, never what people wrote. */
    state(state: Record<string, string | number | boolean | null | undefined>): () => void;
    /** Scroll to an element, or the first a selector finds, and ring it for a moment. Throws when it is not on the page. */
    highlight(element: Element | string): void;
  };
  /** People's AppFold profile photos as image URLs for an <img src>. Only people the app already
      sees - the person using it, the app's owner and members, people in its chats - get one; anyone
      else, and anyone without a photo, is null: draw initials. Ask when you draw and never store the
      URL: it stops working when the photo changes, the viewer leaves or signs out, or within two weeks. */
  people: {
    /** One person's photo URL, or null. No id: the person using the app. */
    avatar(userId?: string): Promise<string | null>;
    /** Any number of ids, asked 100 at a time: { [id]: url | null }. */
    avatars(userIds: string[]): Promise<Record<string, string | null>>;
  };
  /** Map tiles for MapLibre; use the `map` UI kit component rather than these. */
  maps: {
    styles: { light: string; dark: string } | null;
    style(theme?: "light" | "dark"): string | null;
  };
  /** Live Activities: the lock screen and the Dynamic Island, drawn by the phone from a template
      ('surfaces' in the SDK reference). Where it is not offered, preview throws code
      "surfaces_unavailable" and the rest reject with supported()'s reason - catch it and leave
      the feature out. */
  live: {
    /** reason, when live is false, is why - tell the user rather than hide the feature:
        "web" | "app-too-old" (AppFold needs an update) | "unavailable" | "off-in-settings" |
        "not-consented" | "ios-too-old" | "android-too-old" (more may come). consent is where the
        person stands on this app's live updates: "allowed", "declined" (start rejects with code
        "not-consented"; they can turn it on in the app's settings), "not-asked" (the first start
        asks), or "pending" (server.ts's start asked; AppFold shows them the question). */
    supported(): { live: boolean; island: boolean; frequent: boolean; reason?: AppFoldSurfaceReason; consent: "allowed" | "declined" | "not-asked" | "pending" };
    /** Checks the spec and draws every size into target (a new div at the end of the page by
        default). Throws code "surface_invalid" with .errors [{path, message}], all at once. */
    preview(spec: AppFoldLiveSpec, target?: Element | string): HTMLElement;
    /** From a tap only: the first start asks the person. The same key again gives back the running one.
        channel names a group server.ts updates together: ctx.live.channel(name).update({data}). */
    start(spec: AppFoldLiveSpec & { key?: string; channel?: string; stale?: number; relevance?: number }): Promise<AppFoldLiveHandle>;
    list(): Promise<AppFoldLiveHandle[]>;
    get(key: string): Promise<AppFoldLiveHandle | null>;
    /** Each tap on one of the app's buttons, once - including taps made while the app was closed.
        server.ts's onSurfaceAction(evt, ctx) hears the same tap at once. Returns a function that stops it. */
    on(event: "action", fn: (evt: AppFoldSurfaceAction) => void): () => void;
  };
  /** Home-screen and lock-screen widgets, the same way: a template and the app's data. */
  widgets: {
    supported(): { widgets: boolean; reason?: AppFoldSurfaceReason };
    preview(spec: AppFoldWidgetSpec, target?: Element | string): HTMLElement;
  };
  geocode(q: string): Promise<{ label: string; lat: number; lon: number }[]>;
  /** http(s), or mailto: for a prefilled email. Rejects on anything else - and on
      mailto: in older phone apps, so a mail button needs a fallback. */
  openUrl(url: string): Promise<true>;
  /** Customers of a Facebook Page or Instagram account connected to this app (customer_messages). */
  customers: {
    /**
     * From a tap, for the app's owner: opens AppFold's Settings > Connected
     * accounts with this app chosen, to connect a Facebook Page. Rejects for
     * anyone else. Replying is server.ts's ctx.customers.reply.
     */
    connect(): Promise<true>;
  };
  /** Save/share a file the app made: true once saved or shared, false on a cancel. */
  saveFile(
    data: Blob | ArrayBuffer | ArrayBufferView | string,
    filename: string,
    options?: { type?: string },
  ): Promise<boolean>;
  online(): boolean;
  onConnectionChange(fn: (online: boolean, info: { pending: boolean }) => void): () => void;
  db: {
    select<T = AppFoldRow>(table: string, query?: AppFoldQuery): Promise<T[]>;
    insert<T = AppFoldRow>(table: string, row: Record<string, any>): Promise<T>;
    insert<T = AppFoldRow>(table: string, rows: Record<string, any>[]): Promise<T[]>;
    update<T = AppFoldRow>(table: string, id: string, patch: Record<string, any>): Promise<T>;
    remove(table: string, id: string): Promise<unknown>;
    /** By meaning, best first, with _score (1 = same meaning). Needs the "search" capability, a
        connection, and the table opted in by a migration: select appfold_search('notes', 'title', 'body'). */
    search<T = AppFoldRow>(table: string, text: string, query?: Omit<AppFoldQuery, "order">): Promise<(T & { _score: number })[]>;
    /** Rows closest in meaning to the row `id` of the same table, not including it. */
    similar<T = AppFoldRow>(table: string, id: string, query?: Omit<AppFoldQuery, "order">): Promise<(T & { _score: number })[]>;
    /** A write queued offline that the server refused when it replayed - the live write's code and message. Returns a function that stops it. */
    onRefused(
      fn: (refusal: { table: string; op: "insert" | "update" | "remove"; ids: string[]; code: string | null; message: string }) => void,
    ): () => void;
    watch<T = AppFoldRow>(table: string, query: AppFoldQuery, cb: (rows: T[], info: { stale: boolean }) => void): () => void;
    tables(): Promise<{ name: string; columns: { name: string; type: string }[] }[]>;
  };
  /**
   * Another app's tables through a data link: `appfold.json` declares
   * `"links": {"board": {"app": "<app id>", "tables": {"tickets": ["read"]}}}`
   * and the owner of both apps allows it. Each person reads only what they
   * could see in that app themselves; nobody else's rows, ever. A table
   * listed with "add" or "edit" can be written too, as the person, under
   * that app's own rules - one row per call.
   */
  links(name: string): AppFoldLink;
  kv: {
    get<T = any>(key: string): Promise<T | null>;
    set(key: string, value: any): Promise<true>;
    remove(key: string): Promise<true>;
  };
  /**
   * Where the person was, for when the system ends the app's page (a phone
   * short of memory, a crash, an update). load() once at the start, put the
   * state back, then keep(() => state): it is saved as the app is left and
   * every few seconds. JSON, at most 256 KB, on this device only. Return null
   * when there is nothing to come back to (the game is over, the form sent).
   */
  resume: {
    load<T = any>(): Promise<T | null>;
    keep(state: () => unknown): void;
  };
  /**
   * Files this device keeps for the app and the signed-in person - a cache, a
   * recording not yet sent. Up to 100 MB each, bounded otherwise only by the
   * device's free space. Never synced; gone at sign-out and when the app is
   * removed. Not in Explore or on a public link. Names: 1-200 of A-Z a-z 0-9
   * . _ - with "/" between folders. Errors carry {status, code}.
   */
  localFiles: {
    supported(): boolean;
    write(
      name: string,
      data: Blob | ArrayBuffer | ArrayBufferView | string,
      options?: { append?: boolean }
    ): Promise<{ name: string; size: number; modified: number }>;
    /** null when there is no such file. The type comes from the extension unless given. */
    read(name: string, options?: { type?: string }): Promise<Blob | null>;
    /** Sorted by name; modified is milliseconds since 1970. */
    list(prefix?: string): Promise<{ name: string; size: number; modified: number }[]>;
    /** True if there was a file to remove. */
    remove(name: string): Promise<boolean>;
    /** Bytes this app keeps here, and what the device has left (null when unknown). */
    usage(): Promise<{ used: number; free: number | null }>;
  };
  /**
   * A signing key this device keeps for the app and the signed-in person -
   * P-256 ECDSA with SHA-256. The app never sees the private key. The same key
   * after app and AppFold updates; a new one after sign-out, an account
   * switch, or the app being removed. Not in Explore or on a public link.
   */
  keys: {
    supported(): boolean;
    /** Created on first use. */
    publicKey(name?: string): Promise<{ kty: "EC"; crv: "P-256"; x: string; y: string }>;
    /** Raw r||s (64 bytes), base64url without padding. A string is signed as UTF-8. At most 64 KB. */
    sign(data: string | ArrayBuffer | ArrayBufferView, name?: string): Promise<string>;
    /** True if there was a key to remove. */
    remove(name?: string): Promise<boolean>;
  };
  files: {
    /**
     * Private to the uploader (and the owner) unless `shared`: then everyone in
     * the app lists and opens it - a cookbook's recipe photos, a team board -
     * and the uploader, the owner and the editors delete it. Decided here, per
     * file. Check supportsShared() after ready(); an older AppFold rejects a
     * shared upload.
     *
     * Or `row`: the file is that row's - photos of a thing belong to its row.
     * Whoever the table's policy lets read the row lists and opens it, whoever
     * it lets update the row deletes it, and it follows the row at once; when
     * the row is deleted the file falls back to private. Attaching needs the
     * right to update the row; not together with `shared`. Check supportsRow().
     */
    upload(
      file: File | Blob,
      options?: { shared?: boolean; row?: { table: string; id: string } }
    ): Promise<{ id: string; filename: string; shared: boolean; row: { table: string; id: string } | null; [k: string]: any }>;
    supportsShared(): boolean;
    supportsRow(): boolean;
    objectUrl(fileId: string): Promise<string>;
    list(): Promise<any[]>;
    /** A stored file's bytes, up to 100 MB; check supportsRead() after ready(). */
    supportsRead(): boolean;
    read(fileId: string, options?: { onProgress?: (p: { loaded: number; total: number }) => void }): Promise<Blob>;
    /** Download/share a stored file without the app holding it: true saved, false cancelled. */
    supportsSave(): boolean;
    save(fileId: string, options?: { filename?: string }): Promise<boolean>;
    /**
     * Removes a stored file for good: the uploader and the owner delete any,
     * editors also shared ones; anyone else gets 404. Check supportsDelete()
     * after ready(); an older AppFold rejects with "files_delete_unsupported".
     */
    supportsDelete(): boolean;
    delete(fileId: string): Promise<{ deleted: string }>;
    /**
     * Switches a file between private and shared, either way: its uploader and
     * the owner only (others get 403 "file_sharing_denied", or 404 if they cannot
     * see it). Check supportsSetShared() after ready(); an older AppFold rejects
     * with "files_set_shared_unsupported".
     */
    supportsSetShared(): boolean;
    setShared(fileId: string, shared: boolean): Promise<{ id: string; shared: boolean; [key: string]: any }>;
  };
  /**
   * Long videos: a ten-minute phone video, 2 GB and more. Uploaded in parts
   * that survive a dropped connection (it waits and carries on by itself)
   * and a reload (the same file uploaded again carries on from where it
   * stopped), then prepared on AppFold's servers - a few minutes - into a
   * stream that starts at once and seeks without downloading the whole
   * file. A video is one of the app's files: `shared` and `row` as
   * files.upload, files.delete deletes it. Store its `id` in a row. Errors
   * carry a code and a sentence for the person as their message
   * ("video_too_long", "video_storage_full", "not_a_video", "no_picture",
   * "video_removed" for a deleted one, ...): show it.
   * Use pick: in AppFold's phone apps the phone sends the video itself, and
   * goes on with the app closed; upload(File) is for browsers only
   * ("video_use_pick" on a phone). AppFold keeps the streams, not the
   * original: reading the file later gives an MP4 of the best quality.
   */
  video: {
    /** After ready(): whether this AppFold has videos ("video_unsupported" otherwise). */
    supported(): boolean;
    /** Opens the picker (call from a tap) and uploads what is picked; null if nothing was. Where it was filmed is always removed first; what is played back never carries it. */
    pick(options?: AppFoldVideoUploadOptions): Promise<AppFoldVideo | null>;
    upload(file: File | Blob, options?: AppFoldVideoUploadOptions): Promise<AppFoldVideo>;
    get(videoId: string): Promise<AppFoldVideo>;
    /** Resolves once it can be played; rejects with code "video_failed" and a sentence if it never will. */
    ready(videoId: string, options?: { onStatus?: (video: AppFoldVideo) => void; signal?: AbortSignal }): Promise<AppFoldVideo>;
    /**
     * Plays the video in a <video> element: stream, poster, the quality that
     * fits. Waits while it is prepared, telling onStatus. Returns the
     * function that stops it - a React effect's cleanup as it stands.
     */
    attach(el: HTMLVideoElement, videoId: string, options?: { onStatus?: (video: AppFoldVideo) => void }): () => void;
  };
  /**
   * Sound next to video, in the same API: everything AppFold.video does, for
   * a video, a sound (a song, a voice memo, a podcast; up to 4 hours) or
   * either, by `accept`. A sound is streamed as AAC, with its cover picture
   * as the poster when it has one (poster_url null otherwise); play it in an
   * <audio>. The error codes are video's, in sentences that say "sound".
   * upload(blob, {accept: "audio"}) is how a recording the app made goes up;
   * on a phone, up to 100 MB. An AppFold phone app too old to add sounds
   * gives supported("audio") false and refuses with "video_unsupported".
   */
  media: {
    /** After ready(): whether this AppFold can add `accept` (default "any"). */
    supported(accept?: "video" | "audio" | "any"): boolean;
    pick(options?: AppFoldMediaUploadOptions): Promise<AppFoldVideo | null>;
    upload(file: File | Blob, options?: AppFoldMediaUploadOptions): Promise<AppFoldVideo>;
    get(fileId: string): Promise<AppFoldVideo>;
    ready(fileId: string, options?: { onStatus?: (media: AppFoldVideo) => void; signal?: AbortSignal }): Promise<AppFoldVideo>;
    /** Plays it in a <video> or an <audio>; returns the function that stops it. */
    attach(el: HTMLVideoElement | HTMLAudioElement, fileId: string, options?: { onStatus?: (media: AppFoldVideo) => void }): () => void;
  };
  fn: { call<T = any>(name: string, args?: any): Promise<T> };
  notify: {
    /** `row` and `push: false` need app updates on (else app_updates_off); `inboxed` is set when they are. */
    send(msg: { to: string | string[] | "self" | "members"; title: string; body?: string; data?: any; kind?: string; row?: { table: string; id: string | number }; push?: boolean }): Promise<{ sent: number; skipped: number; inboxed?: number }>;
    /** Takes back the app's updates about a row from every inbox and icon count. */
    withdraw(options: { row: { table: string; id: string | number } }): Promise<{ withdrawn: number }>;
    onOpen(cb: (data: any) => void): () => void;
    status(): Promise<{ supported: boolean; permission: string; enabled: boolean; muted: boolean }>;
    enable(): Promise<{ supported: boolean; permission: string; enabled: boolean; muted: boolean }>;
    disable(): Promise<{ supported: boolean; permission: string; enabled: boolean; muted: boolean }>;
  };
  realtime: {
    publish(topic: string, data: any): Promise<unknown>;
    subscribe(topic: string, cb: (data: any, event: { kind: "broadcast" | "table"; topic: string }) => void): () => void;
  };
  /**
   * The motion sensors. No capability; iOS asks the person itself, and only
   * from a tap - call request() inside the click handler, before any await.
   */
  motion: {
    request(): Promise<{ granted: boolean; supported: boolean }>;
    /** Readings as they come (~60/s) until stop(). None without sensors, or on iOS before request(). */
    watch(cb: (m: AppFoldMotion) => void): () => void;
  };
  /**
   * Where the device is. No capability: the person is asked once for this
   * app ("Let “App” use your location?") and the answer stands - they change
   * it in Settings > App Permissions. Only while the app is open. Errors
   * carry a code: "location_denied" (they said no), "location_off" (off for
   * AppFold or the browser), "location_timeout", "location_unavailable",
   * "location_unsupported".
   */
  location: {
    request(): Promise<{ granted: boolean; supported: boolean }>;
    /** One fix. At the timeout (default 15000 ms) the best so far, or location_timeout. */
    getCurrentPosition(options?: { accuracy?: AppFoldLocationAccuracy; timeout?: number }): Promise<AppFoldPosition>;
    /** Fixes as the device moves until stop(). onError ends the watch for location_denied and location_off. */
    watch(
      cb: (position: AppFoldPosition) => void,
      options?: { accuracy?: AppFoldLocationAccuracy; onError?: (error: Error & { code: string }) => void },
    ): () => void;
  };
  /**
   * The person's Google Calendar and Outlook, on phones and in a browser.
   * Capability "calendar" to read, "calendar_write" to add, "calendar_edit_all"
   * with it to change and delete events the app did not add; the person links
   * an account once, is asked once for each per app, and picks which
   * calendars this app sees. Declined and cancelled events are left out. A
   * draft sees a made-up week (access().sample). Errors carry a code -
   * "calendar_denied", "calendar_write_denied", "calendar_reconnect",
   * "calendar_none_chosen", "calendar_unsupported", "calendar_undeclared",
   * "calendar_not_yours", "calendar_not_found", "calendar_read_only",
   * "calendar_bad_request", "calendar_failed", "calendar_edit_all_denied",
   * "calendar_not_editable", "calendar_notes_locked", "calendar_refused".
   */
  calendar: {
    /** How things stand. Never asks. */
    access(): Promise<AppFoldCalendarAccess>;
    /** Asks for what is unanswered, or for an ended link to be made again: read unless false, write and editAll (which asks for write too) only if true. Call it from a tap. */
    request(options?: { read?: boolean; write?: boolean; editAll?: boolean }): Promise<AppFoldCalendarAccess>;
    getCalendars(): Promise<AppFoldCalendar[]>;
    /** At most 366 days; truncated when there were too many to send. missing: accounts that did not answer - say so on screen, the rest is not the whole day. A date alone is that day's midnight here. */
    getEvents(options: {
      from: AppFoldCalendarDate;
      to: AppFoldCalendarDate;
      calendars?: string[];
    }): Promise<{ events: AppFoldCalendarEvent[]; truncated: boolean; missing: AppFoldCalendarMissing[] }>;
    /** What this app last read changed, or what it may see. Within about a minute, while on screen. Read again. */
    onChange(cb: () => void): () => void;
    createEvent(event: AppFoldCalendarInput & { calendarId?: string }): Promise<AppFoldCalendarEvent>;
    /** Only an event whose canEdit is true; one time of a repeating event, never the series. To move one give start (and end). */
    updateEvent(id: string, patch: Partial<AppFoldCalendarInput>): Promise<AppFoldCalendarEvent>;
    /** Only an event whose canDelete is true. There is no undo: ask first. */
    deleteEvent(id: string): Promise<unknown>;
    /** Shows the person what this app may see, to change it. Call it from a tap. */
    manage(): Promise<unknown>;
  };
  /**
   * The person's own Outlook Inbox, to read. Capability "mail"; the person
   * links a mailbox once and is asked once per app whether it may read it. A
   * draft sees a made-up Inbox (access().sample). Errors carry a code -
   * "mail_denied", "mail_reconnect", "mail_none_chosen", "mail_unsupported",
   * "mail_undeclared", "mail_not_found", "mail_bad_request", "mail_failed",
   * "mail_send_denied", "mail_mark_denied", "mail_refused". Sending is
   * compose(), and the person does it. Nothing deletes or moves a message.
   */
  mail: {
    /** How things stand. Never asks. */
    access(): Promise<AppFoldMailAccess>;
    /** Asks for what is unanswered, or for an ended link to be made again. Call it from a tap. */
    request(): Promise<AppFoldMailAccess>;
    accounts(): Promise<{ id: string; title: string; source: "microsoft" }[]>;
    /** Newest first, 25 unless told otherwise, 100 at most. */
    messages(options?: {
      mailbox?: string;
      unread?: boolean;
      from?: Date | string | number;
      to?: Date | string | number;
      limit?: number;
      after?: string | null;
    }): Promise<AppFoldMailPage>;
    /** Words in the whole Inbox. It cannot be paged, only narrowed. */
    search(words: string, options?: { mailbox?: string; limit?: number }): Promise<AppFoldMailPage>;
    /** A message's conversation, oldest first. Takes its thread, not its id. */
    thread(id: string): Promise<{ messages: AppFoldMailFullMessage[]; more: boolean }>;
    /**
     * Opens a message on AppFold's own sheet for the person to look over,
     * change and send; the app can never send by itself. Capability
     * "mail_send". Call it from a tap. Resolves once they sent it or closed
     * it; unsure is true when nobody can tell whether it went.
     */
    compose(
      message:
        | { to?: string | string[]; cc?: string | string[]; subject?: string; body?: string }
        | { reply: string; to?: string | string[]; cc?: string | string[]; body?: string }
    ): Promise<{ sent: boolean; unsure?: true; sample?: true }>;
    /**
     * Marks messages of the Inbox read, or unread with false: one message's
     * id, or up to 100. Capability "mail_mark" beside "mail". Call it from a
     * tap: the first time, the person is asked. Throws when none could be marked.
     */
    markRead(ids: string | string[], read?: boolean): Promise<{ marked: string[]; failed: { id: string; code: string }[] }>;
    /** Shows the person what this app may do with their mail, to change it. Call it from a tap. */
    manage(): Promise<unknown>;
  };
  /**
   * The camera. getUserMedia({ video: true }) works everywhere once the app
   * declares "camera"; request() asks without opening it. capture() is
   * AppFold's own camera with manual controls - the phone apps only: check
   * supportsPro() after ready() and keep a fallback.
   */
  camera: {
    request(): Promise<{ granted: boolean }>;
    supportsPro(): boolean;
    devices(): Promise<AppFoldCameraDevices>;
    /** null when the person closed the camera without a photo. */
    capture(options?: AppFoldCaptureOptions): Promise<AppFoldShot | null>;
  };
  /**
   * Photos the person picks, stored in the app's files. No capability. EXIF
   * (metadata.source "library") in the phone apps; elsewhere source is "browser".
   * Call from a tap, before any other await.
   */
  photos: {
    pick(options?: {
      limit?: number;
      shared?: boolean;
      row?: { table: string; id: string };
      /** Asks the person once whether this app may have where photos were taken. */
      location?: boolean;
    }): Promise<{ photos: { file: AppFoldStoredFile; metadata: AppFoldPhotoMetadata }[] }>;
  };
  /**
   * The bundle's media an app opted out of downloading at open, with
   * <meta name="appfold:lazy" content="audio/"> in index.html - fetched when
   * first played instead. Download what must play offline while there is signal.
   */
  bundle: {
    /** Every media file under a prefix ("audio/en/"), or each listed path, onto this device. */
    download(
      what: string | string[],
      opts?: { onProgress?: (p: { done: number; total: number }) => void },
    ): Promise<{ done: number; total: number }>;
    /** A URL an <audio> or <video> can play for one bundle file. */
    url(path: string): Promise<string>;
  };
  /** A game's fixed-step loop and its input; draws nothing, so any renderer uses it. */
  game: {
    loop(opts: {
      /** Every step, in seconds of game time (opts.step, 1/60 by default) - however fast the screen is. */
      update(dt: number): void;
      /** Once a frame; alpha (0..1) is how far into the next step it is, for gliding between them. */
      render?(alpha: number): void;
      step?: number;
      /** The most one frame catches up, in seconds (0.25). */
      maxFrame?: number;
      /** The page was hidden (locked, switched away): the loop has stopped asking for frames. */
      pause?(): void;
      resume?(): void;
    }): { start(): void; stop(): void; running(): boolean };
    /** Keys by KeyboardEvent.code ("ArrowLeft", "KeyW", "Space"); pointers in the element's CSS pixels. */
    input(el?: HTMLElement): {
      /** Held now. "Pointer" is any finger or button down. */
      down(code: string): boolean;
      /** Each press once, then false until the next; "Pointer" for a tap or click. */
      pressed(code: string): boolean;
      pointer(): { x: number; y: number; down: boolean };
      pointers(): { id: number; x: number; y: number }[];
      stop(): void;
    };
  };
  /** What a builder panel saved: settings/<name>.js, which the app must load itself. */
  settings<T = any>(name: string): T | null;
  /** Needs the "speech" capability. Voice/language/rate usually come from AppFold.settings("voice"). */
  speech: {
    /** What to play for a line the voice studio looks after: the recording, else live speech. A URL. */
    source(opts: { language: string; text: string; clip?: string; settings?: string }): Promise<string>;
    synthesize(opts: {
      text: string;
      voice?: string;
      language?: string;
      rate?: number;
      format?: "mp3" | "opus" | "wav" | "pcm";
      /** Word -> a language ("is-IS", multilingual voices) or IPA, for names not in the voice's language. */
      pronounce?: Record<string, string>;
    }): Promise<{
      contentType: string;
      voice: string;
      language: string;
      bytes(): Uint8Array;
      blob(): Blob;
      objectUrl(): string;
    }>;
  };
  /**
   * A hands-free voice session that carries on with the phone locked (the
   * iOS app; rejects with code "voice_unsupported" elsewhere). Needs the
   * "voice" capability, open per app while it is being tried; the person is
   * asked every time. The shell records each turn into send.table and plays
   * the rows the hear sources match.
   */
  voice: {
    available(): Promise<boolean>;
    session(opts: {
      title: string;
      send: {
        table: string;
        file: string;
        row?: Record<string, unknown>;
        sign?: { key: string; column: string; label: string; device: string; fields: string[] };
      };
      hear: AppFoldVoiceHear | AppFoldVoiceHear[];
      pauseMs?: number;
      idleMinutes?: number;
      onState?: (state: AppFoldVoiceState) => void;
    }): Promise<{ state(): AppFoldVoiceState | null; end(): Promise<void>; skip(): Promise<void> }>;
    end(): Promise<void>;
    skip(): Promise<void>;
    state(): Promise<AppFoldVoiceState | { phase: "off" }>;
    onState(fn: (state: AppFoldVoiceState) => void): () => void;
  };
  /** Messaging: chats between the people in this app. See the chat pieces below. */
  chat: AppFoldChat;
}

declare const AppFold: AppFoldSDK;

/** A template from the 'surfaces' section, its data, and only the regions to change. */
/** Why a phone will not show a Live Activity or a widget; a string so a newer reason still reads. */
type AppFoldSurfaceReason = "web" | "app-too-old" | "unavailable" | "off-in-settings" | "not-consented" | "ios-too-old" | "android-too-old" | (string & {});

interface AppFoldLiveSpec {
  template: string;
  data: Record<string, unknown>;
  /** Laid over the template's layout region by region; null removes a region. */
  layout?: Record<string, unknown>;
  theme?: { accent?: string; icon?: string; name?: string };
  actions?: {
    id: string; label: string; symbol?: string;
    /** success is green, destructive red; style is the older name (plain is neutral). */
    tone?: "primary" | "success" | "destructive" | "neutral"; style?: "primary" | "plain" | "destructive";
    effect?: string; by?: number | string; open?: true | string;
    /** Shown on the button while its tap is under way ("Approving…"); what the card says once the tap ended it ("Approved"). */
    pendingLabel?: string; outcome?: string;
  }[];
  /** Data keys the phone hides while locked: money, health, people's names. */
  sensitive?: string[];
}
interface AppFoldLiveHandle {
  id: string;
  key: string;
  template: string;
  state: "active" | "stale" | "ended" | (string & {});
  data: Record<string, unknown>;
  /** New data, whole; alert is silent unless the person turned alerts on. */
  update(change: { data: Record<string, unknown>; stale?: number; alert?: { title: string; body: string } }): Promise<AppFoldLiveHandle>;
  end(options?: { data?: Record<string, unknown>; dismiss?: "now" | "4h" | number | Date }): Promise<AppFoldLiveHandle>;
}
/** A button tap: data is the activity's after the button's effect, item the row a list's button was on. */
interface AppFoldSurfaceAction {
  id: string;
  surface: "live";
  /** The activity's id; null for one that had already gone. */
  activity: string | null;
  key: string;
  action: string;
  item?: number;
  data: Record<string, unknown>;
  at: number;
  /** A sign button's only (started by the person's own token): the row the phone inserted under their Face ID, or why it did not. */
  sign?: { ok: true; row: string } | { ok: false; error: "no_key" | "refused" | "signed_out" | "failed" | "unsupported" };
}
interface AppFoldWidgetSpec extends Omit<AppFoldLiveSpec, "sensitive" | "theme"> {
  /** The sizes to draw; every one the template comes in by default. */
  families?: string[];
  theme?: { accent?: string; icon?: string; name?: string; background?: "system" | "accent" };
}

interface AppFoldVoiceHear {
  table: string;
  where?: Record<string, string | number | boolean>;
  file: string;
  text?: string;
  expires?: string;
}

interface AppFoldVoiceState {
  phase: "listening" | "hearing" | "sending" | "waiting" | "speaking" | "paused" | "ended";
  turns: number;
  title: string;
  detail?: string;
  reason?: string;
}

// ---- Messaging: AppFold.chat and the chat pieces --------------------------
// docs/messaging-design.md. The pieces are HTML elements any app can put on
// a page - <af-messages>, <af-chat-list>, <af-chat>, <af-chat-thread>,
// <af-chat-composer>, <af-chat-button>, <af-chat-badge> - or, in React,
// `import { Messages, Chat, ChatButton } from "appfold/chat"`. Each fills the
// box it is given. Where no shell answers chat (a build, a preview) they run
// on sample conversations, never real ones.
// Drawn as AppFold's own chats are (a row per message: face, name and time
// over the words). Styled from outside with --af-chat-* variables (colours,
// font) and ::part(bubble | bubble-mine | header | composer | day-divider):
// `appfold skill messaging styling`.

interface AppFoldChatPerson {
  id: string;
  name: string;
  /** A URL usable in <img>, or null. */
  avatar: string | null;
  blocked?: boolean;
}

interface AppFoldChatMessage {
  /** Made on the device; the same through every status. */
  id: string;
  /** The server's order in the chat; null until it has the message. */
  seq: number | null;
  from: AppFoldChatPerson | "app";
  /** True for the person's own messages. */
  mine: boolean;
  text: string;
  photos: { url: string; thumb?: string; type?: string; size?: number }[];
  /** A custom card; `text` is what shows wherever it cannot be drawn. */
  card?: AppFoldChatCard;
  /** ISO time. */
  sentAt: string;
  status: "sending" | "waiting" | "failed" | "sent" | "delivered" | "read";
  /** Why it was not sent, in plain words, shown as is. Only when status is "failed". */
  error?: string;
  /** 0..1 while photos are being sent. */
  progress?: number;
  deleted?: boolean;
  /** A grey line ("Anna left") rather than something someone wrote. */
  system?: { type: "created" | "added" | "removed" | "left" | "joined" | "renamed" | "app-off"; by?: AppFoldChatPerson; users?: AppFoldChatPerson[]; title?: string };
  /** The seq this message answers (send({ replyTo })). */
  replyTo?: number | null;
  /** What it answers, as the thread quotes it; deleted when that message is gone. */
  quote?: { seq: number; from: string | null; text: string | null; kind: "text" | "photo" | "voice" | "card"; deleted: boolean } | null;
  /** One emoji per person: who left each, by person id. */
  reactions?: { emoji: string; by: string[] }[];
  /** ISO time of the last edit, when its sender changed the words. */
  editedAt?: string | null;
}

interface AppFoldChatState {
  loading: boolean;
  /** Plain words when the messages could not be loaded. */
  error: string | null;
  more: boolean;
  online: boolean;
  canSend: boolean;
  gone: boolean;
  /** Who is typing in this chat now, never you nor someone you blocked. Changes on its own: watch() calls again. */
  typing: { id: string; name: string }[];
}

interface AppFoldConversation {
  id: string;
  kind: "direct" | "group" | "app";
  key: string | null;
  title: string;
  photo: string | null;
  members: AppFoldChatPerson[];
  unread: number;
  lastMessage: AppFoldChatMessage | null;
  muted: boolean;
  iAmAdmin: boolean;
  canSend: boolean;
  appMessages: "on" | "quiet" | "off";

  messages(opts?: { before?: number; limit?: number }): Promise<AppFoldChatMessage[]>;
  /** Live, oldest first. Returns a stop function. */
  watch(cb: (messages: AppFoldChatMessage[], state: AppFoldChatState) => void, opts?: { limit?: number }): () => void;
  /**
   * Returns at once with status "sending" (or "waiting" offline); watch() shows
   * it move on. Throws, with words to show, only for what can be known first:
   * nothing to send, a photo too big (25 MB) or not a photo.
   */
  /** A card's closesAt (ISO, in the future) ends it then, with no timer in the app. */
  /** replyTo: the seq of the message this answers; the thread quotes it. */
  send(input: { text?: string; photos?: (File | Blob)[]; card?: { type: string; data: any; text: string; closesAt?: string }; replyTo?: number }): AppFoldChatMessage;
  retry(messageId: string): Promise<unknown>;
  cancel(messageId: string): Promise<unknown>;
  /**
   * Your own message, gone for everyone with no trace (the others' open
   * chats drop it live). `everyone: false` is only for old callers: it
   * hides one message for you.
   */
  delete(seq: number, opts?: { everyone?: boolean }): Promise<unknown>;
  /** New words for your own text message: shown at once, put back if refused. Everyone sees editedAt. */
  edit(seq: number, text: string): Promise<unknown>;
  /** One emoji per person: another replaces yours, null takes it back. Shown at once, put back if refused. */
  react(seq: number, emoji: string | null): Promise<unknown>;
  /**
   * For your own composer: call it as the words change (it tells the others
   * at most every 3 s) and with false when the box empties. Sending stops it.
   * The pieces' composer does this already.
   */
  typing(on?: boolean): void;
  /** The pieces do this when the newest message is on screen. */
  read(upToSeq: number): Promise<unknown>;
  /** An ISO time, or null to unmute. */
  mute(until: string | null): Promise<unknown>;
  /** The app's own messages in this chat: on, without notifications, or off. */
  appMessages(mode: "on" | "quiet" | "off"): Promise<unknown>;
  leave(): Promise<unknown>;
  add(userIds: string[]): Promise<unknown>;
  remove(userId: string): Promise<unknown>;
  rename(title: string): Promise<unknown>;
  report(seq: number, reason: "illegal" | "adult" | "harassment" | "scam" | "other", opts?: { context?: boolean }): Promise<unknown>;
}

/** A card as it reaches the device (chat.json declares its type and buttons). */
interface AppFoldChatCard {
  type: string;
  data: any;
  /** The plain words: shown wherever the card cannot be drawn, and in the chat list. */
  text: string;
  /** Closed by the app, or past closesAt: its buttons answer "This has ended." */
  closed?: boolean;
  closesAt?: string | null;
  /** True when server code wrote data, so it can be trusted. */
  byApp?: boolean;
  /** This person's own state, from the last `mine` a button's function returned. */
  mine?: any;
}

/** What a card's renderer is handed. */
interface AppFoldCardProps {
  card: AppFoldChatCard & { closed: boolean; mine: any };
  message: { id: string; seq: number | null; from: { id: string; name: string } | "app" | null; sentAt: string | null; mine: boolean };
  /** iAmAdmin: this person is an admin of the group, so may end what it holds (a poll). */
  conversation: { id: string; key: string | null; kind: "direct" | "group" | "app"; iAmAdmin: boolean };
  /**
   * Runs the button's function (chat.json `actions`) on the server as this
   * person. The chat dims the card while it works and shows a plain
   * sentence under it if it fails ("That didn't work. Try again."; what the
   * function threw goes to the console, never to people), so this never
   * rejects for that: it resolves { ok: false, error } with that sentence.
   */
  act(action: string, args?: any): Promise<{ ok: true; card: AppFoldChatCard | null; message: string | null } | { ok: false; error: string }>;
  /** For a renderer that fails after it drew (an async error): the card's text is drawn instead. */
  fail(error: unknown): void;
}

interface AppFoldChat {
  me(): Promise<AppFoldChatPerson>;
  /** People in this app the person may message. */
  people(q?: string): Promise<AppFoldChatPerson[]>;
  /** Newest activity first. */
  list(): Promise<AppFoldConversation[]>;
  watchList(cb: (conversations: AppFoldConversation[]) => void): () => void;
  /** Get or create. */
  open(
    opts:
      | { with: string; key?: string; title?: string }
      | { members: string[] | "all"; title?: string; key?: string }
      | { id: string },
  ): Promise<AppFoldConversation>;
  /** The invite sheet, for someone not in the app yet. */
  invite(opts?: { conversation?: string }): Promise<unknown>;
  /** A chat notification was tapped. */
  onOpen(cb: (conversation: AppFoldConversation) => void): () => void;
  /** Unread messages across chats (muted ones left out). A key ending in ":" matches every key it starts. */
  watchUnread(cb: (count: number) => void, filter?: { key?: string; kind?: "direct" | "group" | "app" }): () => void;
  /**
   * The chat an element of the app's sits in, or null: a button in the
   * composer's "+" menu (slot="composer-actions") asks this to know where to
   * send. Works under <af-chat>, <af-messages> (the chat that is open) and an
   * <af-chat-button>'s sheet.
   */
  conversationOf(el: Element): Promise<AppFoldConversation | null>;
  cards: {
    /**
     * How a card type draws, without React (React: defineCard from "appfold/chat").
     * render returns an optional cleanup; update, if given, is called with new
     * props instead of cleanup + render. If render throws, the card's text shows.
     * Returns a function that takes the definition away.
     */
    define(
      type: string,
      renderer:
        | ((el: HTMLElement, props: AppFoldCardProps) => void | (() => void))
        | { render(el: HTMLElement, props: AppFoldCardProps): void | (() => void); update?(el: HTMLElement, props: AppFoldCardProps): void },
    ): () => void;
  };
  /** True when this frame shows sample conversations (nothing real is sent). */
  isSample(): Promise<boolean>;
  /** For a preview or a test, on the sample conversations only. */
  sample: {
    setOnline(online: boolean): Promise<void>;
    refuseNext(words?: string): Promise<void>;
    incoming(conversation: string, from: string, text: string, card?: { type: string; data?: any; closed?: boolean; mine?: any }): Promise<AppFoldChatMessage>;
    /** Someone (a member's id, or the first other member) starts typing; false, or 5 s on, stops it. */
    typing(conversation: string, from?: string, on?: boolean): Promise<void>;
    /** What a tap on a sample card answers, as the app's function would ({ update, mine, message }), or throw (people see "That didn't work. Try again.", the console what was thrown). */
    answerCards(fn: ((tap: { card: AppFoldChatCard; action: string; args: any; from: any }) => { update?: { data?: any; text?: string; closed?: boolean }; mine?: any; message?: string } | void) | null): Promise<void>;
  };
}

/** Attributes the chat pieces read. Name the chat by conversation, by chatKey (+ members), or with someone. */
interface AppFoldChatPieceProps {
  conversation?: string;
  chatKey?: string;
  members?: string[] | "all" | string;
  with?: string;
  title?: string;
  className?: string;
  style?: any;
  slot?: string;
  children?: any;
  onOpen?: (detail: { conversation: AppFoldConversation }) => void;
  onMessage?: (detail: { conversation: AppFoldConversation; message: AppFoldChatMessage }) => void;
  onUnread?: (detail: { count: number }) => void;
  onSendFailed?: (detail: { conversation: AppFoldConversation; message: AppFoldChatMessage; error: string }) => void;
}

declare module "appfold/chat" {
  type Piece<P = {}> = (props: AppFoldChatPieceProps & P) => any;
  /** Everything: the list, new chats and groups, a chat, its info. Two panes when wide. */
  export const Messages: Piece;
  /** The list of chats; kind and filter (a key prefix) narrow it. */
  export const ChatList: Piece<{ kind?: "direct" | "group" | "app"; filter?: string; selected?: string }>;
  /** One chat: header, messages, composer. header="none" drops the header. */
  export const Chat: Piece<{ header?: "none" }>;
  export const ChatThread: Piece;
  export const ChatComposer: Piece;
  /** A button ("Message Anna") that opens the chat over the app. */
  export const ChatButton: Piece;
  export const ChatBadge: Piece<{ kind?: "direct" | "group" | "app" }>;
  export const chat: AppFoldChat;
  /**
   * defineCard("game-invite", ({ card, message, act }) => <div className="p-3">…</div>):
   * how that card type draws in every chat. Each card is its own React root
   * in the page, so Tailwind and the UI kit apply; if it throws, its text shows.
   */
  export function defineCard(type: string, component: (props: Omit<AppFoldCardProps, "fail">) => any): () => void;
}

// Files imported into the code by import attribute: binary formats as
// `with { type: "bytes" }` (a Uint8Array), text formats as
// `with { type: "text" }` (a string). The agent image's types/assets.d.ts is
// the same block, for a repository whose appfold.d.ts predates it.
declare module "*.glb" { const bytes: Uint8Array; export default bytes; }
declare module "*.bin" { const bytes: Uint8Array; export default bytes; }
declare module "*.dat" { const bytes: Uint8Array; export default bytes; }
declare module "*.hdr" { const bytes: Uint8Array; export default bytes; }
declare module "*.png" { const bytes: Uint8Array; export default bytes; }
declare module "*.jpg" { const bytes: Uint8Array; export default bytes; }
declare module "*.jpeg" { const bytes: Uint8Array; export default bytes; }
declare module "*.webp" { const bytes: Uint8Array; export default bytes; }
declare module "*.gif" { const bytes: Uint8Array; export default bytes; }
declare module "*.avif" { const bytes: Uint8Array; export default bytes; }
declare module "*.mp3" { const bytes: Uint8Array; export default bytes; }
declare module "*.m4a" { const bytes: Uint8Array; export default bytes; }
declare module "*.aac" { const bytes: Uint8Array; export default bytes; }
declare module "*.wav" { const bytes: Uint8Array; export default bytes; }
declare module "*.ogg" { const bytes: Uint8Array; export default bytes; }
declare module "*.opus" { const bytes: Uint8Array; export default bytes; }
declare module "*.flac" { const bytes: Uint8Array; export default bytes; }
declare module "*.ttf" { const bytes: Uint8Array; export default bytes; }
declare module "*.otf" { const bytes: Uint8Array; export default bytes; }
declare module "*.woff" { const bytes: Uint8Array; export default bytes; }
declare module "*.woff2" { const bytes: Uint8Array; export default bytes; }
declare module "*.glsl" { const text: string; export default text; }
declare module "*.vert" { const text: string; export default text; }
declare module "*.frag" { const text: string; export default text; }
declare module "*.gltf" { const text: string; export default text; }
declare module "*.obj" { const text: string; export default text; }
declare module "*.txt" { const text: string; export default text; }
declare module "*.csv" { const text: string; export default text; }
declare module "*.md" { const text: string; export default text; }
