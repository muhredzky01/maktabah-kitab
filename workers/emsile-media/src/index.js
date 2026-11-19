import { videoCourses } from "../../../src/videoCourses.js";

const allowedOrigins = new Set([
  "https://maktabah-kitab.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);
const allowedKeys = new Set([
  ...videoCourses.flatMap((course) =>
    course.lessons.map(({ courseId, number }) => `courses/${courseId}/${number}.mp4`)
  )
]);

function responseHeaders(origin, object, download, filename) {
  const headers = new Headers();
  object?.writeHttpMetadata?.(headers);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set(
    "content-disposition",
    download ? `attachment; filename="${filename}"` : "inline"
  );
  headers.set("content-type", headers.get("content-type") || "video/mp4");
  if (object?.httpEtag) headers.set("etag", object.httpEtag);
  headers.set("vary", "Origin");
  if (origin) headers.set("access-control-allow-origin", origin);
  headers.set(
    "access-control-expose-headers",
    "Accept-Ranges, Content-Length, Content-Range, ETag"
  );
  return headers;
}

function parseByteRange(value, size) {
  if (!value) return null;

  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return false;

  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size <= 0) return false;
    const offset = Math.max(0, size - suffixLength);
    return { offset, length: size - offset };
  }

  const offset = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (
    !Number.isSafeInteger(offset) ||
    !Number.isSafeInteger(requestedEnd) ||
    offset < 0 ||
    requestedEnd < offset ||
    offset >= size
  ) {
    return false;
  }

  const end = Math.min(requestedEnd, size - 1);
  return { offset, length: end - offset + 1 };
}

function rejectUntrustedOrigin() {
  return new Response("Origin tidak diizinkan.", { status: 403 });
}

const worker = {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("origin");

    if (origin && !allowedOrigins.has(origin)) return rejectUntrustedOrigin();

    const key = requestUrl.pathname.slice(1);
    if (!allowedKeys.has(key)) return new Response("Video tidak ditemukan.", { status: 404 });
    const filename = key.split("/").pop().replace(/[^\w.-]/g, "_");
    const download = requestUrl.searchParams.get("download") === "1";

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return new Response("Metode tidak diizinkan.", {
        status: 405,
        headers: { allow: "GET, HEAD, OPTIONS" }
      });
    }

    const headers = new Headers();
    if (origin) {
      headers.set("access-control-allow-origin", origin);
      headers.set("access-control-allow-methods", "GET, HEAD, OPTIONS");
      headers.set("access-control-allow-headers", "Range, If-None-Match");
      headers.set("access-control-max-age", "86400");
      headers.set("vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    try {
      const metadata = await env.VIDEO_BUCKET.head(key);
      if (!metadata) return new Response("Video tidak ditemukan.", { status: 404, headers });

      const range = request.method === "GET"
        ? parseByteRange(request.headers.get("range"), metadata.size)
        : null;
      if (range === false) {
        headers.set("content-range", `bytes */${metadata.size}`);
        return new Response(null, { status: 416, headers });
      }

      const responseHeadersForMedia = responseHeaders(origin || "", metadata, download, filename);
      if (request.method === "HEAD") {
        responseHeadersForMedia.set("content-length", String(metadata.size));
        return new Response(null, { status: 200, headers: responseHeadersForMedia });
      }

      const object = await env.VIDEO_BUCKET.get(key, range ? { range } : undefined);
      if (!object?.body) return new Response("Video tidak ditemukan.", { status: 404, headers });

      const isPartial = Boolean(range);
      const bodyRange = object.range || range;
      if (isPartial) {
        const start = bodyRange.offset;
        const length = bodyRange.length ?? range.length;
        const end = start + length - 1;
        responseHeadersForMedia.set(
          "content-range",
          `bytes ${start}-${end}/${object.size}`
        );
        responseHeadersForMedia.set("content-length", String(length));
      } else {
        responseHeadersForMedia.set("content-length", String(object.size));
      }

      return new Response(object.body, {
        status: isPartial ? 206 : 200,
        headers: responseHeadersForMedia
      });
    } catch (error) {
      console.error("R2 video request failed.", error);
      return new Response("Penyimpanan video sedang tidak tersedia.", { status: 502, headers });
    }
  }
};

export default worker;
