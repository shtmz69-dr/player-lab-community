// backend/moderation.web.js
// 管理者の対応:メンバー一覧、退会処分、対応の記録。

import { Permissions, webMethod } from 'wix-web-module';
import { authentication, currentMember, members as siteMembers } from 'wix-members-backend';
import wixData from 'wix-data';
import { SUPPRESS, isAdmin, logAction } from 'backend/helpers';

async function requireAdmin() {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  return me;
}

// 参加中・承認待ち・退会のメンバー一覧
export const listMembers = webMethod(Permissions.SiteMember, async () => {
  await requireAdmin();
  const res = await wixData.query('MusicProfile').ne('communityStatus', 'none').limit(1000).find(SUPPRESS);
  return res.items.map((p) => ({
    _id: p._id, memberId: p.memberId, nickname: p.nickname, role: p.role,
    communityStatus: p.communityStatus, invitedBy: p.invitedBy || '', approvedBy: p.approvedBy || ''
  }));
});

// 退会させる:全ルームから外す → (書き込みを非表示) → 状態を「退会」に → 悪質ならWixでブロック → 記録
// ブロックするとサイト全体(レッスンの購入なども)に入れなくなるので、blockSite は悪質な場合だけ true にする
export const removeMember = webMethod(Permissions.SiteMember, async (targetId, reason, note, blockSite, hidePosts) => {
  const me = await requireAdmin();

  const rooms = await wixData.query('Rooms').hasSome('memberIds', [targetId]).limit(1000).find(SUPPRESS);
  for (const room of rooms.items) {
    room.memberIds = (room.memberIds || []).filter((id) => id !== targetId);
    await wixData.update('Rooms', room, SUPPRESS);
  }

  // 荒らしの書き込みを、まとめて非表示にする(hidePosts が true のとき)
  if (hidePosts) {
    const msgs = await wixData.query('RoomMessages').eq('memberId', targetId).ne('hidden', true).limit(1000).find(SUPPRESS);
    for (const m of msgs.items) {
      m.hidden = true;
      m.hiddenReason = reason;
      await wixData.update('RoomMessages', m, SUPPRESS);
    }
  }

  const prof = await wixData.query('MusicProfile').eq('memberId', targetId).find(SUPPRESS);
  if (prof.items[0]) {
    prof.items[0].communityStatus = 'removed';
    prof.items[0].removedReason = reason;
    await wixData.update('MusicProfile', prof.items[0], SUPPRESS);
  }

  if (blockSite) {
    // TODO: getMember の fieldsets 指定は公式リファレンスで確認する
    const m = await siteMembers.getMember(targetId, { fieldsets: ['FULL'] });
    if (m && m.loginEmail) await authentication.blockByEmail(m.loginEmail);
  }

  await logAction(me._id, 'remove-member', targetId, reason + (note ? ' / ' + note : '') + (blockSite ? '(Wixでブロック)' : ''));
  return { ok: true };
});

// 対応の記録(新しい順)
export const listModLog = webMethod(Permissions.SiteMember, async () => {
  await requireAdmin();
  const res = await wixData.query('ModLog').descending('_createdDate').limit(50).find(SUPPRESS);
  return res.items.map((l) => ({ _id: l._id, action: l.action, targetId: l.targetId, detail: l.detail, date: l._createdDate }));
});
