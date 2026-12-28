# Stride

Learn to read sheet music at the piano. Prop your phone on the stand (landscape), play what glows, and the music follows you.

## Run locally
    npm install
    npm run dev

## Deploy (same as your other apps)
Push this folder to a new GitHub repo, then import it in Vercel. Vercel detects Vite automatically
(build: `npm run build`, output: `dist`). The mic needs HTTPS, which Vercel gives you.

## Where things live
- `src/music/songs.js`: the song catalog. Add your own songs here in the compact note format described at the top of `src/music/piece.js`.
- `src/music/builders.js`: warm-ups, arpeggios, chord drills, progressions, techniques, flashcard pool.
- `src/music/theory.js`: spelling, keys, chords, roman numerals, circle of fifths.
- `src/audio/engine.js`: Rhodes synth, metronome, mic pitch detection (YIN) and chord detection.
- `src/dev`: dev sign-in and saving. Off for everyone; signing in with the Rel OS login (Dev, top corner of Home) saves each play-through to the `stride_sessions` table in Rel OS. Signing in also adds a Diagnostics page with the fixed test set (`src/dev/tests.js`). On a laptop in Chrome, Diagnostics > Record piano keys logs the real key presses over USB MIDI, to check the mic against. Diagnostics > Results graphs each take, with the FFT of every strike, and exports a picture and spreadsheets. Needs the two keys in `.env.example`, and `supabase/04-stride.sql` from the Rel OS repo.
- `src/audio/ears.js`: learns which keys this room makes weak, on this device only. `striker.js` uses it.
- `src/components/Staff.jsx`: the notation renderer. `Player.jsx`: wait mode and flow mode.
