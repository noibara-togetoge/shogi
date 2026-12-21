import type { HandPieceType, Player, Position } from '../core';

export interface GuideHandPiece {
  owner: Player;
  pieceType: HandPieceType;
}

export interface TutorialFollowUp {
  /** USI move played automatically by opponent after player's move (or 'random' for any legal reply) */
  opponentMove: string | 'random';
  /** Updated instruction text for the follow-up turn */
  nextInstruction: string;
  /** Optional updated hint for the follow-up turn */
  nextHint?: string;
  /** Expected player USI moves on this follow-up turn */
  expectedMoves: string[];
  /** Optional guided squares for the follow-up turn */
  highlightSquares?: Position[];
  /** Optional guided hand pieces for the follow-up turn */
  highlightHandPieces?: GuideHandPiece[];
  /** Optional status assertion after the follow-up move */
  expectStatus?: 'check' | 'checkmate';
}

export interface QuizOption {
  label: string;
  wrongFeedback?: string;
}

export interface BaseTutorialStep {
  id: string;
  unitId: string;
  title: string;
  instruction: string;
  sfen: string;
  highlightSquares?: Position[];
  highlightHandPieces?: GuideHandPiece[];
  hint: string;
  successMessage: string;
}

export interface MoveTutorialStep extends BaseTutorialStep {
  type: 'move';
  /** Accepted legal USI moves (e.g. '7g7f', '2b4b+', 'G*5b') */
  expectedMoves: string[];
  /** Optional multi-move follow-up sequence (opponent reply -> player next move) */
  followUp?: TutorialFollowUp[];
  /** Optional expected board status right after the player's move (used when no followUp) */
  expectStatus?: 'check' | 'checkmate';
  /** Custom gentle feedback when the player makes a different legal move */
  wrongMoveMessage?: string;
}

export interface QuizTutorialStep extends BaseTutorialStep {
  type: 'quiz';
  quizOptions: QuizOption[];
  correctOptionIndex: number;
}

export type TutorialStep = MoveTutorialStep | QuizTutorialStep;

export interface TutorialUnit {
  id: string;
  number: number;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  steps: TutorialStep[];
}

export const TUTORIAL_UNITS: TutorialUnit[] = [
  // =========================================================================
  // Unit 1: 将棋のゴール
  // =========================================================================
  {
    id: 'unit-1',
    number: 1,
    icon: '👑',
    title: '将棋のゴール',
    subtitle: '王手と「詰み」を体験しよう',
    description: '将棋の勝ち方である「王手」と「詰み」を実際に動かして覚えます。',
    steps: [
      {
        id: 'u1-s1',
        unitId: 'unit-1',
        type: 'move',
        title: '王手（おうて）をかけてみよう',
        instruction:
          '将棋は相手の「王」を追い詰めるゲームです。まず飛車（飛）をタップして、相手の王の真正面（光るマス）へ動かして「王手」をかけましょう！',
        sfen: '4k4/9/9/9/6R2/9/9/9/4K4 b - 1',
        expectedMoves: ['3e5e', '3e3a'],
        expectStatus: 'check',
        highlightSquares: [
          { row: 4, col: 6 }, // 3e (Rook)
          { row: 4, col: 4 }, // 5e (Target)
        ],
        hint: '右にある「飛」をタップしてから、中央の青く光るマス（5五）をタップしましょう。',
        wrongMoveMessage: '惜しい！相手の「王」を狙えるマスへ飛車を動かしてみよう。',
        successMessage:
          'ナイス王手！次に相手の王を取れる状態を作ることを「王手（おうて）」と言います。',
      },
      {
        id: 'u1-s2',
        unitId: 'unit-1',
        type: 'move',
        title: '1手詰み「頭金」を決めよう！',
        instruction:
          '下の駒台にある「金」をタップし、相手の王のすぐ目の前（5二）に打ってみましょう！逃げ場がなくなれば勝ちです。',
        sfen: '4k4/9/4P4/9/9/9/9/9/4K4 b G 1',
        expectedMoves: ['G*5b'],
        expectStatus: 'checkmate',
        highlightHandPieces: [{ owner: 'b', pieceType: 'G' }],
        highlightSquares: [{ row: 1, col: 4 }], // 5b
        hint: '手前の駒台にある「金」をタップしてから、相手の王のすぐ下（5二）をタップしましょう。',
        wrongMoveMessage: '惜しい！駒台の「金」を相手の王のすぐ目の前に打ってみよう。',
        successMessage:
          '見事、詰み（つみ）！自分の「歩」が金を守っているため王は金を取れず、逃げ道もありません。これが定番の「頭金（あたまきん）」です！',
      },
      {
        id: 'u1-s3',
        unitId: 'unit-1',
        type: 'quiz',
        title: '将棋の勝ち方クイズ',
        instruction:
          'いま決めたように、相手の王がどこに逃げても取られてしまう「勝ちの状態」を何と言うでしょう？',
        sfen: '4k4/4G4/4P4/9/9/9/9/9/4K4 w - 2',
        highlightSquares: [{ row: 0, col: 4 }],
        hint: '先ほどの1手詰みで出てきた2文字の言葉です！',
        quizOptions: [
          { label: '詰み（つみ）' },
          {
            label: '二歩（にふ）',
            wrongFeedback: '「二歩」は同じ縦の列に歩を2枚置く反則の名前です。もう一度選んでみよう！',
          },
          {
            label: '成り（なり）',
            wrongFeedback: '「成り」は駒がパワーアップするルールの名前です。もう一度選んでみよう！',
          },
        ],
        correctOptionIndex: 0,
        successMessage:
          '大正解！相手の玉を「詰み」にしたら勝ちです。Unit 1クリアおめでとう！',
      },
    ],
  },

  // =========================================================================
  // Unit 2: 駒の動き①（歩・香・桂）
  // =========================================================================
  {
    id: 'unit-2',
    number: 2,
    icon: '🌱',
    title: '駒の動き①',
    subtitle: '歩兵・香車・桂馬',
    description: '前に進む3種類の駒「歩・香・桂」の個性的な動きをマスターします。',
    steps: [
      {
        id: 'u2-s1',
        unitId: 'unit-2',
        type: 'move',
        title: '歩兵（ふひょう）：1マス前へ',
        instruction:
          '「歩」は将棋で一番数が多い基本の駒。まっすぐ前に1マスだけ進めます。歩をタップして1マス進めてみましょう！',
        sfen: '4k4/9/9/9/9/9/4P4/9/4K4 b - 1',
        expectedMoves: ['5g5f'],
        highlightSquares: [
          { row: 6, col: 4 },
          { row: 5, col: 4 },
        ],
        hint: '盤の中央にある「歩」をタップし、1つ前のマスをタップしましょう。',
        wrongMoveMessage: '歩を動かしてみましょう！',
        successMessage:
          'バッチリ！「歩」は1マスずつコツコツ前へ進みます（後ろや横には動けません）。',
      },
      {
        id: 'u2-s2',
        unitId: 'unit-2',
        type: 'move',
        title: '香車（きょうしゃ）：まっすぐ一直線',
        instruction:
          '「香」は前方向なら何マスでも一直線に進めます！前の相手の歩まで一気に進んで取ってみましょう。',
        sfen: '4k4/9/9/4p4/9/9/9/4L4/4K4 b - 1',
        expectedMoves: ['5h5d'],
        highlightSquares: [
          { row: 7, col: 4 },
          { row: 3, col: 4 },
        ],
        hint: '「香」をタップして、ずっと前にいる相手の「歩」（5四）をタップしましょう。',
        wrongMoveMessage: '香車を一番奥の相手の歩まで一気に進めて取ってみよう！',
        successMessage:
          'お見事！香車は「槍（やり）」とも呼ばれ、前へ一気に突き進むのが得意です。',
      },
      {
        id: 'u2-s3',
        unitId: 'unit-2',
        type: 'move',
        title: '桂馬（けいま）：駒を飛び越えろ！',
        instruction:
          '「桂」は2マス前＋1マス左右へジャンプできる唯一の駒！前の味方の歩を飛び越えて、相手の歩を取ってみましょう。',
        sfen: '4k4/9/9/9/3p5/3PPP3/4N4/9/4K4 b - 1',
        expectedMoves: ['5g6e'],
        highlightSquares: [
          { row: 6, col: 4 },
          { row: 4, col: 3 },
        ],
        hint: '歩の後ろにいる「桂」をタップし、左ナナメ前にいる相手の「歩」（6五）をタップしましょう。',
        wrongMoveMessage: '歩の後ろにある「桂」で相手の歩にジャンプしてみよう！',
        successMessage:
          'すごいジャンプ！「桂」だけは他の駒を飛び越えて動くことができます。',
      },
    ],
  },

  // =========================================================================
  // Unit 3: 駒の動き②（銀・金）
  // =========================================================================
  {
    id: 'unit-3',
    number: 3,
    icon: '🛡️',
    title: '駒の動き②',
    subtitle: '銀将・金将',
    description: '攻めと守りの要である「銀」と「金」の動ける方向の違いを体感します。',
    steps: [
      {
        id: 'u3-s1',
        unitId: 'unit-3',
        type: 'move',
        title: '銀将（ぎんしょう）：ナナメ前へ攻める',
        instruction:
          '「銀」は前3方向とナナメ後ろ2方向の計5マスに動けます。左ナナメ前の相手の歩を取ってみましょう！',
        sfen: '4k4/9/9/9/3p5/4S4/9/9/4K4 b - 1',
        expectedMoves: ['5f6e'],
        highlightSquares: [
          { row: 5, col: 4 },
          { row: 4, col: 3 },
        ],
        hint: '「銀」をタップして、左ナナメ前の相手の「歩」（6五）をタップしましょう。',
        wrongMoveMessage: '銀を左ナナメ前に進めて相手の歩を取ってみよう！',
        successMessage:
          'ナイス！銀はナナメに強く、攻め込むときに大活躍します。',
      },
      {
        id: 'u3-s2',
        unitId: 'unit-3',
        type: 'move',
        title: '銀将はナナメ後ろにも下がれる！',
        instruction:
          '銀の大きな特徴は「ナナメ後ろ」に下がれること！後ろに回り込んだ相手の歩を銀で取ってみましょう。',
        sfen: '4k4/9/9/9/4S4/3p5/9/9/4K4 b - 1',
        expectedMoves: ['5e6f'],
        highlightSquares: [
          { row: 4, col: 4 },
          { row: 5, col: 3 },
        ],
        hint: '「銀」をタップし、左ナナメ後ろにいる相手の「歩」（6六）をタップしましょう。',
        wrongMoveMessage: '銀を左ナナメ後ろに下げて相手の歩を取ってみよう！',
        successMessage:
          'バッチリ！「銀は横と真後ろには動けないけれど、ナナメ後ろに下がれる」と覚えましょう。',
      },
      {
        id: 'u3-s3',
        unitId: 'unit-3',
        type: 'move',
        title: '金将（きんしょう）：前・横・真後ろを守る',
        instruction:
          '「金」はナナメ後ろ以外の6方向に動けます。銀では動けない「真横」の相手の歩を金で取ってみましょう！',
        sfen: '4k4/9/9/9/3pG4/9/9/9/4K4 b - 1',
        expectedMoves: ['5e6e'],
        highlightSquares: [
          { row: 4, col: 4 },
          { row: 4, col: 3 },
        ],
        hint: '「金」をタップし、すぐ左横にいる相手の「歩」（6五）をタップしましょう。',
        wrongMoveMessage: '金をすぐ左横の相手の歩へ動かしてみよう！',
        successMessage:
          '完璧！金は横や真後ろにも動けるので、玉を守るのも相手の玉を詰ますのも大得意です。',
      },
    ],
  },

  // =========================================================================
  // Unit 4: 駒の動き③（飛・角・玉）
  // =========================================================================
  {
    id: 'unit-4',
    number: 4,
    icon: '⚔️',
    title: '駒の動き③',
    subtitle: '飛車・角行・玉将',
    description: '盤面を縦横無尽に駆ける大駒「飛・角」と、主役である「玉」を学びます。',
    steps: [
      {
        id: 'u4-s1',
        unitId: 'unit-4',
        type: 'move',
        title: '飛車（ひしゃ）：タテ・ヨコにどこまでも',
        instruction:
          '「飛」はタテとヨコに何マスでも動ける超強力な駒！左端のほうにいる相手の歩を真横移動で取ってみましょう。',
        sfen: '4k4/9/9/9/1p5R1/9/9/9/4K4 b - 1',
        expectedMoves: ['2e8e'],
        highlightSquares: [
          { row: 4, col: 7 },
          { row: 4, col: 1 },
        ],
        hint: '右にある「飛」をタップし、ずっと左の相手の「歩」（8五）をタップしましょう。',
        wrongMoveMessage: '飛車で左にいる相手の歩まで一気に移動してみよう！',
        successMessage:
          '爽快ですね！飛車は将棋で最も攻撃力の高い大駒のひとつです。',
      },
      {
        id: 'u4-s2',
        unitId: 'unit-4',
        type: 'move',
        title: '角行（かくぎょう）：ナナメにどこまでも',
        instruction:
          '「角」はナナメ4方向に何マスでも進めます！遠くのナナメ前にいる相手の歩を一気に取ってみましょう。',
        sfen: '4k4/9/9/2p6/9/9/5B3/9/4K4 b - 1',
        expectedMoves: ['4g7d'],
        highlightSquares: [
          { row: 6, col: 5 },
          { row: 3, col: 2 },
        ],
        hint: '「角」をタップし、左ナナメ奥の相手の「歩」（7四）をタップしましょう。',
        wrongMoveMessage: '角を左ナナメ奥の相手の歩まで動かしてみよう！',
        successMessage:
          'お見事！角のナナメラインは遠くからでも一気に狙える強力な武器です。',
      },
      {
        id: 'u4-s3',
        unitId: 'unit-4',
        type: 'move',
        title: '玉将（ぎょくしょう）：全方向1マス（王手回避）',
        instruction:
          '「玉」は前後左右ナナメの8方向に1マスずつ動けます。相手の飛車に王手されているので、安全なマスへ逃げましょう！',
        sfen: '4k4/9/9/9/4r4/9/9/9/4K4 b - 1',
        expectedMoves: ['5i6i', '5i4i', '5i6h', '5i4h'],
        highlightSquares: [
          { row: 8, col: 4 },
          { row: 7, col: 3 },
          { row: 7, col: 5 },
        ],
        hint: '「玉」をタップして、縦の列（5筋）から外れる安全なマスへ1マス逃げましょう。',
        wrongMoveMessage: '相手の飛車の利きから外れるマスへ逃げよう！',
        successMessage:
          'ナイス回避！玉は相手の駒の利きがあるマスには動けません（自動で安全なマスだけ表示されます）。',
      },
    ],
  },

  // =========================================================================
  // Unit 5: 駒を取る・打つ
  // =========================================================================
  {
    id: 'unit-5',
    number: 5,
    icon: '🤝',
    title: '駒を取る・打つ',
    subtitle: '取った駒を味方にしよう',
    description: '将棋ならではの醍醐味「取った駒を自分の駒として打つ」流れを練習します。',
    steps: [
      {
        id: 'u5-s1',
        unitId: 'unit-5',
        type: 'move',
        title: '相手の駒を取ってみよう',
        instruction:
          '将棋では取った相手の駒が自分の「持ち駒」になります。まずは前の相手の「金」を取ってみましょう！',
        sfen: '4k4/9/9/9/4g4/4G4/9/9/4K4 b - 1',
        expectedMoves: ['5f5e'],
        highlightSquares: [
          { row: 5, col: 4 },
          { row: 4, col: 4 },
        ],
        hint: '自分の「金」をタップし、すぐ前の相手の「金」（5五）をタップして取りましょう。',
        wrongMoveMessage: 'すぐ前にいる相手の「金」を取ってみよう！',
        successMessage:
          'ゲット！取った相手の金が、手前の駒台に自分の持ち駒として並びましたね！',
      },
      {
        id: 'u5-s2',
        unitId: 'unit-5',
        type: 'move',
        title: '駒台の駒を盤上に打ってみよう',
        instruction:
          '手前の駒台にある「飛」をタップし、盤の空きマス（5五など）に打って相手の王に王手をかけてみましょう！',
        sfen: '4k4/9/9/9/9/9/9/9/4K4 b R 1',
        expectedMoves: [
          'R*5c',
          'R*5d',
          'R*5e',
          'R*5f',
          'R*5g',
          'R*5h',
          'R*1a',
          'R*2a',
          'R*3a',
          'R*7a',
          'R*8a',
          'R*9a',
        ],
        expectStatus: 'check',
        highlightHandPieces: [{ owner: 'b', pieceType: 'R' }],
        highlightSquares: [{ row: 4, col: 4 }],
        hint: '手前の駒台の「飛」をタップしてから、中央の5五マスをタップして打ちましょう。',
        wrongMoveMessage: '駒台の「飛」を相手の王に王手がかかるマス（例：5五）に打ってみよう！',
        successMessage:
          'ナイス打ち込み！持ち駒は基本的に盤上の好きな空きマスへいつでも打つことができます。',
      },
      {
        id: 'u5-s3',
        unitId: 'unit-5',
        type: 'move',
        title: '取って、打って、王手しよう！',
        instruction:
          '実践コンボ！まず左横にいる相手の「金」を自分の金で取ってみましょう（相手が1手逃げます）。',
        sfen: '4k4/9/9/9/2gG5/9/9/9/4K4 b - 1',
        expectedMoves: ['6e7e'],
        highlightSquares: [
          { row: 4, col: 3 },
          { row: 4, col: 2 },
        ],
        hint: '自分の「金」（6五）をタップして、左隣の相手の「金」（7五）を取りましょう。',
        wrongMoveMessage: 'まず左隣の相手の「金」を取ってみよう！',
        followUp: [
          {
            opponentMove: '5a4a',
            nextInstruction:
              '相手の王が4一に逃げました！さっき取って駒台に乗った「金」を、王の目の前（4二）に打って王手しましょう！',
            nextHint: '手前の駒台にある「金」をタップし、相手の王のすぐ下（4二）に打ちましょう。',
            expectedMoves: ['G*4b'],
            highlightHandPieces: [{ owner: 'b', pieceType: 'G' }],
            highlightSquares: [{ row: 1, col: 5 }],
            expectStatus: 'check',
          },
        ],
        successMessage:
          '完璧な連係プレー！「取って→持ち駒として打つ」のが将棋の最大の魅力です。',
      },
    ],
  },

  // =========================================================================
  // Unit 6: 成り（パワーアップ）
  // =========================================================================
  {
    id: 'unit-6',
    number: 6,
    icon: '🔥',
    title: '成り（パワーアップ）',
    subtitle: '敵陣で駒を裏返して強化しよう',
    description: '敵陣（奥から3段目以内）で駒が赤字の強力駒に進化する「成り」を学びます。',
    steps: [
      {
        id: 'u6-s1',
        unitId: 'unit-6',
        type: 'move',
        title: '敵陣に入って「と金」に成ろう',
        instruction:
          '奥から3段目以内は「敵陣」です。歩を1マス進めて敵陣に入り、モーダルで「成る」を選んでみましょう！',
        sfen: '4k4/9/9/4P4/9/9/9/9/4K4 b - 1',
        expectedMoves: ['5d5c+'],
        highlightSquares: [
          { row: 3, col: 4 },
          { row: 2, col: 4 },
        ],
        hint: '「歩」を1マス前（5三）に進め、出てきた選択肢で赤い「成る」を選びましょう。',
        wrongMoveMessage: '敵陣（5三）に入って「成る」を選んでみよう！',
        successMessage:
          'パワーアップ成功！歩が成ると赤字の「と（と金）」に進化します。',
      },
      {
        id: 'u6-s2',
        unitId: 'unit-6',
        type: 'move',
        title: '「と金」は金と同じ最強クラス！',
        instruction:
          '成った「と」は金将とまったく同じ動きができます！元は歩だったのに横にも動けるので、左の相手の歩を取ってみましょう。',
        sfen: '4k4/9/3p+P4/9/9/9/9/9/4K4 b - 1',
        expectedMoves: ['5c6c'],
        highlightSquares: [
          { row: 2, col: 4 },
          { row: 2, col: 3 },
        ],
        hint: '赤字の「と」をタップして、左横にいる相手の「歩」（6三）を取りましょう。',
        wrongMoveMessage: '赤字の「と」を左横へ動かして相手の歩を取ってみよう！',
        successMessage:
          'ナイス！歩・香・桂・銀はすべて成ると「金将」と同じ動きにパワーアップします。',
      },
      {
        id: 'u6-s3',
        unitId: 'unit-6',
        type: 'move',
        title: '飛車が成ると最強の「龍（龍王）」！',
        instruction:
          '飛車（飛）を敵陣（奥から3段目以内）に進めて「成る」を選び、最強駒の「龍」にしてみましょう！',
        sfen: '4k4/9/9/2R6/9/9/9/9/4K4 b - 1',
        expectedMoves: ['7d7c+', '7d7b+', '7d7a+'],
        highlightSquares: [
          { row: 3, col: 2 },
          { row: 2, col: 2 },
        ],
        hint: '「飛」を奥から3段目以内（例：7三）へ動かし、「成る」を選びましょう。',
        wrongMoveMessage: '飛車を敵陣（奥3段目以内）へ進めて「成る」を選んでみよう！',
        successMessage:
          '「龍」誕生！龍は元の飛車の動きに加えて、ナナメ4方向にも1マス動ける最強の駒です。',
      },
      {
        id: 'u6-s4',
        unitId: 'unit-6',
        type: 'move',
        title: '龍のナナメ移動で1手詰み！',
        instruction:
          '飛車にはできなかった「ナナメ1マス移動」を使いましょう！赤字の「龍」を相手の王の目の前（5二）へ動かして詰ませてください。',
        sfen: '3lkl3/9/3+R5/9/4L4/9/9/9/4K4 b - 1',
        expectedMoves: ['6c5b'],
        expectStatus: 'checkmate',
        highlightSquares: [
          { row: 2, col: 3 },
          { row: 1, col: 4 },
        ],
        hint: '「龍」（6三）を右ナナメ前の5二へ動かすと、後ろの香車が守って詰みになります！',
        wrongMoveMessage: '「龍」をナナメ前の5二へ動かして一気に詰ませてみよう！',
        successMessage:
          '見事な1手詰み！角が成る「馬（龍馬）」も同様に、元の角の動き＋タテヨコ1マスが追加されます。',
      },
    ],
  },

  // =========================================================================
  // Unit 7: 覚えておきたい反則ルール
  // =========================================================================
  {
    id: 'unit-7',
    number: 7,
    icon: '⚠️',
    title: '覚えておきたい反則ルール',
    subtitle: '二歩・打ち歩詰め・行き所のない駒・王手放置',
    description: '将棋でうっかりやりがちな4つの反則ルールを、体験＆クイズでスッキリ理解します。',
    steps: [
      {
        id: 'u7-s1',
        unitId: 'unit-7',
        type: 'move',
        title: '二歩（にふ）の禁止',
        instruction:
          '同じ縦の列に自分の「歩」を2枚並べるのは反則（二歩）です。駒台の「歩」をタップして、すでに歩がある5筋には打てないことを確認し、別の列に打ってみましょう！',
        sfen: '4k4/9/9/9/9/9/4P4/9/4K4 b P 1',
        expectedMoves: ['P*4e', 'P*6e', 'P*4d', 'P*6d', 'P*4f', 'P*6f', 'P*3e', 'P*7e'],
        highlightHandPieces: [{ owner: 'b', pieceType: 'P' }],
        highlightSquares: [
          { row: 4, col: 5 }, // 4e
          { row: 4, col: 3 }, // 6e
        ],
        hint: '手前の駒台の「歩」をタップすると、5筋以外が緑に光ります。光る4五や6五に打ってみましょう！',
        wrongMoveMessage: '駒台の「歩」を選んで、光っている隣の列（4五や6五など）に打ってみよう！',
        successMessage:
          '確認バッチリ！5筋にはすでに「歩」があるため打てません（※「と金」に成っていれば同じ列でも歩を打てます）。',
      },
      {
        id: 'u7-s2',
        unitId: 'unit-7',
        type: 'quiz',
        title: '打ち歩詰め（うちふづめ）の禁止',
        instruction:
          '持ち駒の「歩」を5二（青いマス）に打つと、相手の王は逃げ場がなくなり詰みになります。この手はルール上どうなるでしょう？',
        sfen: '3lkl3/9/4G4/9/9/9/9/9/4K4 b P 1',
        highlightHandPieces: [{ owner: 'b', pieceType: 'P' }],
        highlightSquares: [{ row: 1, col: 4 }],
        hint: '持ち駒の「歩」を打っていきなり詰ませる手だけは、特別な反則になっています。',
        quizOptions: [
          { label: '反則（打ち歩詰め）なので打てない' },
          {
            label: 'そのまま勝ちになる',
            wrongFeedback: '他の駒なら勝ちですが、持ち駒の「歩」を打って詰ますのは反則なんです！',
          },
          {
            label: '「と金」に成って打てる',
            wrongFeedback: '持ち駒は成った状態で打つことはできません。もう一度選んでみよう！',
          },
        ],
        correctOptionIndex: 0,
        successMessage:
          '正解！持ち駒の歩を打って詰ます「打ち歩詰め」は反則です（※盤上にある歩を進めて詰ます「突き歩詰め」はOK！）。',
      },
      {
        id: 'u7-s3',
        unitId: 'unit-7',
        type: 'move',
        title: '行き所のない駒（強制成り）',
        instruction:
          '桂馬が一番奥（1〜2段目）へ進むと、次から動ける場所がなくなります。桂馬を一番奥へジャンプさせて何が起きるか見てみましょう！',
        sfen: '4k4/9/4N4/9/9/9/9/9/4K4 b - 1',
        expectedMoves: ['5c6a+', '5c4a+'],
        highlightSquares: [
          { row: 2, col: 4 },
          { row: 0, col: 3 },
          { row: 0, col: 5 },
        ],
        hint: '「桂」（5三）をタップして、一番奥の6一または4一へジャンプしてみましょう。',
        wrongMoveMessage: '中央の「桂」を一番奥の段へジャンプさせてみよう！',
        successMessage:
          '自動で「圭（成桂）」になりましたね！動けなくなるマスにはそのまま進めず、必ず「強制成り」になります（打つこともできません）。',
      },
      {
        id: 'u7-s4',
        unitId: 'unit-7',
        type: 'quiz',
        title: '王手放置（おうてほうち）の禁止',
        instruction:
          '相手の飛車（5五）から自分の玉（5九）に王手がかかっています。このとき7七の歩を進めることはできるでしょうか？',
        sfen: '4k4/9/9/9/4r4/9/2P6/9/4K4 b - 1',
        highlightSquares: [
          { row: 4, col: 4 },
          { row: 8, col: 4 },
        ],
        hint: '王手を無視すると次の手で自分の玉を取られてしまいますよね。',
        quizOptions: [
          { label: 'できない（王手を防ぐ手しか指せない）' },
          {
            label: 'できる（好きな駒を動かせる）',
            wrongFeedback: '王手を無視するのは「王手放置」という反則になります。もう一度選んでみよう！',
          },
          {
            label: '歩だけは動かしてよい',
            wrongFeedback: 'どの駒であっても、王手を解決しない手は指せません。もう一度選んでみよう！',
          },
        ],
        correctOptionIndex: 0,
        successMessage:
          '大正解！王手されたら必ず「玉が逃げる・王手している駒を取る・間に駒を挟む」のいずれかで防ぎます。',
      },
    ],
  },

  // =========================================================================
  // Unit 8: 実戦ミニチャレンジ
  // =========================================================================
  {
    id: 'unit-8',
    number: 8,
    icon: '🏆',
    title: '実戦ミニチャレンジ',
    subtitle: '相手が応手する3手詰みに挑戦！',
    description: 'これまで学んだ「成り・駒取り・打ち駒・詰み」を総動員して、3手詰みの実戦問題に挑戦します。',
    steps: [
      {
        id: 'u8-s1',
        unitId: 'unit-8',
        type: 'move',
        title: 'チャレンジ①：龍で追って頭金！',
        instruction:
          '実戦3手詰み！まず飛車（2二）を4二へ進めて「龍」に成り、王手をかけましょう！（相手の王が逃げます）',
        sfen: '2l1k1l2/7R1/4G4/9/9/9/9/9/4K4 b - 1',
        expectedMoves: ['2b4b+'],
        highlightSquares: [
          { row: 1, col: 7 },
          { row: 1, col: 5 },
        ],
        hint: '「飛」（2二）を4二へ動かし、「成る」を選んで龍で王手をかけましょう。',
        wrongMoveMessage: 'まず飛車を4二へ動かして「成る」で王手をかけてみよう！',
        followUp: [
          {
            opponentMove: '5a6a',
            nextInstruction:
              '相手の王が6一へ逃げました！次は「金」（5三）を王の目の前（6二）へ進めてトドメの詰みを決めましょう！',
            nextHint: '「金」（5三）を6二へ動かすと、右の龍が金を守って詰みになります！',
            expectedMoves: ['5c6b'],
            highlightSquares: [
              { row: 2, col: 4 },
              { row: 1, col: 3 },
            ],
            expectStatus: 'checkmate',
          },
        ],
        successMessage:
          'お見事！龍の横の効きで金を守る、実戦でもよく出るカッコいい3手詰みです！',
      },
      {
        id: 'u8-s2',
        unitId: 'unit-8',
        type: 'move',
        title: 'チャレンジ②：守りの金を取って打ち込め！',
        instruction:
          '相手の守りの金を奪って勝ちましょう！まず自分の「金」（6三）で相手の「金」（6二）を取って王手をかけてください。',
        sfen: '4k4/3g5/3G1P3/9/3L5/9/9/9/4K4 b - 1',
        expectedMoves: ['6c6b'],
        highlightSquares: [
          { row: 2, col: 3 },
          { row: 1, col: 3 },
        ],
        hint: '自分の「金」（6三）をまっすぐ前へ進めて、相手の「金」（6二）を取りましょう。',
        wrongMoveMessage: 'まず自分の「金」で前の相手の「金」（6二）を取ってみよう！',
        followUp: [
          {
            opponentMove: '5a4a',
            nextInstruction:
              '相手の王が4一に逃げました！さっき奪った駒台の「金」を、王の目の前（4二）に打って詰ませましょう！',
            nextHint: '駒台の「金」をタップし、4二に打つと歩が金を守って詰みです！',
            expectedMoves: ['G*4b'],
            highlightHandPieces: [{ owner: 'b', pieceType: 'G' }],
            highlightSquares: [{ row: 1, col: 5 }],
            expectStatus: 'checkmate',
          },
        ],
        successMessage:
          '素晴らしい！「相手の守り駒を取る → 持ち駒として打って詰ます」という将棋の王道パターンです！',
      },
      {
        id: 'u8-s3',
        unitId: 'unit-8',
        type: 'move',
        title: 'チャレンジ③：銀成り＋飛車打ちのフィニッシュ',
        instruction:
          '最終チャレンジ！まず「銀」（5三）を6二へ動かして「成る」を選び、王手をかけましょう！',
        sfen: '3lk4/9/3PSG3/9/9/9/9/9/4K4 b R 1',
        expectedMoves: ['5c6b+'],
        highlightSquares: [
          { row: 2, col: 4 },
          { row: 1, col: 3 },
        ],
        hint: '「銀」（5三）を左ナナメ前の6二へ進め、「成る」を選びましょう。',
        wrongMoveMessage: '「銀」（5三）を6二へ動かして「成る」を選んでみよう！',
        followUp: [
          {
            opponentMove: '5a4a',
            nextInstruction:
              '王が4一に逃げました！仕上げに駒台の「飛」を1段目（2一または1一）に打って一気に詰ませましょう！',
            nextHint: '手前の駒台にある「飛」をタップし、2一（または1一）に打つと横からの王手で詰みです！',
            expectedMoves: ['R*2a', 'R*1a'],
            highlightHandPieces: [{ owner: 'b', pieceType: 'R' }],
            highlightSquares: [{ row: 0, col: 7 }],
            expectStatus: 'checkmate',
          },
        ],
        successMessage:
          '全チュートリアル制覇レベルの実力です！もうフリー対局で自由に将棋を指せますよ！',
      },
    ],
  },
];

export const ALL_TUTORIAL_STEPS: TutorialStep[] = TUTORIAL_UNITS.flatMap(
  (unit) => unit.steps,
);
