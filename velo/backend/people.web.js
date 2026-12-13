// backend/people.web.js
// コミュニティのメンバー:一覧、プロフィールを見る、ルームの参加者、ルームに直接誘う。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import wixData from 'wix-data';
import { SUPPRESS, getProfile, isAdmin, isActive, isRoomMember, inviteActiveMembers } from 'backend/helpers';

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

// ルームの参加者一覧(招待中で、まだ答えていない人も invited: true で入る)
export const listRoomMembers = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return [];
  if (!isRoomMember(room, me._id) && !(await isAdmin(me._id))) throw new Error('このルームのメンバーだけが見られます');
  const members = room.memberIds || [];
  const invited = room.invitedIds || [];
  const res = await wixData.query('MusicProfile').hasSome('memberId', members.concat(invited)).limit(1000).find(SUPPRESS);
  const rank = (x) => (x.owner ? 0 : x.invited ? 2 : 1);
  return res.items
    .filter((p) => p.communityStatus === 'active')
    .map((p) => Object.assign(card(p, true), {
      owner: p.memberId === room.ownerId,
      invited: members.indexOf(p.memberId) < 0 && invited.indexOf(p.memberId) >= 0
    }))
    .sort((a, b) => rank(a) - rank(b));
});

// コミュニティのメンバーをルームに招待する(本人が「参加する」を押すと入る)
export const inviteMembersToRoom = webMethod(Permissions.SiteMember, async (roomId, memberIds) => {
  const me = await requireActive();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!isRoomMember(room, me._id)) throw new Error('このルームのメンバーだけが誘えます');
  const invited = await inviteActiveMembers(room, memberIds, me._id);
  return { ok: true, invited };
});
