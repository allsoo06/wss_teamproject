"use client";

import { signIn } from "next-auth/react";

export default function LoginScreen({ callbackUrl = "/", note }) {
  return (
    <section className="card login">
      <h2>로그인하고 시작하세요</h2>
      <p className="sub">{note || "내 과제는 내 계정에만 저장돼요. 팀 과제는 초대 링크로 같이 볼 수 있어요."}</p>
      <button type="button" className="btn" onClick={() => signIn("google", { callbackUrl })}>
        구글 계정으로 로그인
      </button>
    </section>
  );
}
