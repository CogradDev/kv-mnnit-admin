import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI!;
const dbName = process.env.MONGODB_DB!;
const ttmsDbName = process.env.MONGODB_TTMS_DB!;

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  client = new MongoClient(uri);
  clientPromise = client.connect();
}

export async function getDb() {
  const c = await clientPromise;
  return c.db(dbName);
}

export async function getTtmsDb() {
  const c = await clientPromise;
  return c.db(ttmsDbName);
}

export const SOURCE = process.env.NEXT_PUBLIC_SOURCE as "IHFC" | "MNNIT";
export const TTMS_PROJECT_ID = process.env.TTMS_PROJECT_ID!;
