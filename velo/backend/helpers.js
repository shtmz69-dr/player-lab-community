// backend/helpers.js
// 複数のファイルで使う共通の関数(ページからは呼べない)

import wixData from 'wix-data';

export const SUPPRESS = { suppressAuth: true };
export const DAY = 24 * 60 * 60 * 1000;

// 会員のコミュニティ用プロフィール(なければ null)
export async function getProfile(memberId) {
  const res = await wixData.query('MusicProfile').eq('memberId', memberId).find(SUPPRESS);
  return res.items[0] || null;
}

// 管理者かどうか(MusicProfile の role が admin で、参加中)
export async function isAdmin(memberId) {
  const p = await getProfile(memberId);
  return !!(p && p.role === 'admin' && p.communityStatus === 'active');
}

// 参加中かどうか
export async function isActive(memberId) {
  const p = await getProfile(memberId);
  return !!(p && p.communityStatus === 'active');
}

// 管理者の対応を記録する
export async function logAction(by, action, targetId, detail) {
  return wixData.insert('ModLog', { by, action, targetId: targetId || '', detail: detail || '' }, SUPPRESS);
}

// ルームにメンバーを足す(Rooms の memberIds)
export async function addRoomMember(room, memberId) {
  const ids = room.memberIds || [];
  if (ids.indexOf(memberId) < 0) {
    room.memberIds = ids.concat([memberId]);
    await wixData.update('Rooms', room, SUPPRESS);
  }
}

// ルームのメンバーかどうか
export function isRoomMember(room, memberId) {
  return !!room && (room.memberIds || []).indexOf(memberId) >= 0;
}
