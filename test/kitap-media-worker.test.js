import test from "node:test";
import assert from "node:assert/strict";

const origin = "https://maktabah-kitab.vercel.app";
const redesignOrigin = "https://maktabah-kitab-cdkjiwhjy-test11-81ef.vercel.app";

function createBucket() {
  const content = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const metadata = {
    size: content.length,
    httpEtag: '"kitap-test-etag"',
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
      const offset = range?.offset ?? 0;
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

test("KITAP Worker serves only its own allowlisted media and trusted origins", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const env = { VIDEO_BUCKET: createBucket() };

  const lesson = await worker.fetch(new Request(
    "https://media.example/kitap/alaka/1.mp4",
    { headers: { origin } }
  ), env);
  assert.equal(lesson.status, 200);
  assert.equal(lesson.headers.get("access-control-allow-origin"), origin);

  const legacyCourse = await worker.fetch(new Request(
    "https://media.example/courses/bina/1.mp4",
    { headers: { origin } }
  ), env);
  assert.equal(legacyCourse.status, 404);

  const untrustedOrigin = await worker.fetch(new Request(
    "https://media.example/kitap/alaka/1.mp4",
    { headers: { origin: "https://evil.example" } }
  ), env);
  assert.equal(untrustedOrigin.status, 403);
});

test("KITAP Worker supports byte ranges and explicit download headers", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const env = { VIDEO_BUCKET: createBucket() };

  const partial = await worker.fetch(new Request(
    "https://media.example/kitap/alaka/1.mp4",
    { headers: { origin, range: "bytes=2-5" } }
  ), env);
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("content-range"), "bytes 2-5/10");
  assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())], [2, 3, 4, 5]);

  const download = await worker.fetch(new Request(
    "https://media.example/kitap/alaka/1.mp4?download=1",
    { headers: { origin } }
  ), env);
  assert.equal(download.headers.get("content-disposition"), 'attachment; filename="1.mp4"');
});

test("KITAP Worker serves explicit byte ranges without a separate metadata lookup", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const bucket = createBucket();
  let headCalls = 0;
  const head = bucket.head;
  bucket.head = async (...args) => {
    headCalls += 1;
    return head(...args);
  };
  const response = await worker.fetch(new Request(
    "https://media.example/kitap/alaka/1.mp4",
    { headers: { origin, range: "bytes=2-5" } }
  ), { VIDEO_BUCKET: bucket });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 2-5/10");
  assert.equal(headCalls, 0);
});

test("third-account Worker serves the verified Kafiyah lesson 55 key", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/kitap-third/kafiyah/55.mp4",
    { headers: { origin } }
  ), { VIDEO_BUCKET: createBucket() });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "video/mp4");
});

test("KITAP Worker serves allowlisted Mektubat PDFs inline and as downloads", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const env = { VIDEO_BUCKET: createBucket() };

  const preview = await worker.fetch(new Request(
    "https://media.example/mektubat-kirk-mana/cilt-1/0001.pdf",
    { headers: { origin } }
  ), env);
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get("content-type"), "application/pdf");
  assert.equal(preview.headers.get("content-disposition"), "inline");

  const download = await worker.fetch(new Request(
    "https://media.example/mektubat-kirk-mana/cilt-1/0001.pdf?download=1",
    { headers: { origin } }
  ), env);
  assert.match(download.headers.get("content-disposition"), /^attachment;/);

  const unknownPdf = await worker.fetch(new Request(
    "https://media.example/mektubat-kirk-mana/cilt-1/9999.pdf",
    { headers: { origin } }
  ), env);
  assert.equal(unknownPdf.status, 404);
});

test("KITAP Worker serves a catalog PDF stored in the third-account R2 bucket", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/kumpulan-kitab/4ef7fb34c5c9cea51245.pdf",
    { headers: { origin } }
  ), { VIDEO_BUCKET: createBucket() });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(response.headers.get("content-disposition"), "inline");
});

test("KITAP Worker serves PDF byte ranges from the public redesign deployment", async () => {
  const { default: worker } = await import("../workers/kitap-media/src/index.js");
  const response = await worker.fetch(new Request(
    "https://media.example/kumpulan-kitab/4ef7fb34c5c9cea51245.pdf",
    {
      headers: {
        origin: redesignOrigin,
        range: "bytes=0-3"
      }
    }
  ), { VIDEO_BUCKET: createBucket() });

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("access-control-allow-origin"), redesignOrigin);
});
