import type { IEmbeddingProvider } from "./knowledge-base";

const DEFAULT_MODEL = "openai:text-embedding-3-small";

/**
 * Turns text into vectors with any provider Kernova knows. SYNCAGENT_EMBEDDINGS picks it, as
 * provider:model. Vectors of different models can't be compared, so after a change every document
 * must be added again, and the Atlas index needs the new model's size.
 */
async function embed(texts: string[]): Promise<number[][]> {
  const { createProvider } = await import("@kernova/core");
  const [id, ...model] = (process.env.SYNCAGENT_EMBEDDINGS || DEFAULT_MODEL).split(":");
  const provider = createProvider(id, { options: { embeddingModel: model.join(":") } });
  if (provider.embedMany) return provider.embedMany(texts);
  if (!provider.embed) throw new Error(`SYNCAGENT_EMBEDDINGS: "${id}" can't make embeddings`);
  const vectors: number[][] = [];
  for (const text of texts) vectors.push(await provider.embed(text));
  return vectors;
}

export const kernovaEmbeddings: IEmbeddingProvider = {
  generateEmbeddings: embed,
  generateEmbedding: async (text) => (await embed([text]))[0],
};
