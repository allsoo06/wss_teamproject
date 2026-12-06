import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// 구글 로그인 (Auth.js v5). 필요한 환경변수: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET
// 세션은 DB 없이 JWT 쿠키로 관리하고, 구글 계정의 고유 id(token.sub)를 userId로 쓴다.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  trustHost: true,
  callbacks: {
    session({ session, token }) {
      if (session.user) session.user.id = token.sub;
      return session;
    },
  },
});
