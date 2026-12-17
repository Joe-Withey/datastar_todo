# Datastar Todo

A todo app in about 320 lines of TypeScript, built to show what [Datastar](https://data-star.dev) gets you. No client state, no API layer, no build step. The server renders HTML and the browser shows it.

```sh
bun install
bun run dev    # http://localhost:3000
```

While it's running, keep the dev tools' Network tab open and watch how many bytes the `/subscribe` request receives per update ([why it's so few](#re-render-everything-isnt-that-wasteful)).

## The whole idea in one loop

1. The page opens one long-lived connection: `<div id="subscribe" data-init="@get('/subscribe')">`.
2. Every action is a plain `POST` (`/todos`, `/todos/:id/toggle`, `/filter/:filter`) that changes server state and replies with almost nothing.
3. Any change re-renders the **entire app** to HTML and pushes it down every open connection.
4. Datastar morphs it into the page by `id`. Only what changed is touched, so focus, cursor position and scroll survive.

That's the architecture. There's no client-side store, no fetch-then-update code, no JSON API to keep in sync with the UI, and no fine-grained updates. The `POST` handlers don't even return the new list:

```ts
"/todos/:id/toggle": {
  POST: (req) => {
    toggleTodo(Number(req.params.id));
    return new Response(null, { status: 202 }); // the new list arrives via /subscribe
  },
},
```

The UI is just attributes on HTML:

```tsx
<input
  data-bind:new-todo=""
  data-on:keydown="evt.key === 'Enter' && $newTodo.trim() && @post('/todos')"
/>
```

## Shared views for free

We never wrote a "real-time collaboration" feature. Because every change re-renders from the one `state` object and pushes to every subscriber, any number of tabs, browsers or people see the same thing, live. Open two windows and tick a box in one; it ticks in the other.

That fell out of the design. The entire pub/sub layer is a `Set` of callbacks in `state.ts`:

```ts
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); }
export function notify() { for (const fn of listeners) fn(); }
```

Even the filter (all / active / completed) is shared, because it lives in `state` too.

## Re-render everything? Isn't that wasteful?

No, because of **windowed brotli compression** on the stream.

Each `/subscribe` connection gets its own brotli compressor that stays alive for the life of the connection (`brotli.ts`). We flush after every event so it arrives immediately, but the compressor keeps its window, so it compresses each render against every render it has already sent on that connection. A re-render that's 99% the same as the last one costs almost nothing:

| What was sent (100 todos on the page) | HTML size | Bytes on the wire |
|---|---|---|
| First render on connect | ~9 KB | 655 |
| Re-render after adding a todo | ~9.2 KB | 29–43 |

So sending the whole app is about as cheap on the wire as a hand-written diff, and you never have to write the diff. The one-off page load is brotli'd too (1.4 KB → 438 bytes).

**Check it yourself:** open the browser's dev tools, go to the Network tab and reload. Then select the `/subscribe` request and leave it open while you add and tick todos. Its transferred size (not its resource size) grows by only a few dozen bytes per update, even though every update re-sends the whole app. Compare that with the size of the HTML each update would be uncompressed.

## Performance

Measured on a dev machine with `bun`, no tuning, with the test clients on the same machine (so there's no network latency in these numbers):

| | |
|---|---|
| Render the whole app, 10 todos | 0.06 ms |
| Render the whole app, 100 todos | 0.22 ms |
| Render the whole app, 1,000 todos | 0.76 ms |
| `POST` → 100 open tabs all receive the update | 15–37 ms |
| Datastar itself, over the wire | ~13 KB (brotli) |

Server-side rendering of plain HTML is fast, morphing is fast, and the bytes are tiny. There's no hydration, no virtual DOM in the browser and no JS bundle to parse beyond Datastar.

## Simplicity: the whole app

| File | Lines | What it does |
|---|---|---|
| `server.tsx` | 65 | Routes: page, `/subscribe`, three `POST`s |
| `state.ts` | 48 | State, mutations, the 3-line pub/sub |
| `brotli.ts` | 50 | Compression for the page and the stream |
| `index.tsx` | 27 | The HTML shell |
| `components/` | 92 | `App`, `NewTodo`, `TodoList`, `Filters`, `SlowToggle` |

Styling is [Pico CSS](https://picocss.com)'s classless build: one `<link>`, zero class names, so the only attributes you see in the markup are Datastar's.

## Dependencies

- **Browser:** Datastar and Pico from a CDN. No `npm install` for the front end, no bundler, no build step.
- **Server:** 3 packages, **zero transitive dependencies**:
  - `@starfederation/datastar-sdk`: formats the SSE events and reads signals.
  - `preact` + `preact-render-to-string`: JSX → HTML string on the server. Nothing from Preact ships to the browser.
- **Bun built-ins:** the router (`Bun.serve` routes), TypeScript and JSX, and brotli (`node:zlib`).

`@types/bun` is the only dev dependency, and it's types only.

## Want private views? Key the state by session

Everything is shared because there's one `state` and one set of listeners. To give each user their own view, key both by a session id from a cookie. The architecture doesn't change at all:

```ts
const sessions = new Map<string, { state: State; listeners: Set<() => void> }>();

function session(req: Request) {
  const id = req.cookies.get("sid") ?? crypto.randomUUID();
  req.cookies.set("sid", id, { httpOnly: true, sameSite: "lax" }); // Bun sends Set-Cookie for you
  if (!sessions.has(id)) sessions.set(id, { state: freshState(), listeners: new Set() });
  return sessions.get(id)!;
}

// /subscribe: subscribe to *your* session's listeners and render *your* state.
// POSTs: mutate session(req).state and notify only that session's listeners.
```

Mix and match by keying only what should be private. For example, keep `todos` global so everyone shares one list, but move `filter` into the session so each person filters on their own. It's the same loop: change state, notify, re-render, morph.

## Loading states: the ack drives the indicator, the stream drives the view

Every `POST` here answers with a tiny ack and leaves the real update to `/subscribe`. That split gives you loading states almost for free.

`data-indicator:saving` sets a `$saving` signal to `true` when a request from that element starts, and back to `false` when the response (the ack) finishes. Put it on the same element as the `@post`, because it only tracks that element's requests:

```tsx
<input
  data-bind:new-todo=""
  data-indicator:saving=""
  data-attr:disabled="$saving"
  data-preserve-attr="disabled"
  data-on:keydown="evt.key === 'Enter' && $newTodo.trim() && @post('/todos')"
/>
<small data-show="$saving" data-preserve-attr="style" style="display: none" aria-busy="true">
  Saving…
</small>
```

Pico draws a spinner for `aria-busy="true"`, so "Saving…" needs no CSS.

**One gotcha:** `data-attr` and `data-show` work by setting attributes (`disabled`, `style`), and every `/subscribe` patch morphs in the server's HTML, which doesn't have them. Datastar's morph removes any attribute the server didn't send, unless it's listed in `data-preserve-attr`. Without it, a patch landing mid-save would re-enable the input or un-hide "Saving…". The `style="display: none"` just keeps "Saving…" hidden until Datastar loads.

**Try it:** tick **Simulate slowness** in the header, which makes `POST /todos` sleep for 2 seconds before saving. Then add a todo: the input disables and "Saving…" spins for 2 seconds. The flag is a `$slow` signal bound to the checkbox, sent along with the `@post`, so it only slows down your tab.

So:

1. **Press Enter:** `$saving` flips on. The input disables and "Saving…" shows, instantly and without a server round-trip.
2. **The server acks:** `$saving` flips off. The ack only means "got it". It doesn't carry the new list.
3. **`/subscribe` pushes the new view** when the change is done, to this tab and every other one.

The handler chooses what the ack means by when it replies:

- **Ack after the work:** what this app does. `addTodo()` runs and notifies, then the handler returns. The indicator then covers the whole save, and the new view arrives at about the same time the spinner stops.
- **Ack immediately, work later:** for slow jobs, validate, reply, then do the work and `notify()` when it's done. The indicator only covers sending the request, so put the in-progress state in `state` instead (for example, a todo with `saving: true` that renders greyed out). Every tab then sees the pending item, and `/subscribe` replaces it with the real one when the job finishes.

Either way there's no client code that waits for a response and updates the page. The indicator is driven by the request, and the view is driven by the stream.

## What this demo doesn't do

State lives in memory, so it resets on restart. Swapping `state.ts` for a database is the obvious next step, and nothing else in the app would need to change.

## Things we don't have to worry about

- **Dependency sprawl.** 4 JavaScript packages in total: Datastar in the browser, and 3 on the server with zero transitive dependencies. There's nothing to audit, no lockfile churn and no Dependabot storms.
- **A build.** No bundler, no transpile step, no source maps, no build cache, no "works in dev, broken in prod". Bun runs the `.tsx` directly, and the browser gets Datastar from one `<script>` tag.
- **Client state.** No store, no syncing it with the server, no cache invalidation, no optimistic updates to roll back. The server's `state` is the only state.
- **An API layer.** No JSON endpoints, serializers, schemas or versioning to keep in step with the UI. The server sends the UI.
- **Hydration.** No hydration mismatches and no shipping your components to the browser twice. It's just HTML.
- **Real-time plumbing.** No WebSocket server or message broker. It's SSE over plain HTTP, and Datastar handles reconnecting.
- **Client-side routing.** URLs are real links, and the filter links just update the querystring.
- **Hard-to-test UI.** Components are functions that return HTML, so a unit test is: render a string, check the string. There's no browser, no DOM emulation and no mocked fetch. `components/TodoList.test.tsx` does it with Bun's built-in `HTMLRewriter`, so even testing adds zero dependencies:

  ```tsx
  const html = render(<TodoList todos={[{ id: 1, text: "Learn Datastar", done: true }]} />);

  test("each checkbox posts its own toggle", () => {
    expect(query(html, "input").map((i) => i.attrs["data-on:change"])).toEqual(["@post('/todos/1/toggle')"]);
  });
  ```

  Run them with `bun test`.
