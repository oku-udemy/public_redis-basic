const express = require("express");
const Redis = require("ioredis");
const { v4: uuidv4 } = require("uuid");

const app = express();
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL);
const LOCK_TTL = 10; // 10 秒

// POST /lock/acquire — ロック取得
app.post("/lock/acquire", async (req, res) => {
  const { resource } = req.body;
  if (!resource) {
    return res.status(400).json({ error: "resource is required" });
  }

  const lockKey = `lock:${resource}`;
  const ownerId = uuidv4();

  // SET NX EX で原子的にロック取得
  const result = await redis.set(lockKey, ownerId, "NX", "EX", LOCK_TTL);

  if (result === "OK") {
    console.log(`[lock] SET ${lockKey} ${ownerId} NX EX ${LOCK_TTL} → OK (ACQUIRED)`);
    return res.json({ acquired: true, resource, owner_id: ownerId, ttl: LOCK_TTL });
  }

  const currentOwner = await redis.get(lockKey);
  const ttl = await redis.ttl(lockKey);
  console.log(`[lock] SET ${lockKey} NX EX ${LOCK_TTL} → nil (DENIED)  GET → held by=${currentOwner}  TTL → ${ttl}s`);
  res.status(409).json({ acquired: false, resource, held_by: currentOwner, ttl });
});

// POST /lock/release — ロック解放
app.post("/lock/release", async (req, res) => {
  const { resource, owner_id } = req.body;
  if (!resource || !owner_id) {
    return res.status(400).json({ error: "resource and owner_id are required" });
  }

  const lockKey = `lock:${resource}`;

  // GET で所有者を確認してから DEL（デモ用の簡易実装）
  const currentOwner = await redis.get(lockKey);

  if (currentOwner === null) {
    console.log(`[lock] GET ${lockKey} → nil (NOT FOUND)`);
    return res.json({ released: false, reason: "lock does not exist" });
  }

  if (currentOwner !== owner_id) {
    console.log(`[lock] GET ${lockKey} → ${currentOwner} (REJECTED)  requester=${owner_id}`);
    return res.status(403).json({ released: false, reason: "not the lock owner" });
  }

  await redis.del(lockKey);
  console.log(`[lock] GET ${lockKey} → ${owner_id} (match)  DEL ${lockKey} → RELEASED`);
  res.json({ released: true, resource });
});

// GET /lock/status/:resource — ロック状態の確認
app.get("/lock/status/:resource", async (req, res) => {
  const lockKey = `lock:${req.params.resource}`;
  const owner = await redis.get(lockKey);

  if (owner === null) {
    console.log(`[lock] GET ${lockKey} → nil (unlocked)`);
    return res.json({ locked: false, resource: req.params.resource });
  }

  const ttl = await redis.ttl(lockKey);
  console.log(`[lock] GET ${lockKey} → ${owner}  TTL → ${ttl}s (locked)`);
  res.json({ locked: true, resource: req.params.resource, owner, ttl });
});

app.listen(3000, () => console.log(`[distributed-lock] listening on port 3000  TTL=${LOCK_TTL}s`));
