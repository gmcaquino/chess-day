// Essential endgames to practise against the engine. Positions and notes were
// written for Chess Day. The side to move is the player.
//   goal 'win'  : checkmate, or (with `convert`) promote and keep a winning eval
//   goal 'draw' : reach a draw, or hold for `hold` of your moves without the engine winning
//   hold        : moves you must survive for a draw goal (default 20)

export const LEVELS = [
  { id: 'basic', label: 'Basic mates' },
  { id: 'pawn', label: 'King and pawn' },
  { id: 'rook', label: 'Rook endgames' },
  { id: 'minor', label: 'Minor pieces and more' },
];

export const ENDGAMES = [
  {
    id: 'kqk', level: 'basic', goal: 'win', name: 'Queen mate',
    fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    text: 'Use the queen a knight\'s move away from the king to shrink its box, then bring your king up. Watch for stalemate: always leave the king a square until the final check.',
  },
  {
    id: 'krk', level: 'basic', goal: 'win', name: 'Rook mate',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    text: 'The rook cuts the king off along a rank or file; your king walks up to face it. When the kings stand in opposition, check along the edge. Use waiting rook moves to get the timing right.',
  },
  {
    id: 'two-rooks', level: 'basic', goal: 'win', name: 'Two rooks (ladder)',
    fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    text: 'The rooks take turns checking and cutting off, rank by rank, pushing the king to the edge. If the king gets close to a rook, swing it to the far side and keep laddering.',
  },
  {
    id: 'kbbk', level: 'basic', goal: 'win', name: 'Two bishops mate',
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
    text: 'Side by side, the bishops build a wall of diagonals. Herd the king to a corner with your king\'s help, then mate. Keep the bishops away from the king\'s reach.',
  },
  {
    id: 'kp-front', level: 'pawn', goal: 'win', name: 'King in front of the pawn',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    text: 'Your king on the sixth rank, in front of its pawn, wins whoever is to move. Step aside with the king to shoulder the defender away, then push. Win by promoting.',
    convert: true,
  },
  {
    id: 'kp-opposition', level: 'pawn', goal: 'draw', name: 'Hold the opposition',
    fen: '8/8/4k3/8/8/4K3/4P3/8 b - - 0 1',
    text: 'Defend with Black. Keep your king directly in front of White\'s king (the opposition) and fall back straight down the file in front of the pawn. Never step aside.',
  },
  {
    id: 'rook-pawn-draw', level: 'pawn', goal: 'draw', name: 'Rook pawn, corner draw',
    fen: '8/7k/8/5K1P/8/8/8/8 b - - 0 1',
    text: 'An edge pawn cannot win if your king reaches the corner in front of it. Head for h8 and shuffle; the worst White can do is stalemate you.',
  },
  {
    id: 'breakthrough', level: 'pawn', goal: 'win', name: 'Pawn breakthrough',
    fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
    text: 'Three pawns against three, kings far away. Sacrifice the middle pawn first; whichever way Black takes, another pawn breaks through and queens.',
    convert: true,
  },
  {
    id: 'outside-passer', level: 'pawn', goal: 'win', name: 'Outside passed pawn',
    fen: '8/5kpp/8/8/P7/8/5KPP/8 w - - 0 1',
    text: 'Push the far pawn: Black\'s king must chase it, and then your king feasts on the kingside pawns. The decoy wins the game.',
    convert: true,
  },
  {
    id: 'lucena', level: 'rook', goal: 'win', name: 'Lucena: build a bridge',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
    text: 'Cut the black king off, bring your rook to the fourth rank, step out with the king, and when the checks come, block with the rook: the bridge. Then the pawn queens.',
    convert: true,
  },
  {
    id: 'philidor', level: 'rook', goal: 'draw', name: 'Philidor: third-rank defence',
    fen: '4k3/R7/1r6/4PK2/8/8/8/8 b - - 0 1',
    text: 'Defend with Black. Keep your rook on the sixth rank so the white king cannot come forward. Once the pawn advances to the sixth, drop the rook to the back and check from behind.',
  },
  {
    id: 'rook-cut-off', level: 'rook', goal: 'win', name: 'Rook and pawn, king cut off',
    fen: '1r6/8/8/8/8/1k6/4P3/2R1K3 w - - 0 1',
    text: 'Your rook holds the black king away from the pawn. Walk your king up with the pawn and shelter it from checks; the defender cannot get back in time.',
    convert: true,
  },
  {
    id: 'rook-vs-pawn', level: 'rook', goal: 'win', name: 'Rook against a pawn',
    fen: '8/8/8/8/8/2k5/1p6/1K4R1 w - - 0 1',
    text: 'The rook stops the pawn from behind or on its queening square while your king closes in. Do not grab too early if it lets Black\'s king guard the pawn.',
  },
  {
    id: 'q-vs-pawn', level: 'minor', goal: 'win', name: 'Queen against a pawn on the seventh',
    fen: '8/8/8/8/8/1Q6/3pk3/7K w - - 0 1',
    text: 'Check until the king has to stand in front of its own pawn, then use that tempo to bring your king one step closer. Repeat until you can take the pawn or mate.',
  },
  {
    id: 'kbnk', level: 'minor', goal: 'win', name: 'Bishop and knight mate',
    fen: '8/8/8/4k3/8/8/8/2B1KN2 w - - 0 1',
    text: 'The hardest basic mate. Drive the king to the edge, then to a corner the colour of your bishop. The knight and king guard the squares the bishop cannot.',
  },
  {
    id: 'wrong-bishop', level: 'minor', goal: 'draw', name: 'Wrong-colour bishop',
    fen: '7k/8/6K1/7P/8/8/4B3/8 b - - 0 1',
    text: 'Defend with Black. The h-pawn queens on a dark square and White\'s bishop is light, so it can never drive you out of the corner. Stay on h8 and g8.',
  },
  {
    id: 'knight-draw', level: 'minor', goal: 'draw', name: 'Knight holds a pawn',
    fen: '8/8/8/3k4/8/8/2KP4/5n2 b - - 0 1',
    text: 'Defend with Black. Bring your king in front of the pawn and use the knight to cover the squares it must cross. Trade the knight for the pawn when you can: two kings draw.',
  },
  {
    id: 'bishop-blockade', level: 'minor', goal: 'draw', name: 'Bishop blockade',
    fen: '8/8/3k4/8/3PK3/8/8/b7 b - - 0 1',
    text: 'Defend with Black. Your king blocks the pawn and the bishop watches the squares in front of it. Without a second pawn, White cannot break through.',
  },
];

export const endgameById = (id) => ENDGAMES.find((e) => e.id === id) ?? null;
