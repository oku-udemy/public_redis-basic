#!/bin/bash
# セッション管理の動作確認
# 起動: docker compose --profile session up -d

BASE_URL="http://localhost:8080"
COOKIE_FILE="/tmp/ch08-session-cookies.txt"

echo "=== セッション管理のデモ ==="
echo ""

# 1. ログイン
echo "--- 1. ログイン ---"
curl -s -c "$COOKIE_FILE" -X POST "$BASE_URL/login" \
  -H "Content-Type: application/json" \
  -d '{"username": "tanaka"}' | jq .
echo ""

# 2. プロフィール確認（どのサーバーに振り分けられるか注目）
echo "--- 2. プロフィール確認（1 回目） ---"
curl -s -b "$COOKIE_FILE" "$BASE_URL/profile" | jq .
echo ""

echo "--- 3. プロフィール確認（2 回目 — 別サーバーに振り分けられる可能性あり） ---"
curl -s -b "$COOKIE_FILE" "$BASE_URL/profile" | jq .
echo ""

# 3. redis-cli でセッションの中身を確認
echo "--- 4. Redis のセッションデータを確認 ---"
echo "KEYS session:*"
docker compose exec redis redis-cli KEYS "session:*"
echo ""

SESSION_KEY=$(docker compose exec redis redis-cli KEYS "session:*" | head -1 | tr -d '\r')
if [ -n "$SESSION_KEY" ]; then
  echo "HGETALL $SESSION_KEY"
  docker compose exec redis redis-cli HGETALL "$SESSION_KEY"
  echo ""
  echo "TTL $SESSION_KEY"
  docker compose exec redis redis-cli TTL "$SESSION_KEY"
fi
echo ""

# 4. サーバー停止テスト
echo "--- 5. web1 を停止 ---"
docker compose stop web1
echo ""

echo "--- 6. 停止後のプロフィール確認（セッション維持を確認） ---"
curl -s -b "$COOKIE_FILE" "$BASE_URL/profile" | jq .
echo ""

echo "--- 7. web1 を再起動 ---"
docker compose start web1
echo ""

# 5. ログアウト
echo "--- 8. ログアウト ---"
curl -s -b "$COOKIE_FILE" -X POST "$BASE_URL/logout" | jq .
echo ""

rm -f "$COOKIE_FILE"
