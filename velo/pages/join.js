// ページコード:/join?code=...(招待リンクの着地点)
// ログインしていない人には、Wix標準の会員登録・ログイン画面を出してから参加させる。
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
      await authentication.promptLogin({ mode: 'signup' }); // はじめての人は会員登録、Drum Lab.生はログイン
    }
    const result = await joinWithInvite(code);
    if (!result.ok) { $w('#message').text = result.reason; $w('#joinButton').enable(); return; }
    wixLocationFrontend.to(result.profileDone ? `/group/${result.slug}` : '/welcome-setup');
  });
});
