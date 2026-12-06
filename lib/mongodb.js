import { MongoClient } from "mongodb";

// 접속은 처음 필요할 때 한 번만 하고 재사용한다 (빌드 단계에서 접속하지 않도록 지연 연결)
function getClient() {
  if (!global._mongoClientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI 환경변수가 없어요");
    global._mongoClientPromise = new MongoClient(uri).connect().catch((e) => {
      global._mongoClientPromise = undefined; // 실패하면 다음 요청에서 다시 시도
      throw e;
    });
  }
  return global._mongoClientPromise;
}

export async function getTasksCollection() {
  const client = await getClient();
  return client.db(process.env.MONGODB_DB || "taskmanager").collection("tasks");
}
