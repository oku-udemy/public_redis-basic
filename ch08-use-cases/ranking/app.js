const express = require("express");
const Redis = require("ioredis");

const app = express();
app.use(express.json());

const redis = new Redis(process.env.REDIS_URL);
const RANKING_KEY = "ranking:game";

// 初期データの投入
async function seedData() {
  const exists = await redis.exists(RANKING_KEY);
  if (!exists) {
    await redis.zadd(RANKING_KEY,
      1500, "player:alice",
      2300, "player:bob",
      1800, "player:carol",
      2100, "player:dave",
      1700, "player:eve"
    );
    console.log("[ranking] seeded initial data");
  }
}

// GET /ranking — ランキング表示
app.get("/ranking", async (req, res) => {
  const top = parseInt(req.query.top) || 10;
  const results = await redis.zrevrange(RANKING_KEY, 0, top - 1, "WITHSCORES");

  // [member, score, member, score, ...] → [{rank, player, score}, ...]
  const ranking = [];
  for (let i = 0; i < results.length; i += 2) {
    ranking.push({
      rank: i / 2 + 1,
      player: results[i],
      score: Number(results[i + 1]),
    });
  }

  const total = await redis.zcard(RANKING_KEY);
  console.log(`[ranking] ZREVRANGE ${RANKING_KEY} 0 ${top - 1} WITHSCORES → ${ranking.length} players`);
  res.json({ total, ranking });
});

// POST /ranking/score — スコア登録・上書き（ZADD）
app.post("/ranking/score", async (req, res) => {
  const { player, score } = req.body;
  if (!player || score === undefined) {
    return res.status(400).json({ error: "player and score are required" });
  }

  await redis.zadd(RANKING_KEY, score, player);
  const rank = await redis.zrevrank(RANKING_KEY, player);

  console.log(`[ranking] ZADD ${player} = ${score}  rank=#${rank + 1}`);
  res.json({ player, score, rank: rank + 1 });
});

// POST /ranking/increment — スコア加算（ZINCRBY）
app.post("/ranking/increment", async (req, res) => {
  const { player, points } = req.body;
  if (!player || points === undefined) {
    return res.status(400).json({ error: "player and points are required" });
  }

  const newScore = await redis.zincrby(RANKING_KEY, points, player);
  const rank = await redis.zrevrank(RANKING_KEY, player);

  console.log(`[ranking] ZINCRBY ${player} +${points} → ${newScore}  rank=#${rank + 1}`);
  res.json({ player, score: Number(newScore), rank: rank + 1 });
});

// GET /ranking/player/:name — 個別プレイヤーの順位
app.get("/ranking/player/:name", async (req, res) => {
  const player = req.params.name;
  const score = await redis.zscore(RANKING_KEY, player);
  if (score === null) {
    return res.status(404).json({ error: "player not found" });
  }
  const rank = await redis.zrevrank(RANKING_KEY, player);
  console.log(`[ranking] ZSCORE ${player} = ${score}  ZREVRANK rank=#${rank + 1}`);
  res.json({ player, score: Number(score), rank: rank + 1 });
});

seedData().then(() => {
  app.listen(3000, () => console.log("[ranking] listening on port 3000"));
});
