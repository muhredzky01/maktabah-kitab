import assert from "node:assert/strict";
import test from "node:test";
import {
  filterMektubatPdfCollections,
  getMektubatPdfUrl,
  mektubatKirkManaVolumes
} from "../src/mektubatKirkMana.js";
import { normalizeSearchText } from "../src/searchText.js";

test("Mektubat manifest contains the exact source PDFs across all three cilt", () => {
  assert.deepEqual(
    mektubatKirkManaVolumes.map(({ id, files }) => [id, files.length]),
    [["cilt-1", 294], ["cilt-2", 80], ["cilt-3", 105]]
  );
  const files = mektubatKirkManaVolumes.flatMap(({ files: volumeFiles }) => volumeFiles);
  assert.equal(new Set(files.map(({ key }) => key)).size, 479);
  assert.ok(files.every(({ name, key }) =>
    name.toLowerCase().endsWith(".pdf") &&
    /^mektubat-kirk-mana\/cilt-[123]\/\d{4}\.pdf$/.test(key)
  ));
  assert.ok(files.some(({ name }) => name === "120(Hazreti Muaviye(ra)).pdf"));
  assert.ok(files.some(({ name }) => name === "içindekiler.pdf"));
});

test("Mektubat PDF links require an HTTPS media base URL", () => {
  const firstFile = mektubatKirkManaVolumes[0].files[0];
  assert.equal(
    getMektubatPdfUrl(firstFile.key, "https://media.example"),
    `https://media.example/${firstFile.key}`
  );
  assert.equal(
    getMektubatPdfUrl(firstFile.key, "https://media.example", true),
    `https://media.example/${firstFile.key}?download=1`
  );
  assert.equal(getMektubatPdfUrl(firstFile.key, ""), null);
  assert.equal(getMektubatPdfUrl(firstFile.key, "http://media.example"), null);
});

test("Mektubat PDFs appear as one searchable collection with all three cilt", () => {
  const [collection] = filterMektubatPdfCollections();
  assert.equal(collection.id, "mektubat-kirk-mana");
  assert.equal(collection.title, "Mektubat Kırk Mana");
  assert.equal(collection.files.length, 479);
  assert.deepEqual(
    new Set(collection.files.map(({ sourceVolumeId }) => sourceVolumeId)),
    new Set(["cilt-1", "cilt-2", "cilt-3"])
  );
  const result = filterMektubatPdfCollections({ query: "içindekiler" });
  assert.equal(result.length, 1);
  assert.equal(result[0].files.length, 8);
  assert.ok(
    result[0].files.every(({ name }) =>
      normalizeSearchText(name).includes(normalizeSearchText("içindekiler"))
    )
  );
  const secondVolume = filterMektubatPdfCollections({ query: "cilt 2" });
  assert.equal(secondVolume.length, 1);
  assert.equal(secondVolume[0].files.length, 80);
  assert.ok(secondVolume[0].files.every(({ sourceVolumeId }) => sourceVolumeId === "cilt-2"));
  assert.deepEqual(
    filterMektubatPdfCollections({ category: "Sohbetler" }),
    []
  );
});

test("numbered Mektubat files use Mektub labels while named files keep their source names", () => {
  const [collection] = filterMektubatPdfCollections();
  const numberedFile = collection.files.find(({ name }) => name === "1.pdf");
  const namedFile = collection.files.find(({ name }) => name === "içindekiler.pdf");
  assert.equal(numberedFile.displayTitle, "Mektub 1");
  assert.equal(namedFile.displayTitle, "içindekiler.pdf");
});

test("Mektubat search can filter a cilt and find an exact numbered Mektub", () => {
  const collections = filterMektubatPdfCollections({ volume: "cilt-3", mektubQuery: "1" });
  assert.equal(collections.length, 1);
  const [collection] = collections;
  assert.equal(collection.files.length, 1);
  assert.equal(collection.files[0].sourceVolumeId, "cilt-3");
  assert.equal(collection.files[0].displayTitle, "Mektub 1");
  assert.deepEqual(filterMektubatPdfCollections({ volume: "cilt-9" }), []);
});
