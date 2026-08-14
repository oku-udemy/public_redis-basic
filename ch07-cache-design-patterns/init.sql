CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO products (name, price) VALUES
    ('Redis 入門書', 2800),
    ('Docker 実践ガイド', 3200),
    ('PostgreSQL 徹底解説', 3500),
    ('Linux コマンドブック', 1800),
    ('ネットワーク入門', 2400);
