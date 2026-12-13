// backend/moderation.web.js
// 管理者の対応:荒らし・規約違反のメンバーを退会させる、対応を記録する。
// 使うコレクション:ModLog(action, targetId, detail, by)、Rooms、MusicProfile

import { Permissions, webMethod } from 'wix-web-module';
import { authentication, currentMember } from 'wix-members-backend';
import { members } from 'wix-groups-backend';
import wixData from 'wix-data';
import { isAdmin, logAction } from 'backend/helpers';

const SUPPRESS = { suppressAuth: true };

// 退会させる:全ルーム(グループ)から外す → コミュニティの状態を「退会」に → 必要ならブロック → 記録
// ブロックするとサイト全体(レッスンの購入なども)に入れなくなるので、荒らしなど悪質な場合だけ blockSite を true にする
export const removeMember = webMethod(Permissions.SiteMember, async (targetId, targetEmail, reason, note, blockSite) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');

  const rooms = await wixData.query('Rooms').limit(1000).find(SUPPRESS);
  for (const room of rooms.items) {
    try {
      await members.removeGroupMembers({ groupId: room.groupId, memberIds: [targetId] }, SUPPRESS);
    } catch (e) {
      // そのグループのメンバーでなければ失敗するので無視する
    }
  }
  // メールアドレスは管理画面で選んだ会員のものを渡す
  if (blockSite && targetEmail) await authentication.blockByEmail(targetEmail);

  await wixData.query('MusicProfile').eq('memberId', targetId).find(SUPPRESS).then((res) => {
    if (res.items[0]) return wixData.update('MusicProfile', Object.assign(res.items[0], { communityStatus: 'removed', removedReason: reason }), SUPPRESS);
  });
  await logAction(me._id, 'remove-member', targetId, reason + (note ? ' / ' + note : ''));
  return { ok: true };
});
