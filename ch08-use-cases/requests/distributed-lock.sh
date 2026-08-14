#!/bin/bash
# 分散ロックの動作確認
# 起動: docker compose --profile distributed-lock up -d

BASE_URL="http://localhost:3003"

echo "=== 分散ロックのデモ ==="
echo ""

# 1. ロック取得（1 つ目）
echo "--- 1. ロック取得（プロセス A） ---"
RESULT=$(curl -s -X POST "$BASE_URL/lock/acquire" \
  -H "Content-Type: application/json" \
  -d '{"resource": "order:12345"}')
echo "$RESULT" | jq .
OWNER_A=$(echo "$RESULT" | jq -r '.owner_id')
echo ""

# 2. ロック取得（2 つ目 — 失敗するはず）
echo "--- 2. ロック取得（プロセス B — 失敗） ---"
curl -s -X POST "$BASE_URL/lock/acquire" \
  -H "Content-Type: application/json" \
  -d '{"resource": "order:12345"}' | jq .
echo ""

# 3. ロック状態の確認
echo "--- 3. ロック状態の確認 ---"
curl -s "$BASE_URL/lock/status/order:12345" | jq .
echo ""

# 4. Redis の生データ確認
echo "--- 4. Redis のロックデータ ---"
echo "GET lock:order:12345"
docker compose exec redis redis-cli GET lock:order:12345
echo ""
echo "TTL lock:order:12345"
docker compose exec redis redis-cli TTL lock:order:12345
echo ""

# 5. ロック解放
echo "--- 5. ロック解放（プロセス A） ---"
curl -s -X POST "$BASE_URL/lock/release" \
  -H "Content-Type: application/json" \
  -d "{\"resource\": \"order:12345\", \"owner_id\": \"$OWNER_A\"}" | jq .
echo ""

# 6. 解放後に再取得
echo "--- 6. ロック再取得（プロセス B — 成功） ---"
curl -s -X POST "$BASE_URL/lock/acquire" \
  -H "Content-Type: application/json" \
  -d '{"resource": "order:12345"}' | jq .
