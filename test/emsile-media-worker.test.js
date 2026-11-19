import test from "node:test";
import assert from "node:assert/strict";

const origin = "https://maktabah-kitab.vercel.app";

function createBucket() {
  const content = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const metadata = {
    size: content.length,
    httpEtag: '"test-etag"',
    writeHttpMetadata(headers) {
      headers.set("content-type", "video/mp4");
    }
  };

  return {
    async head() {
      return metadata;
    },
    async get(_key, options = {}) {
      const range = options.range;
      const offset = range?.offset ?? (range?.suffix ? content.length - range.suffix : 0);
      const length = Math.min(range?.length ?? content.length, content.length - offset);
      return {
        ...metadata,
        range: range ? { offset, length } : undefined,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(content.slice(offset, offset + length));
            controller.close();
          }
        })
      };
    }
  };
}

test("media worker serves only allowlisted video files and trusted site origins", async () => {
  const { default: worker } = await import("../workers/emsile-media/src/index.js");
  const env = { VIDEO_BUCKET: createBucket() };

  const response = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin } }
  ), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(response.headers.get("accept-ranges"), "bytes");
  assert.equal(response.headers.get("content-type"), "video/mp4");

  const unknown = await worker.fetch(new Request(
    "https://media.example/courses/bina/other.mp4",
    { headers: { origin } }
  ), env);
  assert.equal(unknown.status, 404);

  const emsile = await worker.fetch(new Request(
    "https://media.example/videos/emsile-01.mp4",
    { headers: { origin } }
  ), env);
  assert.equal(emsile.status, 404);

  const untrustedOrigin = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin: "https://evil.example" } }
  ), env);
  assert.equal(untrustedOrigin.status, 403);
});

test("media worker allows configured course video keys from the shared manifest", async () => {
  const { default: worker } = await import("../workers/emsile-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin } }
  ), { VIDEO_BUCKET: createBucket() });

  assert.equal(response.status, 200);
});

test("media worker supports byte-range playback", async () => {
  const { default: worker } = await import("../workers/emsile-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin, range: "bytes=2-5" } }
  ), { VIDEO_BUCKET: createBucket() });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 2-5/10");
  assert.equal(response.headers.get("content-length"), "4");
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [2, 3, 4, 5]);
});

test("media worker marks explicit downloads as attachments", async () => {
  const { default: worker } = await import("../workers/emsile-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4?download=1",
    { headers: { origin } }
  ), { VIDEO_BUCKET: createBucket() });

  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="1.mp4"');
});

test("media worker rejects writes and malformed ranges", async () => {
  const { default: worker } = await import("../workers/emsile-media/src/index.js");
  const env = { VIDEO_BUCKET: createBucket() };

  const write = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { method: "PUT", headers: { origin } }
  ), env);
  assert.equal(write.status, 405);

  const invalidRange = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin, range: "bytes=50-60" } }
  ), env);
  assert.equal(invalidRange.status, 416);
  assert.equal(invalidRange.headers.get("content-range"), "bytes */10");
});
