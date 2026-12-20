// ページ:/community(メニューから開く親ページ)のページコード
// 画面は HTML埋め込み(ID: app)の中。このコードは橋渡しだけをする。
// HTML埋め込みから「○○して」と頼まれたら、バックエンドを呼んで結果を返す。

import wixLocation from 'wix-location-frontend';
import wixWindow from 'wix-window-frontend';
import { authentication } from 'wix-members-frontend';
import {
  getMyCommunityStatus, getMyProfile, saveMyProfile, createInviteLink, getInvite,
  joinWithInvite, applyToCommunity, listPending, approveApplicant
} from 'backend/invites.web';
import {
  listPresets, createRoomFromPreset, listMyRooms, joinPublicRoom, getRoom, respondToInvite, updateRoomMemo, renameRoom,
  addRoomEvent, updateRoomEvent, deleteRoomEvent, deleteRoom, listAllRooms, setMainRoom
} from 'backend/rooms.web';
import { listMessages, sendMessage, uploadChunk, hideMessage, deleteMessage } from 'backend/chat.web';
import { listCommunityMembers, getMemberProfile, listRoomMembers, inviteMembersToRoom } from 'backend/people.web';
import { getEventDetail, answerRsvp } from 'backend/rsvp.web';
import { listMembers, removeMember, listModLog } from 'backend/moderation.web';
import { countRecipients, sendAnnouncement } from 'backend/notify.web';

// HTML埋め込みから呼べるバックエンドの関数(権限のチェックはバックエンド側で行う)
const BACKEND = {
  getMyCommunityStatus, getMyProfile, saveMyProfile, createInviteLink, getInvite,
  joinWithInvite, applyToCommunity, listPending, approveApplicant,
  listPresets, createRoomFromPreset, listMyRooms, joinPublicRoom, getRoom, respondToInvite, updateRoomMemo, renameRoom,
  addRoomEvent, updateRoomEvent, deleteRoomEvent, deleteRoom, listAllRooms, setMainRoom,
  listMessages, sendMessage, uploadChunk, hideMessage, deleteMessage,
  listCommunityMembers, getMemberProfile, listRoomMembers, inviteMembersToRoom,
  getEventDetail, answerRsvp,
  listMembers, removeMember, listModLog,
  countRecipients, sendAnnouncement
};

// ページ側でしかできないこと(ログイン、コピー、スクロール)
const PAGE = {
  init: async () => ({
    loggedIn: authentication.loggedIn(),
    query: wixLocation.query,
    baseUrl: wixLocation.baseUrl
  }),
  login: async (mode) => {
    await authentication.promptLogin({ mode: mode === 'signup' ? 'signup' : 'login' });
    return true;
  },
  // 画面が切り替わったら、埋め込みの上端が見えるところまでページをスクロールする
  scrollToApp: async () => {
    try {
      await $w('#app').scrollTo();
    } catch (e) {
      await wixWindow.scrollTo(0, 0);
    }
    return true;
  },
  copy: async (text) => {
    await wixWindow.copyToClipboard(String(text));
    return true;
  }
};

$w.onReady(() => {
  const app = $w('#app');
  app.onMessage(async (event) => {
    const m = event.data;
    if (!m || m.plc !== 1) return;
    const fn = PAGE[m.fn] || BACKEND[m.fn];
    let reply;
    try {
      if (!fn) throw new Error('使えない操作です: ' + m.fn);
      const data = await fn(...(m.args || []));
      // 日付などをそのまま送れる形にする
      reply = { plc: 1, id: m.id, ok: true, data: data === undefined ? null : JSON.parse(JSON.stringify(data)) };
    } catch (e) {
      reply = { plc: 1, id: m.id, ok: false, error: (e && e.message) || String(e) };
    }
    app.postMessage(reply);
  });
});
