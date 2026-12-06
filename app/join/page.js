"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import LoginScreen from "@/components/LoginScreen";

function JoinInner() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [me, setMe] = useState(undefined);
  const [msg, setMsg] = useState("초대 링크를 확인하는 중...");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/api/me")
      .then((d) => {
        if (!cancelled) setMe(d);
      })
      .catch((e) => {
        if (!cancelled) {
          setMe({ user: null });
          setError(String(e.message || e));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const userId = me?.user?.id;

  useEffect(() => {
    if (!userId || !token) return;
    let cancelled = false;
    api("/api/join", { method: "POST", body: { token } })
      .then((d) => {
        if (cancelled) return;
        setMsg(`"${d.title}" 과제에 참여했어요! 잠시 후 이동해요.`);
        setTimeout(() => router.replace("/"), 1200);
      })
      .catch((e) => {
        if (!cancelled) setError(String(e.message || e));
      });
    return () => {
      cancelled = true;
    };
  }, [userId, token, router]);

  if (!token) {
    return (
      <main className="wrap">
        <p className="error">초대 링크가 올바르지 않아요.</p>
      </main>
    );
  }

  return (
    <main className="wrap">
      <h1>팀 과제 초대</h1>
      {me && !me.user && (
        <LoginScreen
          callbackUrl={`/join?token=${token}`}
          note="로그인하면 초대받은 팀 과제에 바로 참여돼요."
        />
      )}
      {error ? <p className="error">{error}</p> : <p className="sub">{msg}</p>}
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <main className="wrap">
          <p className="sub">불러오는 중...</p>
        </main>
      }
    >
      <JoinInner />
    </Suspense>
  );
}
