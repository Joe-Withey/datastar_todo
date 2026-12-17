import { brotliCompressSync, createBrotliCompress, constants } from "node:zlib";

const acceptsBrotli = (req: Request) => !!req.headers.get("Accept-Encoding")?.includes("br");

// Brotli-compress HTML when the client accepts it.
export function html(req: Request, body: string) {
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    Vary: "Accept-Encoding",
  };
  if (!acceptsBrotli(req)) return new Response(body, { headers });
  headers["Content-Encoding"] = "br";
  return new Response(brotliCompressSync(body), { headers });
}

// Brotli-compress a streaming response (SSE). One compressor per connection, so
// repeated renders compress against everything already sent. Flushes after every
// chunk so each event reaches the client immediately.
export function brotliStream(req: Request, res: Response) {
  if (!acceptsBrotli(req) || !res.body) return res;
  const reader = res.body.getReader();
  const br = createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      br.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
      br.on("end", () => controller.close());
      br.on("error", (err) => controller.error(err));
      (async () => {
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) return void br.end();
            br.write(value);
            br.flush(constants.BROTLI_OPERATION_FLUSH);
          }
        } catch {
          br.destroy();
        }
      })();
    },
    cancel(reason) {
      br.destroy();
      return reader.cancel(reason); // lets the SDK's onAbort run
    },
  });
  const headers = new Headers(res.headers);
  headers.set("Content-Encoding", "br");
  headers.set("Vary", "Accept-Encoding");
  return new Response(body, { status: res.status, headers });
}
