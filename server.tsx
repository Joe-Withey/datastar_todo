import { render } from "preact-render-to-string";
import { ServerSentEventGenerator as dstar } from "@starfederation/datastar-sdk/web";
import Index from "./index.tsx";
import App from "./components/App.tsx";
import { state, subscribe, addTodo, toggleTodo, isFilter, setFilter, toggleSlow } from "./state.ts";
import { html, brotliStream } from "./brotli.ts";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  routes: {
    "/": (req) => {
      // A filter in the URL (bookmark, refresh) wins, so the page matches its querystring.
      const filter = new URL(req.url).searchParams.get("filter");
      if (isFilter(filter)) setFilter(filter);
      return html(req, "<!DOCTYPE html>" + render(<Index state={state} />));
    },

    "/subscribe": (req, server) => {
      server.timeout(req, 0); // long-lived SSE: don't let Bun's idle timeout close it
      let unsubscribe = () => {};
      const res = dstar.stream(
        (sse) => {
          const patch = () => sse.patchElements(render(<App state={state} />));
          patch();
          const off = subscribe(patch);
          unsubscribe = () => void off();
        },
        { keepalive: true, onAbort: () => unsubscribe() },
      );
      return brotliStream(req, res);
    },

    "/todos": {
      POST: async (req) => {
        const result = await dstar.readSignals(req);
        if (!result.success) return new Response(result.error, { status: 400 });
        const text = String(result.signals.newTodo ?? "").trim();
        if (!text) return new Response("newTodo is required", { status: 400 });
        if (state.slow) await Bun.sleep(2000); // "Simulate slowness": the input's $saving stays on meanwhile
        addTodo(text);
        // Ack by clearing the sender's input. Must be a 200: Datastar ignores the
        // body of any other status. The list itself arrives via /subscribe.
        return Response.json({ newTodo: "" });
      },
    },

    "/todos/:id/toggle": {
      POST: (req) => {
        if (!toggleTodo(Number(req.params.id))) return new Response("Not Found", { status: 404 });
        return new Response(null, { status: 202 }); // the new list arrives via /subscribe
      },
    },

    "/filter/:filter": {
      POST: (req) => {
        if (!isFilter(req.params.filter)) return new Response("Not Found", { status: 404 });
        setFilter(req.params.filter);
        return new Response(null, { status: 202 }); // the filtered list arrives via /subscribe
      },
    },

    "/slow": {
      POST: () => {
        toggleSlow();
        return new Response(null, { status: 202 }); // the button's new label arrives via /subscribe
      },
    },
  },
  fetch: () => new Response("Not Found", { status: 404 }),
});

console.log(`Listening on ${server.url}`);
