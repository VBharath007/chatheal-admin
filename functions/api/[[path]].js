export async function onRequest(context) {
  const url = new URL(context.request.url);
  const target =
    "https://chatheal-backend-production.up.railway.app" +
    url.pathname +
    url.search;
  const headers = new Headers(context.request.headers);
  headers.set("host", "chatheal-backend-production.up.railway.app");
  headers.delete("cf-connecting-ip");
  headers.delete("cf-ray");
  headers.delete("cf-visitor");

  const init = {
    method: context.request.method,
    headers,
    redirect: "manual",
  };
  if (!["GET", "HEAD"].includes(context.request.method)) {
    init.body = await context.request.arrayBuffer();
  }

  try {
    const res = await fetch(target, init);
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: new Headers(res.headers),
    });
  } catch (err) {
    return Response.json(
      { error: "Unable to reach backend service. Please try again." },
      { status: 502 },
    );
  }
}
