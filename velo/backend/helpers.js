// backend/helpers.js
// 複数のファイルで使う共通の関数(.web.js ではないので、フロントからは呼べない)

import wixData from 'wix-data';

const SUPPRESS = { suppressAuth: true };

// 管理者かどうか。MusicProfile の role で判定する(Wixのサイト管理者とは別に管理できる)
export async function isAdmin(memberId) {
  const res = await wixData.query('MusicProfile').eq('memberId', memberId).find(SUPPRESS);
  return !!(res.items[0] && res.items[0].role === 'admin' && res.items[0].communityStatus === 'active');
}

export async function logAction(by, action, targetId, detail) {
  return wixData.insert('ModLog', { by, action, targetId: targetId || '', detail: detail || '' }, SUPPRESS);
}

// 会員のコミュニティ用プロフィール(なければ null)
export async function getProfile(memberId) {
  const res = await wixData.query('MusicProfile').eq('memberId', memberId).find(SUPPRESS);
  return res.items[0] || null;
}
