import test from "node:test";
import assert from "node:assert/strict";

test("Telegram collection contains only unique non-cloud invitations with honest metadata", async () => {
  const { telegramResources, isSafeTelegramLink } = await import("../src/telegramResources.js");

  assert.equal(telegramResources.length, 5);
  assert.equal(new Set(telegramResources.map(({ id }) => id)).size, 5);
  assert.equal(new Set(telegramResources.map(({ url }) => url)).size, 5);
  assert.equal(
    telegramResources.filter(({ title }) => ["Kuduri Şerif", "Telhis"].includes(title)).length,
    0
  );
  assert.deepEqual(
    telegramResources
      .filter(({ title }) => ["Kuduri Şerif", "Telhis"].includes(title))
      .map(({ category }) => category),
    []
  );
  assert.ok(telegramResources.every(({ title }) =>
    !["Aşr-ı Şerifler", "Talim dersi", "Mektubat-ı Şerife"].includes(title)
  ));
  assert.deepEqual(
    telegramResources
      .filter(({ title }) => ["Kuduri Şerif", "Telhis"].includes(title))
      .map(({ title }) => title),
    []
  );
  assert.ok(telegramResources.every(({ title }) =>
    ![
      "Emsile", "Bina", "Maksud", "Avamil", "Kafiye", "Alaka", "Emali",
      "İsagoci", "Menar", "Metn-i Akaid", "Nuru'l İzah", "İzhar"
    ].includes(title)
  ));
  assert.ok(telegramResources.every((resource) =>
    resource.provider === "telegram" &&
    resource.kind === "invite-collection" &&
    resource.contentStatus === "unverified" &&
    isSafeTelegramLink(resource.url) &&
    !("mediaUrl" in resource)
  ));
  assert.ok(telegramResources.some(({ title }) => title === "Sohbetler"));
  assert.ok(telegramResources.some(({ title }) => title === "Mektubat 1-cilt ses kaydı"));
  assert.ok(telegramResources.some(({ title, url }) =>
    title === "Diğer kitaplar" && url === "https://t.me/kitaptrkz"
  ));
  assert.ok(telegramResources.every(({ title }) => !title.startsWith("Mektubat KIRK MANA")));
});

test("Telegram resource search matches normalized titles and categories", async () => {
  const { telegramResources, filterTelegramResources } = await import("../src/telegramResources.js");

  assert.deepEqual(
    filterTelegramResources(telegramResources, { query: "TELHIS" }).map(({ title }) => title),
    []
  );
  assert.equal(
    filterTelegramResources(telegramResources, { query: " dahili " }).length,
    0
  );
  assert.deepEqual(
    filterTelegramResources(telegramResources, { category: "Talim dersi" }).map(({ title }) => title),
    []
  );
  assert.deepEqual(
    filterTelegramResources([{ title: "دروس النحو", category: "الفقه" }], { query: "الفقه" }),
    [{ title: "دروس النحو", category: "الفقه" }]
  );
});

test("Mektubat KIRK MANA invitations use the shorter lesson action label", async () => {
  const { getTelegramActionLabel } = await import("../src/telegramResources.js");

  assert.equal(
    getTelegramActionLabel({ title: "Mektubat 1-cilt ses kaydı" }),
    "BUKA DERS"
  );
  assert.equal(
    getTelegramActionLabel({ title: "Diğer kitaplar" }),
    "BUKA KITAP"
  );
});

test("Telegram resources are grouped by category in first-seen order", async () => {
  const { groupTelegramResources } = await import("../src/telegramResources.js");
  const resources = [
    { title: "Emsile", category: "Dersler" },
    { title: "Bina", category: "Dersler" },
    { title: "Sohbetler", category: "Sohbetler" }
  ];

  assert.deepEqual(groupTelegramResources(resources), [
    { category: "Dersler", resources: [resources[0], resources[1]] },
    { category: "Sohbetler", resources: [resources[2]] }
  ]);
  assert.deepEqual(groupTelegramResources([]), []);
});

test("only HTTPS Telegram invite links are accepted", async () => {
  const { isSafeTelegramLink } = await import("../src/telegramResources.js");

  assert.equal(isSafeTelegramLink("https://t.me/+UHm1MoC4mXg4YWUy"), true);
  assert.equal(isSafeTelegramLink("https://t.me/kitaptrkz"), true);
  assert.equal(isSafeTelegramLink("http://t.me/+UHm1MoC4mXg4YWUy"), false);
  assert.equal(isSafeTelegramLink("https://evil.example/+UHm1MoC4mXg4YWUy"), false);
  assert.equal(isSafeTelegramLink("https://t.me/invalid username"), false);
  assert.equal(isSafeTelegramLink("javascript:alert(1)"), false);
});
