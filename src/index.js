/**
 * Braveheartcrypto — entry point
 *
 * Demonstrates core RuVector integration:
 *   1. Initialise the self-learning vector database
 *   2. Store sample crypto-asset embeddings
 *   3. Run a similarity search
 *   4. Execute a graph relationship query
 */
import { getClient, upsert, search, graphQuery, closeClient } from './db.js';
import { config } from './config.js';

async function main() {
  console.log(`\n🗡  Braveheartcrypto — RuVector Setup\n`);
  console.log(`Environment : ${config.app.environment}`);
  console.log(`Dimensions  : ${config.ruvector.dimensions}`);
  console.log(`Data dir    : ${config.ruvector.dataDir}\n`);

  // 1. Ensure the database is reachable
  await getClient();

  // 2. Upsert sample asset vectors
  //    (Replace with real embedding vectors from your model)
  const assets = [
    { id: 'btc',  symbol: 'BTC',  name: 'Bitcoin' },
    { id: 'eth',  symbol: 'ETH',  name: 'Ethereum' },
    { id: 'sol',  symbol: 'SOL',  name: 'Solana' },
    { id: 'ada',  symbol: 'ADA',  name: 'Cardano' },
    { id: 'dot',  symbol: 'DOT',  name: 'Polkadot' },
  ];

  console.log('Upserting asset vectors …');
  for (const asset of assets) {
    // Placeholder 1536-dimensional zero vector — swap with real embeddings
    const vector = Array.from({ length: config.ruvector.dimensions }, () =>
      Math.random() * 2 - 1,
    );
    await upsert('crypto_assets', {
      id: asset.id,
      vector,
      metadata: { symbol: asset.symbol, name: asset.name },
    });
  }
  console.log(`Upserted ${assets.length} assets.\n`);

  // 3. Similarity search — find assets most similar to BTC's random vector
  console.log('Running similarity search (topK=3) …');
  const queryVector = Array.from({ length: config.ruvector.dimensions }, () =>
    Math.random() * 2 - 1,
  );
  const results = await search('crypto_assets', queryVector, { topK: 3 });
  console.log('Nearest neighbours:', results);
  console.log();

  // 4. Graph query — find correlated assets
  console.log('Running graph query …');
  const graphResults = await graphQuery(
    'MATCH (a:Asset)-[:CORRELATED]->(b:Asset) RETURN a.symbol, b.symbol LIMIT 5',
  );
  console.log('Graph results:', graphResults);
  console.log();

  console.log('✓  Setup complete — RuVector is ready.\n');

  await closeClient();
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
