const express = require("express");
const Redis = require("ioredis");
const cookieParser = require("cookie-parser");
const { v4: uuidv4 } = require("uuid");
const os = require("os");

const app = express();
app.use(express.json());
app.use(cookieParser());

const redis = new Redis(process.env.REDIS_URL);
const SERVER_ID = os.hostname();
const SESSION_TTL = 1800; // 30 分

// セッションの取得
async function getSession(sessionId) {
  const data = await redis.hgetall(`session:${sessionId}`);
  if (Object.keys(data).length === 0) return null;
  // TTL をリセット（アクティブなセッションを延長）
  await redis.expire(`session:${sessionId}`, SESSION_TTL);
  return data;
}

// POST /login — ログイン（セッション作成）
app.post("/login", async (req, res) => {
  const { username } = req.body;
  if (!username) {
    return res.status(400).json({ error: "username is required" });
  }

  const sessionId = uuidv4();
  await redis.hset(`session:${sessionId}`,
    "user_id", Math.floor(Math.random() * 1000),
    "username", username,
    "role", "user",
    "created_at", new Date().toISOString()
  );
  await redis.expire(`session:${sessionId}`, SESSION_TTL);

  console.log(`[${SERVER_ID}] login: ${username}  session:${sessionId}`);

  res.cookie("session_id", sessionId, { httpOnly: true });
  res.json({ message: "logged in", server: SERVER_ID, session_id: sessionId });
});

// GET /profile — セッション確認
app.get("/profile", async (req, res) => {
  const sessionId = req.cookies.session_id;
  if (!sessionId) {
    return res.status(401).json({ error: "not logged in", server: SERVER_ID });
  }

  const session = await getSession(sessionId);
  if (!session) {
    return res.status(401).json({ error: "session expired", server: SERVER_ID });
  }

  console.log(`[${SERVER_ID}] profile: ${session.username}`);
  res.json({ server: SERVER_ID, session });
});

// POST /logout — ログアウト（セッション削除）
app.post("/logout", async (req, res) => {
  const sessionId = req.cookies.session_id;
  if (sessionId) {
    await redis.del(`session:${sessionId}`);
    console.log(`[${SERVER_ID}] logout: session:${sessionId}`);
  }
  res.clearCookie("session_id");
  res.json({ message: "logged out", server: SERVER_ID });
});

app.listen(3000, () => console.log(`[${SERVER_ID}] session app listening on port 3000`));
