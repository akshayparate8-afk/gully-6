# Gully 6

A 60-second cricket game for the browser. Face six balls, then challenge a friend to beat you on the same six.

- `index.html`: the whole game. Scoring and difficulty are in the `Rules` section.
- `seal.js`: run `node seal.js` after every edit to `index.html`, or browsers will refuse to run it.
- `test.js`: automated checks (needs Playwright). Run all parts at once:

      for t in rules play challenge idle attack; do node test.js $t & done; wait

If scoring or difficulty changes, raise `LINK_VERSION` in `index.html`. Older challenge links then stop working.
