// backend/people.web.js
// コミュニティのメンバー:一覧、プロフィールを見る、ルームの参加者、ルームに直接誘う。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import wixData from 'wix-data';
import { SUPPRESS, getProfile, isAdmin, isActive, isRoomMember, addActiveMembers } from 'backend/helpers';

async function requireActive() {
  const me = await currentMember.getMember();
  if (!(await isActive(me._id))) throw new Error('コミュニティに参加している人だけが使えます');
  return me;
}

function card(p, withPhoto) {
  return {
    memberId: p.memberId, nickname: p.nickname || '(名前なし)', main: p.main || '', sub: p.sub || '',
    level: p.level || '', role: p.role || 'member', photo: withPhoto ? (p.photo || '') : ''
  };
}

// 誘える人の一覧(参加中で、プロフィールを作った人。自分は除く)
export const listCommunityMembers = webMethod(Permissions.SiteMember, async () => {
  const me = await requireActive();
  const res = await wixData.query('MusicProfile').eq('communityStatus', 'active').ascending('nickname').limit(1000).find(SUPPRESS);
  return res.items.filter((p) => p.memberId !== me._id && p.profileDone === true).map((p) => card(p, false));
});

// 相手のプロフィール(参加中の人だけ見られる)
export const getMemberProfile = webMethod(Permissions.SiteMember, async (memberId) => {
  await requireActive();
  const p = await getProfile(memberId);
  if (!p || p.communityStatus !== 'active') return null;
  return Object.assign(card(p, true), {
    genres: p.genres || [], artists: p.artists || '', wantSongs: p.wantSongs || '', bio: p.bio || ''
  });
});

// ルームの参加者一覧
export const listRoomMembers = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return [];
  if (!isRoomMember(room, me._id) && !(await isAdmin(me._id))) throw new Error('このルームのメンバーだけが見られます');
  const res = await wixData.query('MusicProfile').hasSome('memberId', room.memberIds || []).limit(1000).find(SUPPRESS);
  return res.items
    .filter((p) => p.communityStatus === 'active')
    .map((p) => Object.assign(card(p, true), { owner: p.memberId === room.ownerId }))
    .sort((a, b) => (b.owner ? 1 : 0) - (a.owner ? 1 : 0));
});

// コミュニティのメンバーを、ルームに直接入れる(招待リンクなし)
export const addMembersToRoom = webMethod(Permissions.SiteMember, async (roomId, memberIds) => {
  const me = await requireActive();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!isRoomMember(room, me._id)) throw new Error('このルームのメンバーだけが誘えます');
  const added = await addActiveMembers(room, memberIds);
  return { ok: true, added };
});
