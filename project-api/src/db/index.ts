import { createMongoRepositories } from "./mongo";
import { createMemoryRepositories } from "./memory";
import type { Repositories } from "../types";

export interface RepoHandle {
  repos: Repositories;
  close: () => Promise<void>;
}

export async function initRepositories(): Promise<RepoHandle> {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB;

  if (!uri) {
    console.log("[db] MONGODB_URI not provided, running with in-memory repository");
    return createMemoryRepositories();
  }

  const { repos, close } = await createMongoRepositories(uri, dbName);
  console.log(`[db] connected to MongoDB (${dbName})`);
  return { repos, close };
}
