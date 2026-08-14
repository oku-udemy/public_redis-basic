#!/bin/bash
# レートリミッターの動作確認
# 起動: docker compose --profile rate-limiter up -d

BASE_URL="http://localhost:3001"

echo "=== レートリミッターのデモ（10 req / 60s） ==="
echo ""

# 1. 連続リクエスト（11 回 → 11 回目で 429）
echo "--- 1. 連続リクエスト（11 回送信） ---"
for i in $(seq 1 11); do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/data?user=user42")
  if [ "$STATUS" = "200" ]; then
    echo "  リクエスト $i: $STATUS OK"
  else
    echo "  リクエスト $i: $STATUS Too Many Requests"
  fi
done
echo ""

# 2. 制限超過時のレスポンス詳細
echo "--- 2. 制限超過時のレスポンス ---"
curl -s "$BASE_URL/api/data?user=user42" | jq .
echo ""

# 3. Redis のデータ確認
echo "--- 3. Redis のレートリミットデータ ---"
echo "ZCARD ratelimit:user42"
docker compose exec redis redis-cli ZCARD ratelimit:user42
echo ""
echo "ZRANGE ratelimit:user42 0 -1 WITHSCORES"
docker compose exec redis redis-cli ZRANGE ratelimit:user42 0 -1 WITHSCORES
echo ""

echo "--- 4. 60 秒待つとリクエストが再開される ---"
echo "(実際のデモでは少し待ってからリクエストを再送してください)"
