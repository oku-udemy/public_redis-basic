# サンプルコード

このリポジトリは Udemy 講座「Redis 入門 — 基本操作から設計判断まで」のサンプルコードです。

<!-- publish-config
repository: https://github.com/oku-udemy/public_redis-basic.git
-->

## ディレクトリ構成

| ディレクトリ | 内容 |
|---|---|
| `ch02-ch05_redis-basics/` | 第2章〜第5章：Redis の基礎・データ構造・キー設計（共通） |
| `ch06-persistence/` | 第6章：永続化 |
| `ch07-cache-design-patterns/` | 第7章：キャッシュ設計パターン |
| `ch08-use-cases/` | 第8章：ユースケースとアーキテクチャパターン |

## 動作環境

- Docker / Docker Compose
- redis-cli（Docker コンテナ内の redis-cli を使用するため、ホストへのインストールは不要）

## 使い方

各章のディレクトリに移動して `docker compose up` で起動できます。

```sh
cd chNN-xxx
docker compose up
```

### 第2章〜第5章（redis-cli ハンズオン）

第2章〜第5章は同じ Docker Compose 環境を共有します。

```sh
cd ch02-ch05_redis-basics
docker compose up -d
docker compose exec redis redis-cli
```

### 第6章（永続化）

```sh
cd ch06-persistence
docker compose up -d
docker compose exec redis redis-cli
```

AOF が有効化された状態で起動します。ボリュームマウントにより、コンテナ再起動後もデータが保持されます。

### 第7章（キャッシュ設計パターン）

profile を指定して各パターンを個別に起動します。

```sh
cd ch07-cache-design-patterns

# Cache-Aside パターン（ポート 3001）
docker compose --profile cache-aside up --build

# Write-Through パターン（ポート 3002）
docker compose --profile write-through up --build

# Write-Behind パターン（ポート 3003）
docker compose --profile write-behind up --build
```

### 第8章（ユースケース）

profile を指定して各ユースケースを個別に起動します。

```sh
cd ch08-use-cases

# セッション管理（ポート 8080）
docker compose --profile session up --build

# レートリミッティング（ポート 3001）
docker compose --profile rate-limiter up --build

# ランキング（ポート 3002）
docker compose --profile ranking up --build

# 分散ロック（ポート 3003）
docker compose --profile distributed-lock up --build
```

## クリーンアップ

```sh
docker compose down -v
```
