// ページコード:/join ページ(招待リンクの着地点)
// ページに置く要素:#title(テキスト), #nickname, #email, #password(入力), #instrument(ドロップダウン),
//                  #agree(チェックボックス), #submit(ボタン), #message(テキスト)

import wixLocationFrontend from 'wix-location-frontend';
import { authentication } from 'wix-members-frontend';
import { getInvite, registerWithInvite } from 'backend/invites.web';

$w.onReady(async () => {
  const code = wixLocationFrontend.query.code;
  const invite = await getInvite(code);
  if (!invite.valid) {
    $w('#title').text = 'この招待リンクは使えません(期限切れか、まちがったリンクです)';
    $w('#submit').disable();
    return;
  }
  $w('#title').text = `「${invite.roomName}」に誘われています`;

  $w('#submit').onClick(async () => {
    if (!$w('#agree').checked) { $w('#message').text = '利用規約への同意が必要です'; return; }
    $w('#submit').disable();
    const result = await registerWithInvite(code, $w('#email').value, $w('#password').value, $w('#nickname').value, $w('#instrument').value);
    if (!result.ok) { $w('#message').text = result.reason; $w('#submit').enable(); return; }
    await authentication.applySessionToken(result.sessionToken); // そのままログイン
    wixLocationFrontend.to('/welcome-setup'); // 音楽プロフィールの初回設定へ
  });
});
