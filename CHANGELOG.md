# Changelog

## 0.1.1

- Midgame no longer hangs on "Preparing candidate moves" on browsers where the faster multi-threaded engine fails to start. The engine now switches to its single-threaded version, and if it still stops responding the screen offers "Try again" instead of waiting forever.

## 0.1.0 (first release)

- Onboarding: enter your rating from Lichess, Chess.com, FIDE, USCF or other; it seeds a separate rating for each training area.
- Openings: choose openings from the Lichess openings list, step through each line with a note on every move, drill it from memory, and take a best-reply quiz that moves your Openings rating.
- Midgame: pick the best of three candidate moves; Stockfish (in the browser) explains each one. Missed positions come back in a spaced review queue.
- Checkmate: rated mate puzzles whose length grows with your rating, plus lessons and practice for 19 named mating patterns.
- Works on phones and desktop, installs to the iPhone home screen, and opens offline for screens already loaded.
- Progress is saved in your browser; no account needed.
