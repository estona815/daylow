# DayLow

A positive closing balance can hide an earlier shortfall. DayLow is a small, offline lesson for students who want to see how the ordering of transactions changes a running balance. No account access, uploads, external libraries or API calls.

## Try it in a minute

Keep the files together. In this directory run `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local page](http://127.0.0.1:8000/). Stop that local server with Ctrl+C. Use a modern browser. No build or package installation is needed.

1. Start with $120. Rent is $160 and pay is $260. Both post in the same hour. Groceries and transit total $70 later that day. The closing balance is $150.
2. Compare the lows. Rent first leaves −$40. Pay first keeps the running balance at or above $120. Expand **Trace both posting orders** for row-level evidence.
3. Move pay to **Earlier**, then **Later**. The close is still $150. A negative balance changes from impossible to unavoidable.
4. Pick **Same hour** and click **Test the threshold**. The new opening amount is $160 and the worst low is exactly $0. One left arrow on the slider changes that low to −$1.

## From the warning back to the source

At $120 and **Same hour**, expand the two traces. Pay is line 2 and rent is line 3 of the fixed CSV, counting the header. Find line 3 in both paths. The balance just after rent is −$40 on one path and +$220 on the other. With **Later**, the table moves rent above pay but the line numbers stay fixed. Both paths now show −$40 after rent. A line number identifies an input, never its processing position.

The verification command also checks all 903 settings of the teaching example. It joins 7,224 posting steps to the source lines, replays both balances and checks the first negative posting against the expected line. The source is generated in memory and does not accept uploads.

## What the model does

It uses deterministic data analysis. No learned model or prediction service is involved. Amounts are integer cents. All postings occur in full. Hours are strictly ordered and entries inside each hour can occur in any sequence. The opening balance is part of the path. A shortfall means strictly below zero.

For any hour, every ordering ends at the same balance. The lowest possible point is the incoming balance less all debits. No order can go lower because the remaining credits are nonnegative. The highest achievable minimum is the lesser of the incoming and closing balance. Posting every credit first attains it. Since every hour has a fixed close, the same choices attain the extremes over the entire day.

The lower bound determines the smallest extra starting amount needed to keep every legal path nonnegative. The upper bound distinguishes a possible shortfall from an inevitable one. A negative interval does not predict a real bank fee.

`model.js` builds both witnesses. It uses O(n + h log h) time with h distinct hours and O(n + h) storage. There are at most 24 hours and 1,000 rows per model call. `lab.js` renders the fixed teaching scenario with a whole-dollar slider.

## Reproduce the results

Run `node verify.cjs` (tested with Node 24, built-ins only). The test generates six signed amount patterns, eight opening balances and all 81 assignments of four distinct entries to three ordered hours. This is a finite synthetic grid, with no calendar period or actual account data. The verifier enumerates all 24 labeled permutations per ledger and rejects reversals of known hour order.

| Test-set result | Count |
| --- | ---: |
| Ledgers / legal orders | 3,888 / 17,280 |
| Every ordering goes negative | 1,270 |
| Some orderings go negative | 463 |
| No ordering goes negative | 2,155 |
| Disagreements with exhaustive min/max | 0 |

For the binary question “could any path go below zero?”, 1,733 ledgers have at least one such path. The day-end baseline flagged 810 and missed 923. The hourly-close baseline flagged 1,270 and missed 463. All 463 misses are order-dependent. There were no false alarms from either baseline on the grid. These counts measure logic coverage on constructed cases. They imply no population rates.

A separate stress test exercises the maximum count of 1,000 debits and confirms the computed cushion at the exact cent boundary. Malformed amounts, invalid hours, duplicate entry labels and negative opening balances are rejected.

## Limits and attribution

The app does not model holds, bank cutoffs, reversals, partial settlements, weekends, posting priorities or overdraft policies. A within-hour order may be impossible at a given institution. A different opening balance also changes the closing balance. Check actual availability and timing before making any decision. This is an educational demonstration only.

All examples and test data are synthetic. The student entrant directed the project with a QA brief requiring synthetic CSV inputs, original-row tracing, reproducible failures and a comparison between execution paths. OpenAI Codex chose the payday scenario, developed the analysis, wrote the code and documentation, and ran the tests. A second Codex review checked the grid and identified the stronger hourly baseline and the large-input boundary case. No external model runs inside the app.
