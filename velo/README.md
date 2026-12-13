# Velo の組み方(Player Lab Community 本番用)

My Drum Lab と同じWixサイトに、Velo のコードを足していきます。
Dev Mode(開発者モード)はすでにオンなので、新しく設定することはありません。

このフォルダのコードは **書き始めのひな形** です。Wixのエディタに貼ってから、
コレクションやページの要素の名前を合わせ、プレビューで動作を確かめてください。

## どこに何を置くか

Wixエディタ左の「コード」パネルには、置き場所が3つあります。

| 置き場所 | 何を書くか | このフォルダのファイル |
| --- | --- | --- |
| **ページコード**(各ページの下に出るコード欄) | 画面の動き:ボタンを押したら何をするか、表示の切り替え | `pages/join.js` |
| **バックエンド**(`backend/` フォルダ) | 会員登録・承認・グループ操作など、ブラウザに任せてはいけない処理 | `backend/*.js` |
| **パブリック**(`public/` フォルダ) | 複数のページで使う画面用の共通部品 | (まだなし) |

ファイル名の決まり:

- `〇〇.web.js` … ページから呼べるバックエンドの関数(`webMethod` で包んだもの)。呼べる人を `Permissions.SiteMember`(ログイン中の会員)などで決めます。
- `〇〇.js` … バックエンドの中だけで使う関数(`helpers.js`、`presets.js`)。ページからは呼べません。

## ファイルごとの役割

| ファイル | 役割 | ページから呼ぶ関数 |
| --- | --- | --- |
| `backend/invites.web.js` | 招待リンク、招待リンクからの登録(自動承認)、申し込み(承認待ち) | `createInviteLink` `getInvite` `registerWithInvite` `applyForMembership` |
| `backend/rooms.web.js` | プリセットからルーム(Wix Groups のグループ)を作る/消す | `createRoomFromPreset` `deleteRoom` |
| `backend/rsvp.web.js` | パート別の出欠と、足りないパートの集計 | `answerRsvp` `getPartCounts` `removeRsvpsForEvent` |
| `backend/moderation.web.js` | 荒らし・規約違反への退会処分(全グループから外す+ブロック+記録) | `removeMember` |
| `backend/helpers.js` | 管理者かどうかの判定、対応の記録 | (ページからは呼ばない) |
| `backend/presets.js` | 7つのプリセットの中身 | (ページからは呼ばない) |
| `pages/join.js` | 招待リンクの着地ページ `/join?code=...` | — |

## 先に作っておくもの

1. **アプリを追加**:Wix Groups と Wix Events(すでに入っていれば不要)
2. **ページを追加**:`/join`(招待リンクの着地)、`/apply`(申し込み)、`/welcome-setup`(音楽プロフィールの初回設定)
3. **会員登録の設定**:「手動で承認した人だけ」+「メールの確認を求める」
4. **CMSのコレクション**(権限はすべて「管理者のみ」にし、読み書きはバックエンドから行う)

| コレクション | 主な項目 |
| --- | --- |
| `Rooms` | groupId, preset, name, ownerId, memo, visibility |
| `Invites` | code, roomId, groupId, createdBy, expires |
| `SessionRSVP` | eventId, roomId, memberId, answer(数値), part, comment |
| `MusicProfile` | memberId, nickname, main, sub, level, genres, role(admin / drumlab / member), status, invitedBy, approvedBy |
| `ModLog` | by, action, targetId, detail |

`Invites` には招待コードが入るので、フロントのページから直接読めないようにしてください。

## 作る順番(おすすめ)

1. `presets.js` と `rooms.web.js`:プロジェクトの立ち上げ
2. `invites.web.js` と `pages/join.js`:招待リンク(このツールの肝)
3. `rsvp.web.js`:パート別の出欠
4. `moderation.web.js`:退会処分(それまではWixの会員管理画面で手作業でも回せます)
5. My Drum Lab の練習記録をプロフィールに表示(同じサイトなので、My Drum Lab のコレクションを `memberId` で読むだけ)

## 確認が必要なところ

- `groups.deleteGroup` の引数は、公式リファレンスで確かめてください。
- `rsvp.web.js` の `removeRsvpsForEvent` と、`invites.web.js` の `createInviteLink` には、権限チェックの TODO が残っています。
- Wix Groups の API には新しい版(`wix-groups.v2`)もあります。ここでは公式の例が多い `wix-groups-backend` を使っています。

参考:
[register()](https://dev.wix.com/docs/velo/api-reference/wix-members-backend/authentication/register) ・
[New Members(承認の仕組み)](https://dev.wix.com/docs/velo/apis/wix-members-backend/authentication/new-members) ・
[createGroup()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/groups/create-group) ・
[addGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/add-group-members) ・
[removeGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/remove-group-members)
