#!/bin/bash
# Write-Through パターンの動作確認
# 起動: docker compose --profile write-through up --build

echo "=== 1. データを書き込み（キャッシュと DB に同時更新） ==="
curl -s -X POST http://localhost:3002/products \
  -H "Content-Type: application/json" \
  -d '{"name": "新しい技術書", "price": 2980}'
echo ""

echo "=== 2. データを読み取り（キャッシュヒット） ==="
curl -s http://localhost:3002/products/6
echo ""

echo "=== 3. Redis CLI と DB で確認 ==="
echo "docker compose exec redis redis-cli GET product:6"
echo "docker compose exec postgres psql -U demo -d demo -c 'SELECT * FROM products WHERE id = 6;'"
