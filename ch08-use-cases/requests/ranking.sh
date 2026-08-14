#!/bin/bash
# ランキングの動作確認
# 起動: docker compose --profile ranking up -d

BASE_URL="http://localhost:3002"

echo "=== ランキングのデモ ==="
echo ""

# 1. 初期ランキング表示
echo "--- 1. 初期ランキング ---"
curl -s "$BASE_URL/ranking" | jq .
echo ""

# 2. スコア登録（ZADD — 上書き）
echo "--- 2. スコア登録（player:alice を 2500 に上書き） ---"
curl -s -X POST "$BASE_URL/ranking/score" \
  -H "Content-Type: application/json" \
  -d '{"player": "player:alice", "score": 2500}' | jq .
echo ""

# 3. スコア加算（ZINCRBY）
echo "--- 3. スコア加算（player:carol に +200） ---"
curl -s -X POST "$BASE_URL/ranking/increment" \
  -H "Content-Type: application/json" \
  -d '{"player": "player:carol", "points": 200}' | jq .
echo ""

# 4. 更新後のランキング確認
echo "--- 4. 更新後のランキング ---"
curl -s "$BASE_URL/ranking" | jq .
echo ""

# 5. 個別プレイヤーの順位確認
echo "--- 5. player:carol の順位 ---"
curl -s "$BASE_URL/ranking/player/player:carol" | jq .
echo ""

# 6. Redis の生データ確認
echo "--- 6. Redis の Sorted Set データ ---"
echo "ZREVRANGE ranking:game 0 -1 WITHSCORES"
docker compose exec redis redis-cli ZREVRANGE ranking:game 0 -1 WITHSCORES
echo ""
echo "ZCARD ranking:game"
docker compose exec redis redis-cli ZCARD ranking:game
