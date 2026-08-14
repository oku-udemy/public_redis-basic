#!/bin/bash
# Cache-Aside パターンの動作確認
# 起動: docker compose --profile cache-aside up --build

echo "=== 1. キャッシュミス（初回アクセス） ==="
curl -s http://localhost:3001/products/1
echo ""

echo "=== 2. キャッシュヒット（2回目） ==="
curl -s http://localhost:3001/products/1
echo ""

echo "=== 3. Redis CLI でキャッシュを確認 ==="
echo "docker compose exec redis redis-cli GET product:1"
echo "docker compose exec redis redis-cli TTL product:1"
