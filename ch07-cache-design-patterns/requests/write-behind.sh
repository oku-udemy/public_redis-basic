#!/bin/bash
# Write-Behind パターンの動作確認
# 起動: docker compose --profile write-behind up --build

echo "=== 1. データを書き込み（キャッシュにのみ書き込み） ==="
curl -s -X POST http://localhost:3003/products \
  -H "Content-Type: application/json" \
  -d '{"id": 100, "name": "Write-Behind テスト", "price": 1500}'
echo ""

echo "=== 2. Redis CLI でキャッシュを確認（即座に反映） ==="
echo "docker compose exec redis redis-cli GET product:100"
echo ""

echo "=== 3. DB を確認（まだ反映されていない） ==="
echo "docker compose exec postgres psql -U demo -d demo -c 'SELECT * FROM products WHERE id = 100;'"
echo ""

echo "=== 4. 5 秒待ってから DB を再確認（ワーカーが反映） ==="
echo "sleep 5"
echo "docker compose exec postgres psql -U demo -d demo -c 'SELECT * FROM products WHERE id = 100;'"
