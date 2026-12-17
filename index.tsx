import App from "./components/App.tsx";
import type { State } from "./state.ts";

export default function Index({ state }: { state: State }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Datastar Todo</title>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/@picocss/pico@2.1.1/css/pico.classless.min.css"
        />
        <script
          type="module"
          src="https://cdn.jsdelivr.net/gh/starfederation/datastar@v1.0.5/bundles/datastar.js"
        ></script>
      </head>
      <body>
        <main>
          <App state={state} />
        </main>
      </body>
    </html>
  );
}
