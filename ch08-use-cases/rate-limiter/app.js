const express = require("express");
const Redis = require("ioredis");
const { v4: uuidv4 } = require("uuid");

const app = express();
const redis = new Redis(process.env.REDIS_URL);

const WINDOW_SIZE = 60; // 60 秒
const MAX_REQUESTS = 10; // 1 分間に 10 リクエストまで

// スライディングウィンドウによるレートリミッター
async function checkRateLimit(userId) {
  const key = `ratelimit:${userId}`;
  const now = Date.now();
  const windowStart = now - WINDOW_SIZE * 1000;

  // 1. 古いエントリを削除
  await redis.zremrangebyscore(key, 0, windowStart);

  // 2. 現在のリクエスト数を確認
  const count = await redis.zcard(key);

  if (count >= MAX_REQUESTS) {
    return { allowed: false, count, limit: MAX_REQUESTS };
  }

  // 3. 新しいリクエストを追加
  await redis.zadd(key, now, uuidv4());
  await redis.expire(key, WINDOW_SIZE);

  return { allowed: true, count: count + 1, limit: MAX_REQUESTS };
}

// GET /api/data — レートリミット付き API
app.get("/api/data", async (req, res) => {
  const userId = req.query.user || "anonymous";
  const result = await checkRateLimit(userId);

  res.set("X-RateLimit-Limit", result.limit);
  res.set("X-RateLimit-Remaining", Math.max(0, result.limit - result.count));

  if (!result.allowed) {
    console.log(`[rate-limit] BLOCKED user:${userId}  ${result.count}/${result.limit}`);
    return res.status(429).json({
      error: "Too Many Requests",
      limit: result.limit,
      window_seconds: WINDOW_SIZE,
      retry_after_seconds: WINDOW_SIZE,
    });
  }

  console.log(`[rate-limit] OK user:${userId}  ${result.count}/${result.limit}`);
  res.json({
    message: "success",
    remaining: result.limit - result.count,
    data: { timestamp: new Date().toISOString() },
  });
});

app.listen(3000, () =>
  console.log(`[rate-limiter] listening on port 3000  (${MAX_REQUESTS} req / ${WINDOW_SIZE}s)`)
);
