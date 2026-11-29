# Kirklees taxi theory

A phone-sized practice site for the Kirklees Council taxi driver theory test.

- **Practise** — 20 questions, one at a time, with the reason and the source
  document after every answer. Questions you get wrong come back first.
- **Mock exam** — 40 questions across all four modules, no answers until the
  end. Each module is marked on its own: it passes at 80% and only if none of
  its own key questions went the wrong way, the way the real test works.
- **Plan** — enter the test date once and the home screen counts down and names
  the module to work on this week.
- **Offline** — a service worker caches everything, so it keeps working on a
  phone with no signal. Add it to the home screen for the full-screen version.

## What it is built from

| Source | Used for |
| --- | --- |
| Kirklees hackney carriage and private hire policy (2022) | local rules, fares, vehicle signage, plying for hire |
| Kirklees driver conditions (Appendix B) | the 21 conditions: badge, notifications, conduct |
| Code of conduct for working with vulnerable people | safeguarding module |
| West Yorkshire and York driver training policy | module list, 80% pass mark, key-question rule |
| Equality Act 2010, Part 12, Chapter 1 | assistance dogs, wheelchair duties, fares |
| The Highway Code and the council's revision guide | driving, stopping distances, road signs |

Every question carries a `source` key that resolves to a real document in
`src/bank/sources.js`, so a claim can always be checked.

**The key questions are inferred.** Kirklees does not publish which questions
are key. The ones marked `key: true` are the absolute rules where a wrong answer
would be indefensible in practice. The site says so on screen, and it should
never claim to be the council's list.

The revision workbook issued at booking is the actual syllabus. If the workbook
and this site disagree, the workbook is right.

## Running it

No build step. It is plain HTML, CSS and ES modules.

```sh
npm test          # node --test, no dependencies
npm run serve     # python3 -m http.server 8080
```

Then open <http://127.0.0.1:8080>.

## Layout

```
index.html            every screen, one <section> each
styles.css            all styling, light and dark from the same tokens
sw.js                 offline cache (bump VERSION when deploying changes)
manifest.webmanifest  installable app metadata
src/
  app.js              screens, state, localStorage, speech
  questions.js        merges the four banks and validates their shape
  quiz.js             pure logic: shuffle, mock picker, scoring, plan, weak queue
  bank/
    sources.js        citation map + module metadata
    regulatory.js     36 questions
    professional.js   40 questions
    safeguarding.js   34 questions
    equalities.js     30 questions
test/
  bank.test.js        every question is well formed and cited
  quiz.test.js        scoring, pass mark, key-question rule, plan, weak queue
```

`src/quiz.js` and the bank are pure ES modules with no DOM, which is why they
can be tested with `node --test` and no tooling.

## Deploying

The site is served from the repository root on `main` by GitHub Pages. Push to
`main` and Pages rebuilds. After changing any cached file, bump `VERSION` in
`sw.js` so phones pick the new copy up.
