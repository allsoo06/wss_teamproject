import { NextResponse } from "next/server";
import { getUser } from "./session.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function requireUser() {
  const user = await getUser();
  if (!user) throw new HttpError(401, "로그인이 필요해요");
  return user;
}

// 라우트 함수를 감싸서 에러가 나도 항상 { error: "..." } JSON으로 응답하게 한다
export function handle(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (typeof e?.digest === "string") throw e; // Next.js 내부 제어용 에러는 그대로 넘긴다
      const known = e instanceof HttpError;
      if (!known) console.error(e);
      return NextResponse.json(
        { error: String(e?.message || e) },
        { status: known ? e.status : 500 }
      );
    }
  };
}
