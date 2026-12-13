# The Lunch Vote

A five-person, four-meal group recommender by MP Aghababa. Change a vote, compare three objectives, and inspect the score for every person on every day. The model uses explicit preferences. It runs entirely in the browser.

**[Try the interactive demo](https://mpaghababa.github.io/lunch-vote/)** · Select **Fair week**. Check Sam’s daily scores. Now turn on **Treat a 1 as a veto**. What changed even though the lowest weekly total stayed the same?

![With the same votes, Sam scores 5 out of 25 if pizza wins every day and 20 out of 25 under weekly planning. Group points fall from 105 to 101.](docs/comparison.png)

## Run locally

From this directory, use Python 3 to serve the static files.

```sh
python3 -m http.server 8000 --directory docs --bind 127.0.0.1
```

Open http://127.0.0.1:8000. There is no build or package installation step. GitHub Pages can serve the main branch’s /docs folder directly. Run the tests with Node.js 20 or later.

```sh
node --test
```

## A reproducible example

With the default scores, pizza gets 5, 5, 5, 5, 1 and tacos get five 4s. Change the rule with the votes held fixed.

| Decision | Weekly sum | Lowest total | Votes of 1 served |
| --- | ---: | ---: | ---: |
| Repeat highest mean | 105 | 5 | 5 |
| Repeat highest minimum | 100 | 20 | 0 |
| Plan the week | 101 | 20 | 2 |
| Plan the week with vetoes | 100 | 20 | 0 |

Sam gains 15 points. The other four people give up 19 points between them. A group total alone hides both sides of that exchange. Removing the two remaining 1-rated servings costs one more point. The example uses fictional ratings. A fourfold increase in points need not mean the person is four times as happy.

## Model

Each person i supplies a score r(i,j) from 1 to 5 for meal j. With five lunches, choose four nonnegative integer counts n(j) summing to 5. Person i receives the sum of n(j) times r(i,j). Vetoes remove columns containing any 1 before scoring. If every meal is vetoed, the result is infeasible.

The average baseline repeats the meal with the highest sum, breaking ties by minimum. The daily maximin rule reverses these priorities. Both use menu order for remaining ties. The weekly solver visits 56 count vectors instead of 1,024 sequences. For each attainable group total, it retains the best minimum, then diversity and menu order. Removing dominated points gives the exact Pareto frontier. The rightmost slider setting maximizes the worst weekly score, then total points, then variety. Adjacent repeats are spread out for presentation only.

Scores are assumed comparable across people, equally spaced, and additive over time. People may use scales differently, change their minds, or vote strategically. A high weekly minimum can still hide a bad day. Use explicit hard exclusions for unavailable choices. This is a bounded decision aid for stated preferences, with no live group synchronization or learned model.

## Implementation

- docs/optimizer.js contains the pure solver and scheduler. Its analyze function accepts two to eight rows of four ratings. The interface demonstrates five rows.
- docs/state.js holds examples and validates link fragments. Copy link serializes scores, rule, veto state and slider index. Ratings stay in the URL fragment and can be read by link recipients. No user accounts, analytics or API keys.
- docs/app.js renders the ballot and per-person outcomes. docs/index.html and docs/style.css supply the responsive layout. Font licenses are in docs/fonts.
- test/group.test.js compares the solver with an independent enumeration of ordered menus across 100 seeded groups, including infeasible ballots, ties and invalid inputs.

## Where this fits in a recommender

The experiment starts after candidate retrieval. If a ranking model supplies the scores, they need to be comparable across users. Keep dietary restrictions and other hard exclusions separate from predicted preferences. The weekly solver assumes that Tuesday’s lunch is worth the same whether or not it was also served on Monday. A penalty for consecutive repeats would invalidate the count-only shortcut.
