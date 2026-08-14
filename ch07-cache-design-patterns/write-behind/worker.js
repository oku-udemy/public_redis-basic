const Redis = require("ioredis");
const { Pool } = require("pg");

const redis = new Redis(process.env.REDIS_URL);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const POLL_INTERVAL = 5000; // 5 秒ごとにキューを確認

async function processQueue() {
  const item = await redis.lpop("write_queue");
  if (!item) return;

  const product = JSON.parse(item);
  try {
    await pool.query(
      "INSERT INTO products (id, name, price) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET name = $2, price = $3",
      [product.id, product.name, product.price]
    );
    console.log(`[db write] product:${product.id} — DB に反映完了`);
  } catch (err) {
    console.error(`[db error] product:${product.id}:`, err.message);
    // 失敗時はキューに戻す
    await redis.rpush("write_queue", item);
  }
}

async function run() {
  console.log("[worker] バックグラウンドワーカー起動 — キューを監視中");
  while (true) {
    await processQueue();
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
  }
}

run().catch(console.error);
