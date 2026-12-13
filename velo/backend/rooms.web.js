// backend/rooms.web.js
// プリセットからルーム(= Wix Groups のグループ)を作る/消す。
// 使うコレクション:Rooms(groupId, preset, name, ownerId, memo, visibility)

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import { groups } from 'wix-groups-backend';
import wixData from 'wix-data';
import { PRESETS } from 'backend/presets';
import { isAdmin, logAction } from 'backend/helpers';

const SUPPRESS = { suppressAuth: true };

// 「プロジェクトを始める」:プリセットを選んで、名前と公開範囲を決めるだけ
export const createRoomFromPreset = webMethod(Permissions.SiteMember, async (presetId, name, visibility, description) => {
  const preset = PRESETS[presetId] || PRESETS.free;
  const me = await currentMember.getMember();

  // privacyStatus の値は公式の例にある 'PUBLIC' / 'PRIVATE' を使う
  const group = await groups.createGroup({
    name: name || preset.name,
    description: description || '',
    privacyStatus: visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE'
  });
  // 作った人はグループの管理者になる

  const room = await wixData.insert('Rooms', {
    groupId: group._id,
    preset: presetId,
    name: group.name,
    ownerId: me._id,
    memo: preset.memo,
    visibility: visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE'
  }, SUPPRESS);

  return { roomId: room._id, groupId: group._id, options: preset.options, parts: preset.parts };
});

// ルームの削除:作った人か管理者だけ
export const deleteRoom = webMethod(Permissions.SiteMember, async (roomId, reason) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return { ok: false };
  const admin = await isAdmin(me._id);
  if (room.ownerId !== me._id && !admin) throw new Error('削除できるのは作った人か管理者だけです');

  // deleteGroup の引数は公式リファレンスで要確認
  await groups.deleteGroup(room.groupId, SUPPRESS);
  // 出欠や招待リンクも消す
  await removeAll('SessionRSVP', 'roomId', roomId);
  await removeAll('Invites', 'roomId', roomId);
  await wixData.remove('Rooms', roomId, SUPPRESS);

  if (room.ownerId !== me._id) await logAction(me._id, 'delete-room', room.ownerId, room.name + (reason ? ' 理由: ' + reason : ''));
  return { ok: true };
});

async function removeAll(collection, field, value) {
  const res = await wixData.query(collection).eq(field, value).limit(1000).find(SUPPRESS);
  if (res.items.length) await wixData.bulkRemove(collection, res.items.map((i) => i._id), SUPPRESS);
}
