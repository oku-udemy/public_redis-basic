const express = require("express");
const Redis = require("ioredis");

const app = express();
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL);

// GET /products/:id — キャッシュから取得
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

  const elapsed = Date.now() - start;
  console.log(`[cache miss] product:${id}  ${elapsed}ms`);
  res.status(404).json({ error: "not found in cache" });
});

// POST /products — キャッシュにのみ書き込み、DB 反映はワーカーに委任
app.post("/products", async (req, res) => {
  const { id, name, price } = req.body;
  const start = Date.now();
  const product = { id, name, price, created_at: new Date().toISOString() };

  // 1. キャッシュに書き込み
  const cacheKey = `product:${id}`;
  await redis.set(cacheKey, JSON.stringify(product));
  console.log(`[cache set] ${cacheKey} — DB 書き込みはワーカーに委任`);

  // 2. 書き込みキューに追加（ワーカーが処理する）
  await redis.rpush("write_queue", JSON.stringify(product));
  console.log(`[queue push] product:${id} を書き込みキューに追加`);

  const elapsed = Date.now() - start;
  res.status(201).json({ elapsed_ms: elapsed, data: product });
});

app.listen(3000, () => console.log("[write-behind] listening on port 3000"));
