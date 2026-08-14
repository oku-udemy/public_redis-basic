const express = require("express");
const Redis = require("ioredis");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const CACHE_TTL = 300;

// GET /products/:id — キャッシュから直接取得
app.get("/products/:id", async (req, res) => {
  const id = req.params.id;
  const cacheKey = `product:${id}`;
  const start = Date.now();

  const cached = await redis.get(cacheKey);
  if (cached) {
    const elapsed = Date.now() - start;
    console.log(`[cache hit] product:${id}  ${elapsed}ms`);
    return res.json({ source: "cache", elapsed_ms: elapsed, data: JSON.parse(cached) });
  }

  // Write-Through でもキャッシュミスは起こりうる（初回 or TTL 切れ）
  console.log(`[cache miss] product:${id} — querying DB`);
  const { rows } = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
  if (rows.length === 0) {
    return res.status(404).json({ error: "not found" });
  }
  await redis.set(cacheKey, JSON.stringify(rows[0]), "EX", CACHE_TTL);
  const elapsed = Date.now() - start;
  res.json({ source: "db", elapsed_ms: elapsed, data: rows[0] });
});

// POST /products — キャッシュと DB を同時に更新
app.post("/products", async (req, res) => {
  const { name, price } = req.body;
  const start = Date.now();

  // 1. DB に書き込み
  const { rows } = await pool.query(
    "INSERT INTO products (name, price) VALUES ($1, $2) RETURNING *",
    [name, price]
  );
  console.log(`[db write] product:${rows[0].id}`);

  // 2. キャッシュにも書き込み（同期）
  const cacheKey = `product:${rows[0].id}`;
  await redis.set(cacheKey, JSON.stringify(rows[0]), "EX", CACHE_TTL);
  console.log(`[cache set] ${cacheKey}  TTL=${CACHE_TTL}s`);

  const elapsed = Date.now() - start;
  res.status(201).json({ elapsed_ms: elapsed, data: rows[0] });
});

// PUT /products/:id — キャッシュと DB を同時に更新
app.put("/products/:id", async (req, res) => {
  const { name, price } = req.body;
  const start = Date.now();

  // 1. DB に書き込み
  const { rows } = await pool.query(
    "UPDATE products SET name = $1, price = $2 WHERE id = $3 RETURNING *",
    [name, price, req.params.id]
  );
  if (rows.length === 0) {
    return res.status(404).json({ error: "not found" });
  }
  console.log(`[db write] product:${req.params.id}`);

  // 2. キャッシュにも書き込み（同期）
  const cacheKey = `product:${req.params.id}`;
  await redis.set(cacheKey, JSON.stringify(rows[0]), "EX", CACHE_TTL);
  console.log(`[cache set] ${cacheKey}  TTL=${CACHE_TTL}s`);

  const elapsed = Date.now() - start;
  res.json({ elapsed_ms: elapsed, data: rows[0] });
});

app.listen(3000, () => console.log("[write-through] listening on port 3000"));
