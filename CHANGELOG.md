# Changelog

## 0.3.0

- Openings and Checkmate screens: tabs and clean list rows, an ECO tag on each opening, Practise and Remove in your list, and mating patterns in two columns on desktop with your record per pattern.
- Promotion picker: when a pawn reaches the last rank you choose queen, rook, bishop or knight, so underpromotion works in puzzles, drills and the quiz.

## 0.2.0

- New look: a cool neutral palette with one violet accent, a bundled typeface (works offline), consistent buttons with a visible focus ring, and light and dark modes tuned together.
- Sharper board: a quiet slate board theme with matching move highlights, sized to whole pixels per square so lines and pieces stay crisp.
- Desktop layout: on laptop and desktop screens the board sits on the left and the task, choices and notes on the right, so everything fits without scrolling.
- Clearer feedback: a board-shaped placeholder while positions load, clear best, decent and mistake states, a "Your pick" tag in Midgame, and a rating change that stands out.
- New home screen: each training area with its rating, the last change and what to do next. Onboarding is shorter, with the rating source as buttons and a live preview of your starting rating.

## 0.1.1

- Midgame no longer hangs on "Preparing candidate moves" on browsers where the faster multi-threaded engine fails to start. The engine now switches to its single-threaded version, and if it still stops responding the screen offers "Try again" instead of waiting forever.

## 0.1.0 (first release)

- Onboarding: enter your rating from Lichess, Chess.com, FIDE, USCF or other; it seeds a separate rating for each training area.
- Openings: choose openings from the Lichess openings list, step through each line with a note on every move, drill it from memory, and take a best-reply quiz that moves your Openings rating.
- Midgame: pick the best of three candidate moves; Stockfish (in the browser) explains each one. Missed positions come back in a spaced review queue.
- Checkmate: rated mate puzzles whose length grows with your rating, plus lessons and practice for 19 named mating patterns.
- Works on phones and desktop, installs to the iPhone home screen, and opens offline for screens already loaded.
- Progress is saved in your browser; no account needed.
