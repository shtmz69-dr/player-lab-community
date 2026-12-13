// ページコード:/community-admin(管理者だけ)
import wixLocationFrontend from 'wix-location-frontend';
import { getMyCommunityStatus, listPending, approveApplicant } from 'backend/invites.web';
import { listAllRooms, deleteRoom } from 'backend/rooms.web';
import { listMembers, removeMember, listModLog } from 'backend/moderation.web';

const STATUS = { active: '参加中', pending: '承認待ち', removed: '退会' };
const ACTION = { 'approve-member': '承認', 'remove-member': '退会', 'delete-room': 'ルーム削除', 'delete-event': 'イベント削除' };

$w.onReady(async () => {
  const st = await getMyCommunityStatus();
  if (st.role !== 'admin') { wixLocationFrontend.to('/community'); return; }
  $w('#reasonDropdown').options = ['荒らし・迷惑な投稿', '規約違反', '本人の希望', 'その他'].map((x) => ({ label: x, value: x }));
  $w('#reasonDropdown').value = '荒らし・迷惑な投稿';
  await loadAll();
});

async function loadAll() {
  // 承認待ち
  $w('#pendingRepeater').onItemReady(($item, it) => {
    $item('#pName').text = it.nickname || '(名前未設定)';
    $item('#pMain').text = it.main || '';
    $item('#pNote').text = it.applyNote || '';
    $item('#pApproveButton').onClick(async () => { await approveApplicant(it.memberId); await loadAll(); });
  });
  $w('#pendingRepeater').data = await listPending();

  // メンバー(退会処分は、上の「理由」「メモ」「ブロック」の内容で行う)
  $w('#membersRepeater').onItemReady(($item, it) => {
    $item('#mName').text = it.nickname || '(名前未設定)';
    $item('#mStatus').text = `${STATUS[it.communityStatus] || ''}${it.approvedBy === 'link' ? '(招待リンク)' : ''}`;
    if (it.role === 'admin' || it.communityStatus === 'removed') { $item('#mRemoveButton').hide(); return; }
    let armed = false;
    $item('#mRemoveButton').onClick(async () => {
      if (!armed) { armed = true; $item('#mRemoveButton').label = 'もう一度押すと退会'; return; }
      await removeMember(it.memberId, $w('#reasonDropdown').value, $w('#noteInput').value, $w('#blockCheckbox').checked);
      await loadAll();
    });
  });
  $w('#membersRepeater').data = await listMembers();

  // ルーム
  $w('#roomsRepeater').onItemReady(($item, it) => {
    $item('#rName').text = it.name;
    $item('#rCount').text = `${it.memberCount}人 ・ ${it.visibility === 'PUBLIC' ? '公開' : '招待制'}`;
    let armed = false;
    $item('#rDeleteButton').onClick(async () => {
      if (!armed) { armed = true; $item('#rDeleteButton').label = 'もう一度押すと削除'; return; }
      await deleteRoom(it._id, $w('#noteInput').value);
      await loadAll();
    });
  });
  $w('#roomsRepeater').data = await listAllRooms();

  // 対応の記録
  $w('#logRepeater').onItemReady(($item, it) => {
    const d = new Date(it.date);
    $item('#lText').text = `${d.getMonth() + 1}/${d.getDate()} ${ACTION[it.action] || it.action}:${it.detail || ''}`;
  });
  $w('#logRepeater').data = await listModLog();
}
