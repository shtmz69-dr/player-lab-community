// ページコード:/join ページ(招待リンクの着地点)
// ページに置く要素:#title(テキスト), #joinButton(ボタン), #message(テキスト)
//
// Wixの会員登録は自動承認のまま。ログインしていない人には、Wixの標準の
// 登録・ログイン画面を出し、終わったらそのまま参加の処理に進む。

import wixLocationFrontend from 'wix-location-frontend';
import { authentication } from 'wix-members-frontend';
import { getInvite, joinWithInvite } from 'backend/invites.web';

$w.onReady(async () => {
  const code = wixLocationFrontend.query.code;
  const invite = await getInvite(code);
  if (!invite.valid) {
    $w('#title').text = 'この招待リンクは使えません(期限切れか、まちがったリンクです)';
    $w('#joinButton').hide();
    return;
  }
  $w('#title').text = `「${invite.roomName}」に誘われています`;

  $w('#joinButton').onClick(async () => {
    $w('#joinButton').disable();
    if (!authentication.loggedIn()) {
      // 会員登録(初めての人)かログイン(Drum Lab.生など)の画面を出す
      await authentication.promptLogin({ mode: 'signup' });
    }
    const result = await joinWithInvite(code);
    if (!result.ok) { $w('#message').text = result.reason; $w('#joinButton').enable(); return; }
    wixLocationFrontend.to('/welcome-setup'); // 音楽プロフィールの初回設定へ
  });
});
