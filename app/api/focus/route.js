import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    success: true,
    message: "Focus API 연결 성공",
    sessions: [],
  });
}

export async function POST(request) {
  try {
    const data = await request.json();

    return NextResponse.json({
      success: true,
      message: "집중 기록 수신 성공",
      data: data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "집중 기록 처리 실패",
      },
      { status: 500 },
    );
  }
}
