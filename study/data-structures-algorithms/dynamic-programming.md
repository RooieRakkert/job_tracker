---
title: Dynamic Programming
summary: Recognising DP, state/transition design, memoization vs tabulation, the classic families with code.
---

# Dynamic Programming

DP = recursion + **overlapping subproblems** + **optimal substructure**. Signals: "number of
ways", "min / max cost", "is it possible", choices at each step, constraints like $n \le 5000$.

## Recipe

1. **State**: what minimal info describes a subproblem? (`dp[i]` = answer for prefix `i`,
   `dp[i][j]` = answer for `a[:i]`, `b[:j]` or interval `i..j`, plus extra dims like capacity, k, holding).
2. **Transition**: how does the state follow from smaller states (the last choice made)?
3. **Base cases**.
4. **Order**: compute dependencies first (or memoize).
5. **Answer**: which state(s)?
6. **Optimise space** if each row depends only on the previous one.

Complexity = number of states × work per transition.

## Top-down vs bottom-up

```python
from functools import cache

@cache                         # memoization; arguments must be hashable
def climb(n):
    return 1 if n <= 1 else climb(n - 1) + climb(n - 2)


def climb_tab(n):              # tabulation with O(1) space
    a, b = 1, 1
    for _ in range(n - 1):
        a, b = b, a + b
    return b
```

Top-down is quicker to write and only visits needed states; bottom-up avoids recursion limits
and enables space optimisation. In interviews, writing memoized recursion first is fine.

## 1D sequence DP

- **House robber**: `dp[i] = max(dp[i-1], dp[i-2] + nums[i])`.
- **Coin change** (min coins): `dp[a] = min(dp[a - c] + 1 for c in coins)`.
- **Word break**: `dp[i] = any(dp[j] and s[j:i] in words)`.
- **Decode ways**: `dp[i] = dp[i-1] (valid single) + dp[i-2] (valid pair)`.
- **Longest increasing subsequence**: $O(n^2)$ DP, or $O(n \log n)$ patience sorting:

```python
from bisect import bisect_left

def lis(nums):
    tails = []                 # tails[k] = smallest tail of an increasing subsequence of length k+1
    for x in nums:
        i = bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)
```

## Knapsack family

**0/1 knapsack** (each item once): iterate capacity **downwards** to avoid reuse.

```python
def knapsack(weights, values, cap):
    dp = [0] * (cap + 1)
    for w, v in zip(weights, values):
        for c in range(cap, w - 1, -1):
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[cap]
```

- **Unbounded** (reuse allowed, e.g. coin change): iterate capacity **upwards**.
- **Counting combinations** (coin change II): items in the outer loop → combinations; amount
  in the outer loop → permutations.
- Partition equal subset sum, target sum (assign +/-) reduce to subset-sum knapsack.

## 2D grid / two-sequence DP

**Unique paths / min path sum**: `dp[r][c]` from top and left.

**Longest common subsequence**:

```python
def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]
```

**Edit distance**: `dp[i][j] = dp[i-1][j-1]` if equal, else
`1 + min(dp[i-1][j] (delete), dp[i][j-1] (insert), dp[i-1][j-1] (replace))`.

Also: distinct subsequences, interleaving string, regex / wildcard matching, longest common substring.

## Interval DP

`dp[i][j]` over a range, iterate by increasing length: longest palindromic subsequence,
burst balloons (choose the **last** balloon `k` in `i..j`), matrix chain multiplication,
minimum cost to cut a stick. Usually $O(n^3)$.

## State machine DP

Stock problems: states like `hold`, `sold`, `rest`.

```python
def max_profit_cooldown(prices):
    hold, sold, rest = float("-inf"), 0, 0
    for p in prices:
        hold, sold, rest = max(hold, rest - p), hold + p, max(rest, sold)
    return max(sold, rest)
```

With at most k transactions: add a dimension `k`. With fees: subtract on sell.

## Other families

- **Bitmask DP**: `dp[mask][i]` over subsets, $n \le 20$ (travelling salesman, assign tasks).
- **Tree DP**: post-order returning a tuple, e.g. house robber III returns `(rob, skip)`.
- **Digit DP**: count numbers ≤ N with a property; state `(pos, tight, ...)`.
- **Kadane** is DP: best subarray ending at `i`.

## Greedy vs DP

Greedy works when a local choice is provably safe (exchange argument): interval scheduling by
earliest end, jump game, gas station. If a counterexample breaks greedy (coin change with
coins 1, 3, 4 and amount 6), use DP.

## Pitfalls

- Off-by-one in prefix indexing; use `dp` of size `n + 1` with a clear meaning of index 0.
- Wrong loop direction in 1D knapsack (reuse vs no reuse).
- `@cache` on functions with list arguments (unhashable): pass indices or tuples.
- Recursion depth with `@cache` on large `n`: switch to tabulation.
- State too big: look for a dimension that can be dropped or a monotonic structure.

## Practice set

Climbing Stairs · House Robber I/II · Coin Change I/II · Word Break · Decode Ways · LIS ·
Partition Equal Subset Sum · Target Sum · Unique Paths · LCS · Edit Distance · Longest
Palindromic Substring · Burst Balloons · Best Time to Buy and Sell Stock with Cooldown.
