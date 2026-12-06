import { connection } from "next/server";
import { auth } from "./auth.js";

// 로컬 개발 중에 구글 로그인을 아직 설정하지 않았다면 테스트용 사용자로 동작한다.
// (배포 환경 production에서는 절대 켜지지 않는다)
export function isDevMode() {
  return !process.env.AUTH_GOOGLE_ID && process.env.NODE_ENV !== "production";
}

export async function getUser() {
  await connection(); // 요청마다 실행되는 동적 처리로 표시 (빌드 중 미리 렌더링하지 않음)
  if (isDevMode()) {
    return { id: "local-dev", name: "로컬 테스트", image: "" };
  }
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return null;
  return { id: u.id, name: u.name || u.email || "사용자", image: u.image || "" };
}
