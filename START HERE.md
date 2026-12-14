# Start here (for you, not for Claude Code)

1. Unzip this folder somewhere on your computer, e.g. `~/Projects/bic`.
2. Open a terminal in that folder and start Claude Code: `claude`
3. Paste this as your first message:

   > Read CLAUDE.md and docs/BRIEF.md completely, open docs/lookbook/lookbook.html, then build the whole project as described. Work through it end to end without stopping, and finish with the acceptance checklist.

4. When it's done, follow the README it writes to set up GitHub, Cloudflare and Google. Do the Google hard quota **before** you create any Google key. The site isn't live until `npm run check-launch` passes.

What's in this folder:
- `CLAUDE.md`: Claude Code reads this automatically in every session, so it never forgets the brief.
- `docs/BRIEF.md`: the full specification.
- `assets/icons/`: the final croissant icons (9 SVG files).
- `docs/lookbook/`: the design reference. Open `lookbook.html` in any browser; it works offline. The PNG files are screenshots of the same screens in English (-en) and German (-de). For the German lookbook, open lookbook.html and click "Deutsch".

You can delete this file once the project is running.
