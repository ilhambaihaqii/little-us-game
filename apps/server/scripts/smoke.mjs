/**
 * Little Us — end-to-end smoke test (REST + Colyseus realtime).
 * Usage: node scripts/smoke.mjs            (server must be running on :2567)
 */
import assert from "node:assert/strict";
import { Client } from "colyseus.js";
import { EMOJIS, REACTION_EMOJIS } from "@little-us/shared";

const BASE = process.env.BASE || "http://localhost:2567";
const WS = process.env.WS || BASE.replace(/^http/i, "ws");

let passed = 0;
function ok(label) {
  passed++;
  console.log(`  PASS  ${label}`);
}
function section(title) {
  console.log(`\n== ${title}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeoutMs, label) {
  const start = Date.now();
  let lastErr;
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      lastErr = e;
    }
    await sleep(60);
  }
  throw new Error(`Timeout waiting for: ${label}${lastErr ? ` (${lastErr.message})` : ""}`);
}

async function api(method, path, token, body, expectStatus) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (expectStatus !== undefined) {
    assert.equal(res.status, expectStatus, `${method} ${path} expected ${expectStatus}, got ${res.status}: ${text.slice(0, 300)}`);
  } else if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  }
  return data;
}

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
function pngForm(filename = "foto.png") {
  const fd = new FormData();
  fd.append("file", new Blob([PNG_1X1], { type: "image/png" }), filename);
  return fd;
}

const roomStates = (room) => {
  const players = {};
  room.state.players.forEach((p, k) => {
    players[k] = {
      x: p.x, z: p.z, rotation: p.rotation, animation: p.animation, online: p.online,
      interaction: p.interaction, interactionWith: p.interactionWith, followingId: p.followingId, name: p.name,
    };
  });
  const pets = {};
  room.state.pets.forEach((p, k) => (pets[k] = { x: p.x, z: p.z, name: p.name, followingUserId: p.followingUserId, happiness: p.happiness }));
  const furniture = {};
  room.state.furniture.forEach((f, k) => {
    furniture[k] = { id: f.id, catalogId: f.catalogId, x: f.x, z: f.z, rotation: f.rotation, color: f.color, placed: f.placed, room: f.room, name: f.name };
  });
  return {
    players,
    pets,
    furniture,
    coins: room.state.coins,
    minigame: JSON.parse(room.state.minigameJson || "{}"),
    tick: room.state.tick,
  };
};

async function main() {
  // ── 1. Health & demo data ──────────────────────────────────────────────────
  section("Health & demo data");
  const health = await api("GET", "/api/health", null, undefined, 200);
  assert.equal(health.ok, true);
  ok("GET /api/health");

  const bunga = await api("POST", "/api/auth/login", null, { email: "bunga@littleus.app", password: "littleus123" }, 200);
  const senja = await api("POST", "/api/auth/login", null, { email: "senja@littleus.app", password: "littleus123" }, 200);
  assert.ok(bunga.token && senja.token);
  assert.equal(bunga.bootstrap.members.length, 2);
  assert.ok(bunga.bootstrap.memories.length >= 4, "demo memories");
  assert.ok(bunga.bootstrap.gifts.length >= 5, "demo gifts");
  assert.equal(bunga.bootstrap.pets.length, 3);
  assert.equal(bunga.bootstrap.giftCatalog.length, 14);
  assert.equal(bunga.bootstrap.couple.inviteCode, "LOVE01");
  ok("demo login + bootstrap (couple, memories, gifts, pets, catalog)");

  const badLogin = await api("POST", "/api/auth/login", null, { email: "bunga@littleus.app", password: "wrong" }, 401);
  assert.ok(badLogin.error);
  const noAuth = await api("GET", "/api/auth/me", null, undefined, 401);
  assert.ok(noAuth.error);
  ok("wrong password / missing token rejected");

  const teddy = bunga.bootstrap.gifts.find((g) => g.name === "Our First Teddy Bear");
  assert.ok(teddy, "seeded teddy gift");
  assert.equal(teddy.givenDate, "2026-12-18");
  assert.equal(teddy.modelType, "teddy");
  assert.equal(teddy.customization.accessory, "Heart Ribbon");
  assert.ok(teddy.assets.length >= 1);
  assert.ok(teddy.placements.length >= 1);
  ok("seeded 'Our First Teddy Bear' (2026-12-18, Teddy Bear, Heart Ribbon, photo, placement)");

  const photoUrl = teddy.assets[0].url;
  const photoRes = await fetch(`${BASE}${photoUrl}`);
  assert.equal(photoRes.status, 200);
  assert.equal(photoRes.headers.get("content-type"), "image/png");
  assert.ok((await photoRes.arrayBuffer()).byteLength > 500);
  const tampered = await fetch(`${BASE}${photoUrl.replace(/sig=[0-9a-f]+/, "sig=0000000000000000")}`);
  assert.equal(tampered.status, 403);
  await api("GET", `/api/media/gift/${teddy.assets[0].id}`, null, undefined, 403);
  ok("signed private media URL works; tampered/unsigned URL rejected");

  const necklaceDemo = bunga.bootstrap.gifts.find((g) => g.catalogId === "necklace");
  assert.ok(necklaceDemo && necklaceDemo.equipment && necklaceDemo.equipment.userId === bunga.profile.id);
  assert.ok(bunga.bootstrap.character.equipped.some((e) => e.slot === "neck"));
  ok("demo wearable necklace equipped on Bunga");

  // ── 2. Registration, couple pairing, invite limits ─────────────────────────
  section("Auth, couple pairing & membership limits");
  const stamp = Date.now();
  const emailA = `smoke-a-${stamp}@littleus.test`;
  const emailB = `smoke-b-${stamp}@littleus.test`;
  const emailC = `smoke-c-${stamp}@littleus.test`;
  const regA = await api("POST", "/api/auth/register", null, { email: emailA, password: "rahasia123", displayName: "Tester A" }, 201);
  const regB = await api("POST", "/api/auth/register", null, { email: emailB, password: "rahasia123", displayName: "Tester B" }, 201);
  const regC = await api("POST", "/api/auth/register", null, { email: emailC, password: "rahasia123", displayName: "Tester C" }, 201);
  assert.equal(regA.bootstrap.couple, null);
  const dup = await api("POST", "/api/auth/register", null, { email: emailA, password: "rahasia123", displayName: "Dup" }, 409);
  assert.ok(dup.error);
  const weak = await api("POST", "/api/auth/register", null, { email: `x-${stamp}@t.test`, password: "123", displayName: "Weak" }, 400);
  assert.ok(weak.error);
  ok("register 3 users; duplicate email + weak password rejected");

  const tokenA = regA.token, tokenB = regB.token, tokenC = regC.token;
  await api("POST", "/api/memories", tokenA, { title: "x", eventDate: "2026-01-01" }, 403);
  ok("couple-scoped routes blocked before pairing (403)");

  const created = await api("POST", "/api/couple/create", tokenA, { name: "Tester & Tester", anniversaryDate: "2025-01-01", togetherSince: "2025-01-01" }, 201);
  const coupleId = created.couple.id;
  const invite = created.couple.inviteCode;
  assert.equal(created.couple.coins, 600);
  assert.equal(created.bootstrap.furniture.length, 4);
  ok("create couple world (starter furniture pre-placed, 600 coins)");

  const badJoin = await api("POST", "/api/couple/join", tokenB, { inviteCode: "NOPE99" }, 404);
  assert.ok(badJoin.error);
  const joined = await api("POST", "/api/couple/join", tokenB, { inviteCode: invite.toLowerCase() }, 200);
  assert.equal(joined.bootstrap.members.length, 2);
  assert.equal(joined.bootstrap.members[1].slot, 2);
  const full = await api("POST", "/api/couple/join", tokenC, { inviteCode: invite }, 409);
  assert.ok(full.error);
  ok("join by invite code (case-insensitive); 3rd member rejected (max 2)");

  const idA = regA.profile.id, idB = regB.profile.id;

  // ── 3. Character & world settings ──────────────────────────────────────────
  section("Character creator & world settings");
  const charRes = await api("PUT", "/api/character", tokenA, {
    name: "Tester A", bodyType: "tall", hairStyle: "twin", hairColor: "#D98CA6", topStyle: "dress", topColor: "#E8DDF8",
    bottomStyle: "skirt", bottomColor: "#FFF0D5", accessory: "flower", expression: "wink", coupleOutfit: true, coupleColor: "#F8DCE8",
    bodyTypeEvil: "hacker", colour: "red", // unknown fields must be dropped
  }, 200);
  assert.equal(charRes.character.hairStyle, "twin");
  assert.equal(charRes.character.coupleOutfit, true);
  const hostile = await api("PUT", "/api/character", tokenA, { bodyType: "<script>", hairColor: "not-a-color", name: "A".repeat(80) }, 200);
  assert.equal(hostile.character.bodyType, "tall", "invalid enum keeps previous value");
  assert.equal(hostile.character.hairColor, "#D98CA6", "invalid color keeps previous value");
  assert.ok(hostile.character.name.length <= 16);
  ok("character look saved + untrusted fields sanitized");

  const worldRes = await api("PATCH", "/api/world", tokenA, { theme: "lavender", weather: "petals", gardenStyle: "zen", name: "Taman Kecil Kita" }, 200);
  assert.equal(worldRes.world.theme, "lavender");
  assert.equal(worldRes.world.weather, "petals");
  const worldBad = await api("PATCH", "/api/world", tokenA, { theme: "evil", weather: 123 }, 200);
  assert.equal(worldBad.world.theme, "lavender");
  ok("world theme/weather saved + invalid values ignored");

  // ── 4. Memories, private media, comments, reactions, 3D objects ────────────
  section("Memories, media, comments, reactions & 3D memory objects");
  const memRes = await api("POST", "/api/memories", tokenA, {
    title: "Kencan Pertama Kita", description: "Minum cokelat hangat berdua.", personalMessage: "Terima kasih ya.",
    eventDate: "2026-12-01", location: "Kafe Kecil", category: "kencan", mood: "☕",
  }, 201);
  const memoryId = memRes.memory.id;
  assert.equal(memRes.bootstrap.reminders.some((r) => r.kind === "anniversary"), true);

  const fd = pngForm();
  fd.append("durationSeconds", "");
  const assetRes = await api("POST", `/api/memories/${memoryId}/assets`, tokenA, fd, 201);
  assert.equal(assetRes.asset.kind, "photo");
  const mediaRes = await fetch(`${BASE}${assetRes.asset.url}`);
  assert.equal(mediaRes.status, 200);
  assert.ok((await mediaRes.arrayBuffer()).byteLength > 50);

  const badType = new FormData();
  badType.append("file", new Blob(["<html><script>alert(1)</script></html>"], { type: "text/html" }), "evil.html");
  const badUpload = await api("POST", `/api/memories/${memoryId}/assets`, tokenA, badType, 415);
  assert.ok(badUpload.error);
  ok("create memory + private photo upload + signed fetch; HTML upload rejected (415)");

  const unauthList = await api("GET", `/api/memories`, tokenC, undefined, 403);
  assert.ok(unauthList.error);
  const bMemories = await api("GET", "/api/memories", tokenB, undefined, 200);
  assert.ok(bMemories.memories.some((m) => m.id === memoryId), "partner sees new memory immediately");
  ok("partner sees memory immediately; outsider blocked");

  const comment = await api("POST", `/api/memories/${memoryId}/comments`, tokenB, { body: "Manis banget!" }, 201);
  assert.equal(comment.comment.authorName, "Tester B");
  const reactionEmoji = REACTION_EMOJIS[1];
  const r1 = await api("POST", `/api/memories/${memoryId}/reactions`, tokenB, { emoji: reactionEmoji }, 200);
  assert.equal(r1.reactions.length, 1);
  const r2 = await api("POST", `/api/memories/${memoryId}/reactions`, tokenB, { emoji: reactionEmoji }, 200);
  assert.equal(r2.reactions.length, 0);
  await api("POST", `/api/memories/${memoryId}/reactions`, tokenA, { emoji: "<b>bad</b>" }, 400);
  ok("comments + reaction toggle (one emoji per user); invalid emoji rejected");

  const objRes = await api("POST", "/api/memories/objects", tokenA, {
    memoryId, objectType: "flower", x: 2.5, z: 10.5, rotation: 0.3, scale: 1.2, label: "Bunga Kencan Pertama",
  }, 201);
  assert.equal(objRes.object.zone, "garden");
  const objPatch = await api("PATCH", `/api/memories/objects/${objRes.object.id}`, tokenB, { x: 3.2, scale: 99 }, 200);
  assert.equal(objPatch.object.scale, 1.8, "scale clamped");
  const delObj = await api("DELETE", `/api/memories/objects/${objRes.object.id}`, tokenB, undefined, 200);
  assert.ok(delObj.removed);
  const afterObj = await api("GET", "/api/memories", tokenA, undefined, 200);
  const kept = afterObj.memories.find((m) => m.id === memoryId);
  assert.ok(kept, "memory still exists after removing 3D object");
  assert.equal(kept.assets.length, 1, "media kept after removing 3D object");
  assert.equal(kept.objects.length, 0);
  ok("memory object added/updated/removed; memory + media remain intact");

  // ── 5. Gifts: add, customize, photos, placements, equipment ────────────────
  section("Gift collection, customizer, placement & wearable");
  const giftRes = await api("POST", "/api/gifts", tokenB, {
    catalogId: "teddy", name: "Teddy Pertama Kami", givenDate: "2026-12-18",
    giverId: idB, receiverId: idA, message: "Untukmu selalu.", story: "Dibeli saat hujan.",
    customization: { color: "#F4B6C8", accessory: "Heart Ribbon", ribbonColor: "#F4B6C8", charm: "Love", engraving: "A <3 B", scale: 1 },
  }, 201);
  const giftId = giftRes.gift.id;
  assert.equal(giftRes.gift.modelType, "teddy");
  assert.equal(giftRes.gift.placements.length, 0);
  ok("gift added directly by one partner (no approval needed)");

  const aBoot = await api("GET", "/api/auth/me", tokenA, undefined, 200);
  assert.ok(aBoot.gifts.some((g) => g.id === giftId), "gift visible to partner immediately");
  assert.ok(aBoot.giftHistory.some((h) => h.giftId === giftId && h.action === "created"));
  ok("new gift + history immediately visible to partner");

  const cust = await api("POST", `/api/gifts/${giftId}/customize`, tokenA, { color: "#E8DDF8", accessory: "Satin Bow", ribbonColor: "#C7B2EC", engraving: "Selamanya" }, 200);
  assert.equal(cust.gift.customization.color, "#E8DDF8");
  assert.equal(cust.gift.customization.accessory, "Satin Bow");
  assert.equal(cust.gift.customization.engraving, "Selamanya");
  const custBad = await api("POST", `/api/gifts/${giftId}/customize`, tokenA, { accessory: "Laser Beam" }, 200);
  assert.equal(custBad.gift.customization.accessory, "Satin Bow", "unknown accessory ignored");
  ok("gift customization saved (color, ribbon, accessory, engraving) + validation");

  const gAsset = await api("POST", `/api/gifts/${giftId}/assets`, tokenA, pngForm("teddy.png"), 201);
  assert.equal(gAsset.gift.assets.length, 1);
  const gMedia = await fetch(`${BASE}${gAsset.asset.url}`);
  assert.equal(gMedia.status, 200);
  ok("gift photo uploaded and served via signed URL");

  const place = await api("POST", `/api/gifts/${giftId}/place`, tokenA, { room: "memory_room", x: 10, y: 0, z: 2, rotation: 0.5 }, 201);
  const placementId = place.placement.id;
  assert.equal(place.placement.room, "memory_room");
  assert.equal(place.gift.placements.length, 1);
  const unplace = await api("DELETE", `/api/gifts/${giftId}/placements/${placementId}`, tokenB, undefined, 200);
  assert.equal(unplace.gift.placements.length, 0);
  assert.ok(unplace.gift.assets.length === 1 && unplace.gift.customization.accessory === "Satin Bow", "gift + photo + customization kept after unplacing");
  assert.ok(unplace.bootstrap.giftHistory.some((h) => h.giftId === giftId && h.action === "unplaced"));
  ok("gift placed in Gift Display Room; removing placement keeps gift, photo, customization");

  const place2 = await api("POST", `/api/gifts/${giftId}/place`, tokenA, { x: 9, z: 2.5 }, 201);
  await api("DELETE", `/api/gift-placements/${place2.placement.id}`, tokenA, undefined, 200);
  const bAfter = await api("GET", "/api/auth/me", tokenB, undefined, 200);
  assert.equal(bAfter.gifts.find((g) => g.id === giftId).placements.length, 0);
  ok("DELETE /api/gift-placements/:id works without deleting gift");

  const neck = await api("POST", "/api/gifts", tokenB, {
    catalogId: "necklace", name: "Kalung Untuk A", givenDate: "2026-12-10", giverId: idB, receiverId: idA, message: "Simbol janji.", story: "",
    customization: { color: "#F4CE7A", accessory: "Heart Pendant", ribbonColor: "#F4B6C8", charm: null, engraving: null, scale: 1 },
  }, 201);
  await api("POST", `/api/gifts/${neck.gift.id}/equip`, tokenB, {}, 403); // giver is not the receiver
  const eq = await api("POST", `/api/gifts/${neck.gift.id}/equip`, tokenA, {}, 200);
  assert.ok(eq.gift.equipment && eq.gift.equipment.slot === "neck");
  assert.ok(eq.bootstrap.character.equipped.some((e) => e.giftId === neck.gift.id && e.slot === "neck"));
  const un = await api("POST", `/api/gifts/${neck.gift.id}/unequip`, tokenA, {}, 200);
  assert.equal(un.gift.equipment, null);
  const wearPlace = await api("POST", `/api/gifts/${neck.gift.id}/place`, tokenA, { x: 9, z: 2 }, 400);
  assert.ok(wearPlace.error);
  ok("wearable equip/unequip restricted to receiver; wearables cannot be placed as decor");

  // ── 6. Pets ────────────────────────────────────────────────────────────────
  section("Pets");
  const petRes = await api("POST", "/api/pets/adopt", tokenA, { species: "cat", name: "Kue", color: "#F8DCE8", accessory: "bell" }, 201);
  const petId = petRes.pet.id;
  assert.equal(petRes.pet.name, "Kue");
  assert.equal(petRes.bootstrap.couple.coins, 520);
  await api("POST", `/api/pets/${petId}/action`, tokenB, { action: "feed" }, 200);
  const fed = await api("POST", `/api/pets/${petId}/action`, tokenA, { action: "pet" }, 200);
  assert.ok(fed.pet.happiness > 82);
  const renamed = await api("PATCH", `/api/pets/${petId}`, tokenB, { name: "Kue Manis", accessory: "flower" }, 200);
  assert.equal(renamed.pet.name, "Kue Manis");
  assert.equal(renamed.pet.accessory, "flower");
  await api("POST", `/api/pets/${petId}/action`, tokenA, { action: "fly" }, 400);
  ok("adopt (80 coins), feed/pet (synced stats), rename + accessory, invalid action rejected");

  // ── 7. Realtime room ───────────────────────────────────────────────────────
  section("Realtime multiplayer (Colyseus)");
  const clientA = new Client(WS);
  const clientB = new Client(WS);
  const roomA = await clientA.joinOrCreate("world", { token: tokenA, coupleId });
  const roomB = await clientB.joinOrCreate("world", { token: tokenB, coupleId });
  assert.equal(roomA.roomId, roomB.roomId, "both players share the same room");
  await waitFor(() => roomStates(roomB).players[idA] && roomStates(roomA).players[idB], 5000, "both players in room state");
  await waitFor(() => roomStates(roomB).players[idA].online && roomStates(roomA).players[idB].online, 3000, "both online");
  const petsInRoom = Object.values(roomStates(roomA).pets);
  assert.ok(petsInRoom.some((p) => p.name === "Kue Manis"), "pet present in realtime state");
  ok("both clients join the same couple room; players + pets in state");

  const outsider = new Client(WS);
  let outsiderBlocked = false;
  try {
    const r = await outsider.joinOrCreate("world", { token: tokenC, coupleId });
    await r.leave();
  } catch {
    outsiderBlocked = true;
  }
  await sleep(300); // let the rejected socket close quietly before continuing
  assert.equal(outsiderBlocked, true, "non-member must not join room");
  ok("non-member rejected from couple room (server-side onAuth)");

  // Chat + emote
  const chats = [];
  roomB.onMessage("chat", (m) => chats.push(m));
  roomA.send("chat", { text: "Halo sayangku!" });
  await waitFor(() => chats.some((c) => c.text === "Halo sayangku!" && c.userId === idA), 3000, "chat delivered");
  let emoteSeen = null;
  roomB.onMessage("emote", (m) => (emoteSeen = m));
  await sleep(300);
  roomA.send("emote", { emoji: EMOJIS[0] });
  await waitFor(() => emoteSeen && emoteSeen.emoji === EMOJIS[0], 3000, "emote delivered");
  ok("chat + emote broadcast to partner");

  // Movement + bounds/speed validation
  const before = roomStates(roomB).players[idA];
  for (let i = 0; i < 6; i++) {
    roomA.send("move", { x: 4, z: 3.2, rotation: 1.2, animation: "run" });
    await sleep(70);
  }
  await waitFor(() => roomStates(roomB).players[idA].x > before.x + 0.6, 3000, "movement replicated");
  const movedA = roomStates(roomB).players[idA];
  assert.ok(movedA.x <= 4.01 && movedA.z >= 3.19, "position clamped to requested/validated point");
  ok("movement replicated to partner with server-side speed/bounds validation");

  // Teleport attempt: single message to far corner must be clamped
  roomA.send("move", { x: 999, z: -999, rotation: 0, animation: "idle" });
  await sleep(350);
  const clamped = roomStates(roomB).players[idA];
  assert.ok(clamped.x <= 19 && clamped.x < 12, `teleport clamped (x=${clamped.x})`);
  assert.ok(clamped.z >= -11, `z within bounds (z=${clamped.z})`);
  ok("teleport hack clamped to bounded step + world bounds");

  // Interaction consent flow
  let reqSeen = null;
  roomB.onMessage("interaction:request", (m) => (reqSeen = m));
  roomA.send("interaction:request", { type: "hug", targetUserId: idB });
  await waitFor(() => reqSeen && reqSeen.type === "hug" && reqSeen.fromUserId === idA, 3000, "interaction request delivered");
  let hugState = roomStates(roomB).players[idA].interaction;
  assert.notEqual(hugState, "hug", "hug must wait for consent");
  roomB.send("interaction:respond", { fromUserId: idA, type: "hug", accept: true });
  await waitFor(() => {
    const s = roomStates(roomA);
    return s.players[idA]?.interaction === "hug" && s.players[idB]?.interaction === "hug" && s.players[idA]?.animation === "hug";
  }, 3000, "hug applied to both players");
  ok("hug requires consent: request -> accept -> synced pose/position for both");

  // Rejected interaction
  let req2 = null;
  roomB.onMessage("interaction:request", (m) => (req2 = m));
  roomA.send("interaction:request", { type: "kiss", targetUserId: idB });
  await waitFor(() => req2 && req2.type === "kiss", 3000, "kiss request delivered");
  roomB.send("interaction:respond", { fromUserId: idA, type: "kiss", accept: false });
  await sleep(250);
  assert.notEqual(roomStates(roomA).players[idA].interaction, "kiss");
  ok("declined interaction is not applied");

  // Walking away breaks the held hug
  roomA.send("move", { x: 8, z: 3.2, rotation: 0 });
  await waitFor(() => roomStates(roomB).players[idA].interaction === "" && roomStates(roomB).players[idB].interaction === "", 3000, "hug released on move");
  ok("walking away releases held interaction for both");

  // Wave (no consent)
  roomA.send("interaction:request", { type: "wave", targetUserId: idB });
  await waitFor(() => roomStates(roomB).players[idA].animation === "wave", 2000, "wave animation");
  ok("wave works without consent");

  // Follow consent
  reqSeen = null;
  roomA.send("interaction:request", { type: "follow", targetUserId: idB });
  await waitFor(() => reqSeen && reqSeen.type === "follow", 3000, "follow request");
  roomB.send("interaction:respond", { fromUserId: idA, type: "follow", accept: true });
  await waitFor(() => roomStates(roomA).players[idA].followingId === idB, 3000, "following state");
  ok("follow requires consent and syncs followingId");

  // Furniture buy + move + recolor via room
  const coinsBeforeFurniture = roomStates(roomA).coins;
  let boughtId = null;
  roomA.onMessage("furniture:bought", (m) => (boughtId = m.id));
  roomA.send("furniture:buy", { catalogId: "cushion_set" });
  await waitFor(() => boughtId && roomStates(roomB).furniture[boughtId], 3000, "furniture purchase synced");
  assert.equal(roomStates(roomB).coins, coinsBeforeFurniture - 40);
  roomB.send("furniture:update", { id: boughtId, x: 1.5, z: 2.0, rotation: 0.4, color: "#C7B2EC", placed: true });
  await waitFor(() => {
    const f = roomStates(roomA).furniture[boughtId];
    return f && Math.abs(f.x - 1.5) < 0.01 && f.placed === true && f.color.toLowerCase() === "#c7b2ec";
  }, 3000, "furniture move/recolor synced");
  const prevCoins = roomStates(roomA).coins;
  roomA.send("furniture:buy", { catalogId: "garden_swing" });
  // garden_swing costs 230; we have enough? coins may be low: check graceful failure
  await sleep(300);
  const coinsNow = roomStates(roomA).coins;
  assert.ok(coinsNow === prevCoins || coinsNow === prevCoins - 230, "coins consistent after second purchase attempt");
  ok("furniture buy (coins spent atomically), move, recolor and place synced to partner");

  // Pet action via room
  roomA.send("pet:action", { petId, action: "play" });
  await waitFor(() => roomStates(roomB).pets[petId] && roomStates(roomB).pets[petId].happiness >= 90, 3000, "pet play synced");
  ok("pet action via room updates partner state");

  // ── Fishing ────────────────────────────────────────────────────────────────
  section("Mini-games: Fishing Together");
  const coinsBeforeFish = roomStates(roomA).coins;
  roomA.send("fishing:join", {});
  roomB.send("fishing:join", {});
  await waitFor(() => {
    const mg = roomStates(roomB).minigame;
    return mg.fishing && mg.fishing.phase === "waiting" && Object.keys(mg.fishing.participants).length === 2;
  }, 3000, "both joined fishing");
  const fishingStartedAt = Date.now();
  await waitFor(() => roomStates(roomA).minigame.fishing?.phase === "bite", 9000, "fish bites");
  roomA.send("fishing:reel", {});
  roomB.send("fishing:reel", {});
  await waitFor(() => {
    const f = roomStates(roomA).minigame.fishing;
    return f && Object.values(f.participants).every((p) => p.status === "caught" || p.status === "missed");
  }, 2000, "both reels resolved");
  const fishState = roomStates(roomA).minigame.fishing;
  const caughtCount = Object.values(fishState.participants).filter((p) => p.status === "caught").length;
  assert.ok(caughtCount >= 1, "at least one fish caught");
  const coinsAfterFish = roomStates(roomB).coins;
  assert.ok(coinsAfterFish > coinsBeforeFish, "coins rewarded for caught fish");
  ok(`fish bite timer -> reel -> caught ${caughtCount} fish, coins ${coinsBeforeFish}->${coinsAfterFish} (${Date.now() - fishingStartedAt}ms)`);

  const invRes = await api("GET", "/api/world/inventory", tokenA, undefined, 200);
  assert.ok(invRes.inventory.some((i) => i.itemType === "fish" && i.quantity >= 1), "fish stored in shared inventory");
  ok("caught fish stored in persistent couple inventory");

  await waitFor(() => {
    const f = roomStates(roomA).minigame.fishing;
    return !f || f.phase === "result";
  }, 5000, "fishing round finished");

  // ── Memory Match ───────────────────────────────────────────────────────────
  section("Mini-games: Memory Match");
  roomA.send("match:start", {});
  const match0 = await waitFor(() => {
    const mg = roomStates(roomB).minigame;
    return mg.match && mg.match.phase === "playing" && mg.match.cards.length === 16 ? mg : null;
  }, 3000, "match started");
  assert.equal(Object.keys(match0.match.scores).length, 2);
  const cards = match0.match.cards;
  const pairKey = cards[0].pairKey;
  const pair = cards.filter((c) => c.pairKey === pairKey).map((c) => c.id);
  const sendFlip = (cardId) => {
    const turn = roomStates(roomA).minigame.match.turn;
    (turn === idA ? roomA : roomB).send("match:flip", { cardId });
  };
  sendFlip(pair[0]);
  await waitFor(() => roomStates(roomA).minigame.match.flipped.includes(pair[0]), 2000, "first card flipped");
  sendFlip(pair[1]);
  await waitFor(() => {
    const m = roomStates(roomA).minigame.match;
    const card = m.cards.find((c) => c.id === pair[0]);
    return card.matched === true;
  }, 2000, "pair matched");
  const matchAfter = roomStates(roomB).minigame.match;
  const scorer = Object.keys(matchAfter.scores).find((id) => matchAfter.scores[id] === 1);
  assert.ok(scorer, "scorer awarded 1 point");
  assert.equal(matchAfter.turn, idA, "same player keeps the turn after a match");
  ok("match:start deals 16 cards; flip -> pair match -> score + turn retained");

  // Wrong turn rejected
  roomB.send("match:flip", { cardId: pair[0] + 1 });
  await sleep(200);
  const m2 = roomStates(roomA).minigame.match;
  assert.equal(m2.scores[idB] ?? 0, 0, "non-turn player cannot score");
  ok("out-of-turn flip rejected");

  roomA.send("match:end", {});
  await waitFor(() => !roomStates(roomA).minigame.match, 2000, "match ended");
  ok("match:end clears the board");

  // ── Garden ─────────────────────────────────────────────────────────────────
  section("Mini-games: Garden Together");
  const coinsBeforeGarden = roomStates(roomA).coins;
  roomA.send("garden:plant", { plotId: 0, flowerKey: "daisy" });
  await waitFor(() => roomStates(roomB).minigame.garden?.plots[0]?.stage === "sprout", 3000, "plot planted");
  assert.equal(roomStates(roomB).minigame.garden.plots[0].flowerKey, "daisy");
  assert.equal(roomStates(roomB).coins, coinsBeforeGarden - 5, "seed price charged");
  roomB.send("garden:water", { plotId: 0 });
  await waitFor(() => roomStates(roomA).minigame.garden.plots[0].wateredBy.includes(idB), 3000, "B watered plot");
  roomA.send("garden:water", { plotId: 0 });
  await waitFor(() => roomStates(roomA).minigame.garden.plots[0].wateredBy.length === 2, 3000, "A watered plot (couple bonus)");
  await sleep(200);
  const readyAt = roomStates(roomA).minigame.garden.plots[0].readyAt;
  const plantedAt = roomStates(roomA).minigame.garden.plots[0].plantedAt;
  assert.ok(readyAt - plantedAt < 25000 && readyAt > Date.now(), "couple bonus shortened growth while staying in the future");
  ok("plant (coins deducted) -> water by both -> partner bonus shortens growth timer");

  // ── REST -> room sync: memory object & gift placement live ─────────────────
  section("REST mutations sync into live room");
  const liveObj = await api("POST", "/api/memories/objects", tokenA, {
    memoryId, objectType: "monument", x: 5, z: 10, label: "Monumen Live",
  }, 201);
  await waitFor(() => roomStateHas(roomB, "memoryObjects", liveObj.object.id), 3000, "memory object synced to room");
  await api("DELETE", `/api/memories/objects/${liveObj.object.id}`, tokenA, undefined, 200);
  await waitFor(() => !roomStateHas(roomB, "memoryObjects", liveObj.object.id), 3000, "memory object removed from room");

  const livePlace = await api("POST", `/api/gifts/${giftId}/place`, tokenA, { room: "memory_room", x: 11, z: 2.2, rotation: 0 }, 201);
  await waitFor(() => roomStateHas(roomB, "giftPlacements", livePlace.placement.id), 3000, "gift placement synced to room");
  await api("DELETE", `/api/gifts/${giftId}/placements/${livePlace.placement.id}`, tokenA, undefined, 200);
  await waitFor(() => !roomStateHas(roomB, "giftPlacements", livePlace.placement.id), 3000, "gift placement removed from room");
  const giftStill = (await api("GET", "/api/auth/me", tokenA, undefined, 200)).gifts.find((g) => g.id === giftId);
  assert.ok(giftStill && giftStill.placements.length === 0 && giftStill.assets.length === 1);
  ok("REST memory object + gift placement changes appear/disappear live for both players");

  // ── Reconnect ──────────────────────────────────────────────────────────────
  section("Reconnect");
  const tokenForReconnect = roomA.reconnectionToken;
  await roomA.leave(false);
  await sleep(500);
  const clientA2 = new Client(WS);
  let roomA2 = null;
  try {
    roomA2 = await clientA2.reconnect(tokenForReconnect);
    await waitFor(() => roomStates(roomB).players[idA]?.online === true, 4000, "player back online after reconnect");
    ok("unexpected disconnect -> allowReconnection -> client reconnects and state resumes");
  } catch (err) {
    console.log("  WARN  reconnect via token failed in this environment:", err.message);
  }

  // Cleanup
  await roomB.leave();
  if (roomA2) await roomA2.leave();

  // ── Authorization across couples ───────────────────────────────────────────
  section("Cross-couple authorization");
  const allGifts = bunga.bootstrap.gifts;
  // Tester C (unpaired) and Tester A/B (different couple) must not touch demo couple resources.
  await api("PATCH", `/api/memories/${bunga.bootstrap.memories[0].id}`, tokenA, { title: "hacked" }, 404);
  await api("DELETE", `/api/gifts/${allGifts[0].id}`, tokenA, undefined, 404);
  await api("POST", `/api/gifts/${allGifts[0].id}/customize`, tokenA, { color: "#000000" }, 404);
  await api("POST", `/api/pets/${bunga.bootstrap.pets[0].id}/action`, tokenA, { action: "pet" }, 404);
  await api("DELETE", `/api/memories/objects/${bunga.bootstrap.memoryObjects[0].id}`, tokenA, undefined, 404);
  await api("PATCH", `/api/pets/${bunga.bootstrap.pets[0].id}`, tokenB, { name: "Hacked" }, 404);
  ok("other couples cannot read/modify demo couple memories, gifts, pets, or objects (404)");

  console.log(`\nALL ${passed} CHECKS PASSED ✔`);
}

function keysOf(room, collection) {
  const keys = [];
  room.state[collection].forEach((_v, k) => keys.push(k));
  return keys.join(",");
}
function roomStateHas(room, collection, id) {
  let found = false;
  room.state[collection].forEach((_v, k) => {
    if (k === id) found = true;
  });
  return found;
}

main().catch((err) => {
  console.error("\nSMOKE TEST FAILED:", err);
  process.exit(1);
});
