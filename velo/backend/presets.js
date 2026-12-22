// backend/presets.js
// プロジェクトのプリセット(試作版 app.js の PRESETS と同じ内容)。
// フロントからは直接読まず、rooms.web.js 経由で使います。

export const PRESETS = {
  session:  { name: 'セッション会',       visibility: 'PUBLIC',  options: ['参加', '見学', '今回パス'],       parts: true,
              memo: '曲リスト:\n- \n- \n\n持ち物:' },
  band:     { name: 'バンド結成',         visibility: 'PRIVATE', options: ['入りたい', '興味あり', '今回パス'], parts: true,
              memo: '募集パート: Dr / Ba / Gt / Key / Vo\n目標の本番日:\nやりたい曲:' },
  live:     { name: '発表会・ライブ出演', visibility: 'PRIVATE', options: ['出演', '未定', '不参加'],           parts: true,
              memo: 'リハ日:\n集合時間:\n持ち物:\nセットリスト:\n出演順:' },
  studio:   { name: 'スタジオ練習',       visibility: 'PRIVATE', options: ['行ける', '遅れる', '行けない'],     parts: false,
              memo: 'スタジオ:\n費用の割り勘:\n次回までの課題:' },
  workshop: { name: 'ワークショップ・講座', visibility: 'PUBLIC', options: ['申込', 'キャンセル待ち', '不参加'], parts: false,
              memo: '定員:\n講師:\n事前課題:' },
  party:    { name: '打ち上げ・交流会',   visibility: 'PRIVATE', options: ['参加', '不参加'],                   parts: false,
              memo: 'お店:\n会費:' },
  free:     { name: 'フリー',             visibility: 'PRIVATE', options: ['参加', '不参加'],                   parts: false,
              memo: '' }
};

// 出欠で選べるパート
export const PARTS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo', 'Sax'];
// 「〇〇 募集中」と出すパート(いないと困る基本のパート。サックスなどは入れない)
export const CORE_PARTS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo'];
