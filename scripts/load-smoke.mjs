// Load smoke test: N socket clients pair up, match, and exchange messages.
// Reports match latency + message round-trip p50/p95 and throughput.
// Usage: node scripts/load-smoke.mjs [baseUrl] [clients] [messagesPerClient]
//   node scripts/load-smoke.mjs http://localhost:3000 50 20
// Exit 1 if matching or delivery falls below 95% — a smoke gate, not a
// full load test (see docs/06 for staged load targets).
import { io } from "socket.io-client";

const base = process.argv[2] || "http://localhost:3000";
const CLIENTS = Math.max(2, Number(process.argv[3] || 50));
const MESSAGES = Math.max(1, Number(process.argv[4] || 20));
const TIMEOUT_MS = 30000;

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

async function newSession() {
  const response = await fetch(`${base}/api/session`);
  if (!response.ok) throw new Error(`session failed: ${response.status}`);
  return response.json();
}

function waitFor(socket, event, timeoutMs = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting ${event}`)), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

const startedAt = Date.now();
const sessions = [];
for (let i = 0; i < CLIENTS; i++) sessions.push(await newSession());
console.log(`sessions: ${sessions.length} issued in ${Date.now() - startedAt}ms`);

const filters = { minAge: 18, maxAge: 80, gender: "ANY", country: "", city: "", smartWiden: true };
const clients = sessions.map((session, index) => {
  const socket = io(base, {
    path: "/socket.io",
    auth: { token: session.token },
    transports: ["websocket"],
    reconnection: false
  });
  return { index, session, socket, roomId: null, received: 0, latencies: [] };
});

await Promise.all(clients.map((client) => waitFor(client.socket, "session:ready")));
console.log(`sockets connected: ${clients.length}`);

const matchStartedAt = Date.now();
const matchLatencies = [];
await Promise.all(
  clients.map(async (client) => {
    const matched = waitFor(client.socket, "match:found");
    client.socket.emit("queue:join", {
      profile: { alias: `Load${client.index}`, age: 25, gender: "ANY", country: "", city: "" },
      filters
    });
    const payload = await matched;
    client.roomId = payload.roomId;
    matchLatencies.push(Date.now() - matchStartedAt);
  })
);
matchLatencies.sort((a, b) => a - b);
console.log(
  `matched: ${clients.filter((c) => c.roomId).length}/${CLIENTS} ` +
    `p50=${percentile(matchLatencies, 50)}ms p95=${percentile(matchLatencies, 95)}ms`
);

// Message phase: each client sends MESSAGES, timing send->echo-ack via the
// server-broadcast copy of its own message (chat:message to sender).
const sendStartedAt = Date.now();
let sent = 0;
await Promise.all(
  clients.map(async (client) => {
    for (let i = 0; i < MESSAGES; i++) {
      const marker = `load-${client.index}-${i}-${Date.now()}`;
      const echoed = new Promise((resolve) => {
        const handler = (message) => {
          if (message.text === marker) {
            client.socket.off("chat:message", handler);
            resolve();
          }
        };
        client.socket.on("chat:message", handler);
        setTimeout(() => {
          client.socket.off("chat:message", handler);
          resolve();
        }, TIMEOUT_MS);
      });
      const t0 = Date.now();
      client.socket.emit("chat:send", { roomId: client.roomId, text: marker });
      sent++;
      await echoed;
      client.latencies.push(Date.now() - t0);
      client.received++;
    }
  })
);
const sendElapsedMs = Date.now() - sendStartedAt;
const allLatencies = clients.flatMap((c) => c.latencies).sort((a, b) => a - b);
const delivered = clients.reduce((sum, c) => sum + c.received, 0);
console.log(
  `messages: sent=${sent} acked=${delivered} in ${sendElapsedMs}ms ` +
    `(${(sent / (sendElapsedMs / 1000)).toFixed(1)} msg/s) ` +
    `round-trip p50=${percentile(allLatencies, 50)}ms p95=${percentile(allLatencies, 95)}ms ` +
    `max=${allLatencies[allLatencies.length - 1] ?? 0}ms`
);

for (const client of clients) {
  client.socket.emit("queue:leave");
  client.socket.disconnect();
}

const matchRate = clients.filter((c) => c.roomId).length / CLIENTS;
const deliveryRate = sent === 0 ? 0 : delivered / sent;
const ok = matchRate >= 0.95 && deliveryRate >= 0.95;
console.log(ok ? "LOAD SMOKE PASSED" : "LOAD SMOKE FAILED");
process.exit(ok ? 0 : 1);
