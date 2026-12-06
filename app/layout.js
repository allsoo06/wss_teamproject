import "./globals.css";

export const metadata = {
  title: "AI 과제 매니저",
  description: "과제 공지를 붙여넣으면 일정이 자동으로 만들어져요",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
