# Dice Randomiser
A browser port of the Pygame dice animation. No dependencies.

## Setup
Copy your existing EFF long word list into this folder as `words.txt` (not included). Source: https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt

Run `python3 -m http.server 8000` in this folder and visit http://localhost:8000. Do not open index.html directly: fetch may be blocked on file URLs.

## GitHub Pages
Upload index.html, style.css, app.js and words.txt to a repository. In Settings > Pages choose Deploy from a branch, main, / (root), and Save. Open the published HTTPS URL on your phone.

The first five dice select an EFF word. The optional sixth die controls capitalisation. Final rolls use Web Crypto with rejection sampling; animation uses ordinary random numbers only for visual effects. No generated words are intentionally transmitted or persisted. This is a single-word demo, not a complete password generator. No service worker/offline installation is included. Hosting trust and browser security still matter; this is not independently security audited.
