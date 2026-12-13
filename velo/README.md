# Velo の組み方(Player Lab Community 本番用)

My Drum Lab と同じWixサイトに、Velo のコードを足していきます。
Dev Mode(開発者モード)はすでにオンなので、新しく設定することはありません。

このフォルダのコードは **書き始めのひな形** です。Wixのエディタに貼ってから、
コレクションやページの要素の名前を合わせ、プレビューで動作を確かめてください。

## 大事な前提:Wixの会員登録の設定は変えない

Wixの会員登録は **今のまま(自動承認)** にします。手動承認にすると、体験レッスンや
レッスン購入で会員登録した人まで承認待ちになり、すぐに買えなくなるためです。

コミュニティに入れるかどうかは、Wixの承認とは別に、`MusicProfile` の
`communityStatus` で管理します。

| communityStatus | 意味 | どうなるか |
| --- | --- | --- |
| `none` | Wix会員だが、コミュニティにはまだ申し込んでいない | 「参加を申し込む」を表示 |
| `pending` | 会場QR・申し込みから来て、承認待ち | 「承認待ちです」を表示 |
| `active` | 参加中(Drum Lab.生、招待リンクから来た人、承認された人) | コミュニティを使える |
| `removed` | 退会(荒らし・規約違反) | コミュニティに入れない |

コミュニティの各ページは、開いたときに `getMyCommunityStatus()` を呼び、`active` 以外なら
対応する画面に切り替えます。

## どこに何を置くか

Wixエディタ左の「コード」パネルには、置き場所が3つあります。

| 置き場所 | 何を書くか | このフォルダのファイル |
| --- | --- | --- |
| **ページコード**(各ページの下に出るコード欄) | 画面の動き:ボタンを押したら何をするか、表示の切り替え | `pages/join.js` |
| **バックエンド**(`backend/` フォルダ) | 参加・承認・グループ操作など、ブラウザに任せてはいけない処理 | `backend/*.js` |
| **パブリック**(`public/` フォルダ) | 複数のページで使う画面用の共通部品 | (まだなし) |

ファイル名の決まり:

- `〇〇.web.js` … ページから呼べるバックエンドの関数(`webMethod` で包んだもの)。
- `〇〇.js` … バックエンドの中だけで使う関数(`helpers.js`、`presets.js`)。ページからは呼べません。

## ファイルごとの役割

| ファイル | 役割 | ページから呼ぶ関数 |
| --- | --- | --- |
| `backend/invites.web.js` | 参加状態の確認、招待リンク、申し込み、管理者の承認 | `getMyCommunityStatus` `createInviteLink` `getInvite` `joinWithInvite` `applyToCommunity` `listPending` `approveApplicant` |
| `backend/rooms.web.js` | プリセットからルーム(Wix Groups のグループ)を作る/消す | `createRoomFromPreset` `deleteRoom` |
| `backend/rsvp.web.js` | パート別の出欠と、足りないパートの集計 | `answerRsvp` `getPartCounts` `removeRsvpsForEvent` |
| `backend/moderation.web.js` | 退会処分(全グループから外す+状態を退会に+悪質ならブロック+記録) | `removeMember` |
| `backend/helpers.js` | 管理者かどうかの判定、プロフィールの取得、対応の記録 | (ページからは呼ばない) |
| `backend/presets.js` | 7つのプリセットの中身 | (ページからは呼ばない) |
| `pages/join.js` | 招待リンクの着地ページ `/join?code=...` | — |

## コレクション(CMS)

権限はすべて「管理者のみ」にし、読み書きはバックエンドから行います。

| コレクション | 主な項目 |
| --- | --- |
| `Rooms` | groupId, preset, name, ownerId, memo, visibility |
| `Invites` | code, roomId, groupId, createdBy, expires |
| `SessionRSVP` | eventId, roomId, memberId, answer(数値), part, comment |
| `MusicProfile` | memberId, nickname, role(admin / drumlab / member), communityStatus, profileDone, main, sub, level, genres, invitedBy, approvedBy, applyNote, appliedAt, removedReason |
| `ModLog` | by, action, targetId, detail |

最初の管理者は、`MusicProfile` に自分の行を手で1つ作り、`role` を `admin`、
`communityStatus` を `active` にします。

## 確認・書き換えが必要なところ

- `invites.web.js` の `isDrumLabStudent()`:My Drum Lab のデータ(コレクション名・項目名)に合わせて、Drum Lab.生を見分ける処理を書きます。
- `groups.deleteGroup` の引数は、公式リファレンスで確かめてください。
- `createInviteLink` と `removeRsvpsForEvent` に、権限チェックの TODO が残っています。
- 承認のお知らせメールは、Wixの自動メール(triggeredEmails)で送る想定で TODO にしています。

参考:
[register() と承認の仕組み](https://dev.wix.com/docs/velo/apis/wix-members-backend/authentication/new-members) ・
[createGroup()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/groups/create-group) ・
[addGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/add-group-members) ・
[removeGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/remove-group-members)
