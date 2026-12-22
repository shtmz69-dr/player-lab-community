// backend/rsvp.web.js
// イベントの詳細と、パート別の出欠。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import wixData from 'wix-data';
import { PRESETS, PARTS, CORE_PARTS } from 'backend/presets';
import { SUPPRESS, isAdmin } from 'backend/helpers';

// イベントページ用:イベントの中身・出欠の選択肢・パート別の人数・自分の回答
export const getEventDetail = webMethod(Permissions.SiteMember, async (eventId) => {
  const me = await currentMember.getMember();
  const ev = await wixData.get('RoomEvents', eventId, SUPPRESS);
  if (!ev) return null;
  const room = await wixData.get('Rooms', ev.roomId, SUPPRESS);
  const isMember = room && (room.memberIds || []).indexOf(me._id) >= 0;
  if (!isMember && !(room && room.visibility === 'PUBLIC') && !(await isAdmin(me._id))) return null;

  const preset = PRESETS[room.preset] || PRESETS.free;
  const answers = await wixData.query('SessionRSVP').eq('eventId', eventId).limit(1000).find(SUPPRESS);
  const counts = {};
  PARTS.forEach((p) => { counts[p] = 0; });
  answers.items.forEach((a) => { if (a.answer === 0 && counts[a.part] !== undefined) counts[a.part]++; });
  const mine = answers.items.find((a) => a.memberId === me._id) || null;

  return {
    _id: ev._id, title: ev.title, start: ev.start, place: ev.place, deadline: ev.deadline,
    roomId: room._id, roomName: room.name, slug: room.slug, isMember,
    canDelete: ev.createdBy === me._id || room.ownerId === me._id || (await isAdmin(me._id)),
    options: preset.options, usesParts: preset.parts,
    counts, missing: preset.parts ? CORE_PARTS.filter((p) => counts[p] === 0) : [],
    answeredCount: answers.items.length,
    myAnswer: mine ? mine.answer : null, myPart: mine ? mine.part : null
  };
});

// 出欠に答える(もう一度答えたら上書き)
export const answerRsvp = webMethod(Permissions.SiteMember, async (eventId, answer, part, comment) => {
  const me = await currentMember.getMember();
  const ev = await wixData.get('RoomEvents', eventId, SUPPRESS);
  if (!ev) throw new Error('イベントが見つかりません');
  const room = await wixData.get('Rooms', ev.roomId, SUPPRESS);
  if (!room || (room.memberIds || []).indexOf(me._id) < 0) throw new Error('ルームのメンバーだけが回答できます');

  const found = await wixData.query('SessionRSVP').eq('eventId', eventId).eq('memberId', me._id).find(SUPPRESS);
  const item = Object.assign(found.items[0] || {}, {
    eventId, roomId: room._id, memberId: me._id, answer: Number(answer), part: part || '', comment: comment || ''
  });
  return wixData.save('SessionRSVP', item, SUPPRESS);
});
