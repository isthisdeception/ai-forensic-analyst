/**
 * Cloudflare Pages Function: Seamless same-origin reverse proxy for `/api/v1/*`
 * Forwards API requests (including multipart image uploads & report downloads)
 * from `https://ai-forensic-analyst.site/api/v1/*` (and `*.pages.dev`) to the
 * Hugging Face Spaces backend configured via `HF_BACKEND_ORIGIN`
 * (e.g., `https://isthisdeception-ai-forensic-analyst.hf.space`).
 */
export async function onRequest(context) {
  const { request, env } = context;
  const rawOrigin = (env.HF_BACKEND_ORIGIN || "").trim().replace(/\/+$/, "");

  if (!rawOrigin) {
    return new Response(
      JSON.stringify({
        error: {
          code: "PROXY_MISCONFIGURED",
          message:
            "Set HF_BACKEND_ORIGIN in Cloudflare Pages -> Settings -> Environment Variables (e.g. https://isthisdeception-ai-forensic-analyst.hf.space).",
        },
      }),
      {
        status: 502,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = `${rawOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const headers = new Headers(request.headers);
  const upstreamHost = new URL(rawOrigin).host;
  headers.set("Host", upstreamHost);
  headers.set("X-Forwarded-Host", incomingUrl.host);
  headers.set("X-Forwarded-Proto", incomingUrl.protocol.replace(":", ""));
  // Strip browser Origin/Referer on server-to-server proxy requests so preview subdomains never hit CORS/CSRF mismatch
  headers.delete("Origin");
  headers.delete("Referer");
  if (env.HF_TOKEN) {
    headers.set("Authorization", `Bearer ${env.HF_TOKEN}`);
  }

  const init = {
    method: request.method,
    headers,
    redirect: "manual",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  const upstreamResponse = await fetch(upstreamUrl, init);
  const responseHeaders = new Headers(upstreamResponse.headers);
  responseHeaders.set("X-Forensic-Upstream", "hf-spaces");

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
