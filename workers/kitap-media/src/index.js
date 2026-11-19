import { videoCourses } from "../../../src/videoCourses.js";
import { mektubatKirkManaVolumes } from "../../../src/mektubatKirkMana.js";
import localKitapCatalog from "../../../src/kumpulanKitap.json" with { type: "json" };

const allowedOrigins = new Set([
  "https://maktabah-kitab.vercel.app",
  "https://maktabah-kitab-cdkjiwhjy-test11-81ef.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);
const allowedKeys = new Set(
  videoCourses
    .flatMap(({ id, lessons }) => lessons.flatMap(({ number, mediaSource }) => {
      if (mediaSource === "kitap-third") return [`kitap-third/${id}/${number}.mp4`];
      if (mediaSource === "kitap") {
        return [`kitap/${id}/${number}.mp4`, `kitap-primary/${id}/${number}.mp4`];
      }
      return [];
    }))
);
const allowedPdfFiles = new Map(
  [
    ...mektubatKirkManaVolumes.flatMap(({ files }) =>
      files.map((file) => [file.key, file])
    ),
    ...localKitapCatalog.map(({ mediaKey, fileName }) => [mediaKey, { name: fileName }])
  ]
);

function mediaHeaders(origin, object, download, filename, contentType) {
  const headers = new Headers();
  object?.writeHttpMetadata?.(headers);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set(
    "content-disposition",
    download ? `attachment; filename="${filename}"` : "inline"
  );
  headers.set("content-type", contentType);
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

function parseExplicitByteRange(value) {
  if (!value) return null;
  const match = /^bytes=(\d+)-(\d+)$/.exec(value.trim());
  if (!match) return null;

  const offset = Number(match[1]);
  const end = Number(match[2]);
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || end < offset) {
    return false;
  }
  return { offset, length: end - offset + 1 };
}

const worker = {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("origin");

    if (origin && !allowedOrigins.has(origin)) {
      return new Response("Origin tidak diizinkan.", { status: 403 });
    }

    const key = requestUrl.pathname.slice(1);
    const pdfFile = allowedPdfFiles.get(key);
    if (!allowedKeys.has(key) && !pdfFile) {
      return new Response("Berkas tidak ditemukan.", { status: 404 });
    }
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
      if (request.method === "HEAD") {
        const metadata = await env.VIDEO_BUCKET.head(key);
        if (!metadata) return new Response("Video tidak ditemukan.", { status: 404, headers });
        const responseHeaders = mediaHeaders(
          origin || "",
          metadata,
          requestUrl.searchParams.get("download") === "1",
          (pdfFile?.name || key.split("/").pop()).replace(/[^\w.-]/g, "_"),
          pdfFile ? "application/pdf" : "video/mp4"
        );
        responseHeaders.set("content-length", String(metadata.size));
        return new Response(null, { status: 200, headers: responseHeaders });
      }

      const requestedRange = request.headers.get("range");
      const explicitRange = parseExplicitByteRange(requestedRange);
      let metadata = null;
      let range = explicitRange || null;
      if (requestedRange && explicitRange !== false && !explicitRange) {
        metadata = await env.VIDEO_BUCKET.head(key);
        if (!metadata) return new Response("Video tidak ditemukan.", { status: 404, headers });
        range = parseByteRange(requestedRange, metadata.size);
      } else if (explicitRange === false) {
        metadata = await env.VIDEO_BUCKET.head(key);
        if (!metadata) return new Response("Video tidak ditemukan.", { status: 404, headers });
        range = false;
      }

      if (range === false) {
        headers.set("content-range", `bytes */${metadata.size}`);
        return new Response(null, { status: 416, headers });
      }

      const object = await env.VIDEO_BUCKET.get(key, range ? { range } : undefined);
      if (!object?.body) {
        if (range) {
          metadata ??= await env.VIDEO_BUCKET.head(key);
          if (!metadata) return new Response("Video tidak ditemukan.", { status: 404, headers });
          headers.set("content-range", `bytes */${metadata.size}`);
          return new Response(null, { status: 416, headers });
        }
        return new Response("Video tidak ditemukan.", { status: 404, headers });
      }

      const responseHeaders = mediaHeaders(
        origin || "",
        object,
        requestUrl.searchParams.get("download") === "1",
        (pdfFile?.name || key.split("/").pop()).replace(/[^\w.-]/g, "_"),
        pdfFile ? "application/pdf" : "video/mp4"
      );
      if (range) {
        const bodyRange = object.range || range;
        if (bodyRange.length <= 0 || bodyRange.offset >= object.size) {
          headers.set("content-range", `bytes */${object.size}`);
          return new Response(null, { status: 416, headers });
        }
        const end = bodyRange.offset + bodyRange.length - 1;
        responseHeaders.set("content-range", `bytes ${bodyRange.offset}-${end}/${object.size}`);
        responseHeaders.set("content-length", String(bodyRange.length));
      } else {
        responseHeaders.set("content-length", String(object.size));
      }

      return new Response(object.body, {
        status: range ? 206 : 200,
        headers: responseHeaders
      });
    } catch (error) {
      console.error("R2 KITAP video request failed.", error);
      return new Response("Penyimpanan video sedang tidak tersedia.", { status: 502, headers });
    }
  }
};

export default worker;
