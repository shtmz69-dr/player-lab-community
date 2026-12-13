// backend/rsvp.web.js
// パート別の出欠。Wix Events のイベントに対して、回答とパートを SessionRSVP に保存する。
// 使うコレクション:SessionRSVP(eventId, roomId, memberId, answer, part, comment)

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import wixData from 'wix-data';
import { PARTS } from 'backend/presets';

const SUPPRESS = { suppressAuth: true };

// 出欠に答える(同じ人がもう一度答えたら上書き)
export const answerRsvp = webMethod(Permissions.SiteMember, async (eventId, roomId, answer, part, comment) => {
  const me = await currentMember.getMember();
  const found = await wixData.query('SessionRSVP').eq('eventId', eventId).eq('memberId', me._id).find(SUPPRESS);
  const item = Object.assign(found.items[0] || {}, { eventId, roomId, memberId: me._id, answer, part, comment: comment || '' });
  return wixData.save('SessionRSVP', item, SUPPRESS);
});

// パートごとの人数と、足りないパートを返す(カードの「Ba 0 募集中」に使う)
export const getPartCounts = webMethod(Permissions.SiteMember, async (eventId) => {
  const res = await wixData.query('SessionRSVP').eq('eventId', eventId).limit(1000).find(SUPPRESS);
  const counts = {}; PARTS.forEach((p) => { counts[p] = 0; });
  let watching = 0;
  res.items.forEach((r) => {
    if (r.answer === 0) counts[r.part] = (counts[r.part] || 0) + 1;
    if (r.answer === 1) watching++;
  });
  return { counts, watching, missing: PARTS.filter((p) => counts[p] === 0) };
});

// イベントの削除:Wix Events 側の削除に合わせて、出欠も消す
export const removeRsvpsForEvent = webMethod(Permissions.SiteMember, async (eventId) => {
  // TODO: 呼んだ人がイベントの作成者・ルームの作成者・管理者のどれかかを確認する
  const res = await wixData.query('SessionRSVP').eq('eventId', eventId).limit(1000).find(SUPPRESS);
  if (res.items.length) await wixData.bulkRemove('SessionRSVP', res.items.map((i) => i._id), SUPPRESS);
  return { removed: res.items.length };
});
