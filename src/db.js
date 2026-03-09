/**
 * RuVector database initialisation and helper utilities.
 */
import { createClient } from 'ruvector';
import { config } from './config.js';

let _client = null;

/**
 * Returns (and lazily creates) the shared RuVector client.
 * @returns {Promise<import('ruvector').RuVectorClient>}
 */
export async function getClient() {
  if (_client) return _client;

  _client = await createClient({
    dataDir: config.ruvector.dataDir,
    dimensions: config.ruvector.dimensions,
    hnsw: {
      m: config.ruvector.hnswM,
      efConstruction: config.ruvector.hnswEfConstruction,
    },
    gnn: { enabled: config.ruvector.enableGNN },
    sona: { enabled: config.ruvector.enableSONА },
  });

  console.log('[db] RuVector client initialised');
  return _client;
}

/**
 * Upsert a vector record into the given collection.
 * @param {string} collection
 * @param {{ id: string, vector: number[], metadata?: Record<string, unknown> }} record
 */
export async function upsert(collection, record) {
  const client = await getClient();
  return client.upsert(collection, record);
}

/**
 * Search the collection for the nearest neighbours of `queryVector`.
 * @param {string} collection
 * @param {number[]} queryVector
 * @param {{ topK?: number, filter?: Record<string, unknown> }} [opts]
 */
export async function search(collection, queryVector, opts = {}) {
  const client = await getClient();
  return client.search(collection, queryVector, {
    topK: opts.topK ?? 10,
    filter: opts.filter,
  });
}

/**
 * Execute a Cypher-style graph query.
 * @param {string} query
 * @param {Record<string, unknown>} [params]
 */
export async function graphQuery(query, params = {}) {
  const client = await getClient();
  return client.graph.query(query, params);
}

/**
 * Gracefully close the database connection.
 */
export async function closeClient() {
  if (_client) {
    await _client.close();
    _client = null;
    console.log('[db] RuVector client closed');
  }
}
