/**
 * Configuration for Braveheartcrypto
 * Reads from environment variables with sensible defaults.
 */
export const config = {
  // RuVector database settings
  ruvector: {
    dataDir: process.env.RUVECTOR_DATA_DIR ?? './data/ruvector',
    dimensions: parseInt(process.env.RUVECTOR_DIMENSIONS ?? '1536', 10),
    hnswM: parseInt(process.env.RUVECTOR_HNSW_M ?? '16', 10),
    hnswEfConstruction: parseInt(process.env.RUVECTOR_HNSW_EF_CONSTRUCTION ?? '200', 10),
    enableGNN: process.env.RUVECTOR_ENABLE_GNN !== 'false',
    enableSONА: process.env.RUVECTOR_ENABLE_SONA !== 'false',
  },

  // AI / embedding provider
  ai: {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
    openaiApiKey: process.env.OPENAI_API_KEY ?? '',
    embeddingModel: process.env.EMBEDDING_MODEL ?? 'text-embedding-3-small',
  },

  // Application
  app: {
    port: parseInt(process.env.PORT ?? '3000', 10),
    logLevel: process.env.LOG_LEVEL ?? 'info',
    environment: process.env.NODE_ENV ?? 'development',
  },
};
