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

// ルームにメンバーを足す(Rooms の memberIds)。招待中だった場合は、招待中から外す
export async function addRoomMember(room, memberId) {
  const ids = room.memberIds || [];
  const invited = room.invitedIds || [];
  if (ids.indexOf(memberId) >= 0 && invited.indexOf(memberId) < 0) return;
  if (ids.indexOf(memberId) < 0) room.memberIds = ids.concat([memberId]);
  removeInvite(room, memberId);
  await wixData.update('Rooms', room, SUPPRESS);
}

// 招待中の印を外す(保存はしない)
export function removeInvite(room, memberId) {
  room.invitedIds = (room.invitedIds || []).filter((id) => id !== memberId);
  if (room.invitedBy) delete room.invitedBy[memberId];
}

// ルームのメンバーかどうか
export function isRoomMember(room, memberId) {
  return !!room && (room.memberIds || []).indexOf(memberId) >= 0;
}

// コミュニティの参加中の人を、ルームに招待する(本人が「参加する」を押すと入る)。
// すでにメンバー・招待中の人は除く。招待した人数を返す
export async function inviteActiveMembers(room, memberIds, byId) {
  const ids = (memberIds || []).filter((id) => typeof id === 'string').slice(0, 200);
  if (!ids.length) return 0;
  const res = await wixData.query('MusicProfile').hasSome('memberId', ids).eq('communityStatus', 'active').limit(1000).find(SUPPRESS);
  const members = room.memberIds || [];
  const invited = room.invitedIds || [];
  const add = res.items.map((p) => p.memberId).filter((id) => members.indexOf(id) < 0 && invited.indexOf(id) < 0);
  if (add.length) {
    room.invitedIds = invited.concat(add);
    room.invitedBy = Object.assign({}, room.invitedBy || {});
    add.forEach((id) => { room.invitedBy[id] = byId; });
    await wixData.update('Rooms', room, SUPPRESS);
  }
  return add.length;
}
