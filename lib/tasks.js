import { ObjectId } from "mongodb";
import { HttpError } from "./http.js";
import { isValidDue, isValidYMD } from "./dates.js";

export function toObjectId(id) {
  if (!ObjectId.isValid(id)) throw new HttpError(400, "잘못된 과제 ID예요");
  return new ObjectId(id);
}

// DB 문서 → 화면으로 내려줄 모양 (초대 토큰은 방장에게만 보여준다)
export function publicTask(doc, userId) {
  const { _id, memberIds, shareToken, ...rest } = doc;
  const isOwner = doc.ownerId === userId;
  return {
    ...rest,
    _id: String(_id),
    isOwner,
    shareToken: isOwner ? shareToken || null : null,
  };
}

export function cleanText(v, max, fallback) {
  const s = typeof v === "string" ? v.trim() : "";
  return (s || fallback).slice(0, max);
}

export function cleanDue(v) {
  if (!isValidDue(v)) throw new HttpError(400, "마감 일시 형식이 올바르지 않아요");
  return v;
}

export function cleanYMD(v) {
  if (!isValidYMD(v)) throw new HttpError(400, "날짜 형식이 올바르지 않아요");
  return v;
}

export function cleanHours(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 2;
  return Math.min(40, Math.max(1, n));
}
