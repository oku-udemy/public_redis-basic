const express = require("express");
const Redis = require("ioredis");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const CACHE_TTL = 300; // 5 分

// GET /products/:id — Cache-Aside の読み取り
app.get("/products/:id", async (req, res) => {
  const id = req.params.id;
  const cacheKey = `product:${id}`;
  const start = Date.now();

  // 1. キャッシュを確認
  const cached = await redis.get(cacheKey);
  if (cached) {
    const elapsed = Date.now() - start;
    console.log(`[cache hit] product:${id}  ${elapsed}ms`);
    return res.json({ source: "cache", elapsed_ms: elapsed, data: JSON.parse(cached) });
  }

  // 2. キャッシュミス → DB から取得
  console.log(`[cache miss] product:${id} — querying DB`);
  const { rows } = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
  if (rows.length === 0) {
    return res.status(404).json({ error: "not found" });
  }

  // 3. キャッシュに格納（TTL 付き）
  await redis.set(cacheKey, JSON.stringify(rows[0]), "EX", CACHE_TTL);
  console.log(`[cache set] product:${id}  TTL=${CACHE_TTL}s`);

  const elapsed = Date.now() - start;
  console.log(`[db query] product:${id}  ${elapsed}ms`);
  res.json({ source: "db", elapsed_ms: elapsed, data: rows[0] });
});

// POST /products — 書き込み時はキャッシュを削除
app.post("/products", async (req, res) => {
  const { name, price } = req.body;
  const { rows } = await pool.query(
    "INSERT INTO products (name, price) VALUES ($1, $2) RETURNING *",
    [name, price]
  );
  // キャッシュを削除（次回読み取り時に DB から最新を取得）
  const cacheKey = `product:${rows[0].id}`;
  await redis.del(cacheKey);
  console.log(`[cache del] ${cacheKey}`);
  res.status(201).json({ data: rows[0] });
});

// PUT /products/:id — 更新時もキャッシュを削除
app.put("/products/:id", async (req, res) => {
  const { name, price } = req.body;
  const { rows } = await pool.query(
    "UPDATE products SET name = $1, price = $2 WHERE id = $3 RETURNING *",
    [name, price, req.params.id]
  );
  if (rows.length === 0) {
    return res.status(404).json({ error: "not found" });
  }
  const cacheKey = `product:${req.params.id}`;
  await redis.del(cacheKey);
  console.log(`[cache del] ${cacheKey}`);
  res.json({ data: rows[0] });
});

app.listen(3000, () => console.log("[cache-aside] listening on port 3000"));
