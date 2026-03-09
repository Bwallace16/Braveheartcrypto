# Braveheartcrypto

Crypto intelligence platform powered by [RuVector](https://github.com/ruvnet/ruvector) — a self-learning, self-optimizing vector database with graph intelligence and local AI.

## Features

- **Vector search** over crypto-asset embeddings using HNSW indexing
- **Graph intelligence** — Cypher-style queries to find correlated assets and market relationships
- **Self-learning** — GNN layers and the SONA engine improve search quality automatically from every query
- **Local AI** — no mandatory cloud dependencies; run models on-device

## Prerequisites

- Node.js 18 or higher (or [Bun](https://bun.sh))
- An Anthropic or OpenAI API key (for embedding generation)

## Getting Started

```bash
# 1. Clone
git clone https://github.com/Bwallace16/Braveheartcrypto.git
cd Braveheartcrypto

# 2. Install dependencies
bun install          # or: npm install

# 3. Configure environment
cp .env.example .env
# Edit .env and fill in your API keys

# 4. Run the demo
bun start            # or: node src/index.js
```

## Project Structure

```
Braveheartcrypto/
├── src/
│   ├── index.js     # Application entry point
│   ├── db.js        # RuVector client helpers (upsert, search, graph queries)
│   └── config.js    # Environment-based configuration
├── .env.example     # Environment variable template
├── .gitignore
└── package.json
```

## Configuration

All settings are driven by environment variables. See [`.env.example`](.env.example) for the full list.

| Variable | Default | Description |
|---|---|---|
| `RUVECTOR_DATA_DIR` | `./data/ruvector` | Persistent storage path |
| `RUVECTOR_DIMENSIONS` | `1536` | Embedding dimensions |
| `RUVECTOR_ENABLE_GNN` | `true` | Enable Graph Neural Network layer |
| `RUVECTOR_ENABLE_SONA` | `true` | Enable Self-Optimizing Neural Architecture |
| `ANTHROPIC_API_KEY` | — | Anthropic API key |
| `OPENAI_API_KEY` | — | OpenAI API key (for embeddings) |

## RuVector Integration

The `src/db.js` module exposes four helpers built on top of the `ruvector` npm package:

```js
import { upsert, search, graphQuery } from './db.js';

// Store a vector
await upsert('crypto_assets', { id: 'btc', vector: [...], metadata: { symbol: 'BTC' } });

// Find nearest neighbours
const results = await search('crypto_assets', queryVector, { topK: 5 });

// Graph query
const correlated = await graphQuery(
  'MATCH (a:Asset)-[:CORRELATED]->(b:Asset) RETURN a.symbol, b.symbol LIMIT 10'
);
```

## License

MIT
