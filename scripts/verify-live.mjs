// Live verification against a running VibeBridge server.
// Usage: node scripts/verify-live.mjs [baseUrl]
import { io } from "socket.io-client";

const base = process.argv[2] || "http://localhost:3000";
let failures = 0;
function check(name, condition, extra = "") {
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
  if (!condition) failures++;
}
async function json(path, options = {}) {
  const response = await fetch(`${base}${path}`, options);
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body, headers: response.headers };
}
function waitFor(socket, event, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting ${event}`)), timeoutMs);
    socket.once(event, (payload) => { clearTimeout(timer); resolve(payload); });
  });
}

const health = await json("/api/health");
check("GET /api/health", health.body.ok === true, JSON.stringify(health.body));

const page = await fetch(`${base}/`);
const html = await page.text();
check("GET / renders VibeBridge", page.status === 200 && html.includes("VibeBridge"));

const sessionA = await json("/api/session");
const sessionB = await json("/api/session");
check("anonymous sessions issued without signup", Boolean(sessionA.body.token && sessionB.body.token && sessionA.body.actorId !== sessionB.body.actorId));
check("session payload hides risk score", !("riskScore" in sessionA.body) && !("blocked" in sessionA.body));

const authA = { Authorization: `Bearer ${sessionA.body.token}`, "Content-Type": "application/json" };

// photo presign + local upload
const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const presign = await json("/api/uploads/presign", {
  method: "POST", headers: authA,
  body: JSON.stringify({ contentType: "image/png", size: png.length })
});
check("POST /api/uploads/presign", Boolean(presign.body.uploadUrl && presign.body.imageUrl), presign.body.mode);
const upload = await fetch(`${base}${presign.body.uploadUrl}`, {
  method: "PUT", headers: { Authorization: authA.Authorization, "Content-Type": "image/png" }, body: png
});
check("PUT uploaded photo", upload.ok);
const badPresign = await json("/api/uploads/presign", {
  method: "POST", headers: authA,
  body: JSON.stringify({ contentType: "image/gif", size: 100 })
});
check("invalid photo type rejected", badPresign.status === 400);

// demo Pro upgrade
const checkout = await json("/api/billing/checkout", { method: "POST", headers: authA });
check("POST /api/billing/checkout (demo Pro)", checkout.body.tier === "PRO", checkout.body.mode);

// optional signup keeps actorId
const signup = await json("/api/auth/optional-signup", {
  method: "POST", headers: authA,
  body: JSON.stringify({ mode: "signup", email: `verify-${Date.now()}@example.com`, password: "password123" })
});
check("optional signup upgrades guest in place", signup.body.kind === "user" && signup.body.actorId === sessionA.body.actorId);

// socket match + chat + friend + skip
const socketA = io(base, { path: "/socket.io", auth: { token: signup.body.token }, transports: ["websocket"] });
const socketB = io(base, { path: "/socket.io", auth: { token: sessionB.body.token }, transports: ["websocket"] });
await Promise.all([waitFor(socketA, "session:ready"), waitFor(socketB, "session:ready")]);
check("socket session:ready both sides", true);

const filters = { minAge: 18, maxAge: 80, gender: "ANY", country: "", city: "", smartWiden: true };
const matchA = waitFor(socketA, "match:found");
const matchB = waitFor(socketB, "match:found");
socketA.emit("queue:join", { profile: { alias: "VerifyA", age: 25, gender: "MALE", country: "Pakistan", city: "Lahore" }, filters });
socketB.emit("queue:join", { profile: { alias: "VerifyB", age: 24, gender: "FEMALE", country: "Pakistan", city: "Lahore" }, filters });
const [foundA, foundB] = await Promise.all([matchA, matchB]);
check("two strangers matched", foundA.roomId === foundB.roomId && foundA.partner.alias === "VerifyB");

const gotText = waitFor(socketB, "chat:message");
socketA.emit("chat:send", { roomId: foundA.roomId, text: "live verify hello" });
check("chat message delivered", (await gotText).text === "live verify hello");

const gotPhoto = waitFor(socketB, "chat:message");
socketA.emit("chat:send", { roomId: foundA.roomId, imageUrl: presign.body.imageUrl });
check("photo message delivered", (await gotPhoto).imageUrl === presign.body.imageUrl);

const incoming = waitFor(socketB, "call:incoming");
socketA.emit("call:invite", { roomId: foundA.roomId });
check("call invite delivered", (await incoming).fromAlias === "VerifyA");
const accepted = waitFor(socketA, "call:accepted");
socketB.emit("call:accept", { roomId: foundA.roomId });
await accepted;
check("call accept relayed", true);

const requestReceived = waitFor(socketB, "friend:request-received");
socketA.emit("friend:request", { targetActorId: sessionB.body.actorId });
const request = await requestReceived;
const friendUpdated = waitFor(socketA, "friend:updated");
socketB.emit("friend:respond", { requestId: request.id, accept: true });
check("friend request accepted", (await friendUpdated).status === "friends");

const ended = waitFor(socketB, "match:ended");
socketA.emit("match:skip", { profile: { alias: "VerifyA", age: 25 }, filters });
check("skip ends partner chat generically", (await ended).message === "Chat ended");
socketA.emit("queue:leave");
socketA.disconnect();
socketB.disconnect();

console.log(failures === 0 ? "\nALL LIVE CHECKS PASSED" : `\n${failures} LIVE CHECKS FAILED`);
process.exit(failures === 0 ? 0 : 1);
