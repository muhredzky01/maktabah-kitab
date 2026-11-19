import assert from "node:assert/strict";
import test from "node:test";
import { handlePdfJsRejection } from "../scripts/pdfjs-error-policy.js";

test("handles only PDF.js malformed command-token rejections", () => {
  const handledFiles = [];
  const handle = (error) => handlePdfJsRejection(error, "Hilyetul Evliya 1.pdf", (fileName) => {
    handledFiles.push(fileName);
  });

  assert.equal(handle({ name: "FormatError", message: "Command token too long: 128" }), true);
  assert.equal(handle({ name: "FormatError", message: "Unexpected end of file" }), false);
  assert.equal(handle(new Error("network failure")), false);
  assert.deepEqual(handledFiles, ["Hilyetul Evliya 1.pdf"]);
});
