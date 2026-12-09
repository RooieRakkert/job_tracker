---
title: Arrays & Hashing
summary: Hash maps/sets, counting, prefix sums, binary search, monotonic stack, with Python idioms.
---

# Arrays and Hashing

## Python idioms

```python
from collections import Counter, defaultdict, deque

counts = Counter(nums)                  # frequency map; counts.most_common(k)
groups = defaultdict(list)              # no KeyError on first append
seen = set()
for i, x in enumerate(nums): ...        # index + value
for a, b in zip(xs, ys): ...            # parallel iteration
for a, b in zip(nums, nums[1:]): ...    # adjacent pairs (itertools.pairwise in 3.10+)
nums.sort(key=lambda x: (-x[1], x[0]))  # multi-key sort
grid = [[0] * cols for _ in range(rows)]  # NOT [[0] * cols] * rows (shared rows!)
float("inf"), -float("inf")             # sentinels
```

## Hash map patterns

**Two Sum** (complement lookup), $O(n)$ time and space:

```python
def two_sum(nums, target):
    index = {}
    for i, x in enumerate(nums):
        if target - x in index:
            return [index[target - x], i]
        index[x] = i
```

**Group anagrams** (canonical key):

```python
def group_anagrams(words):
    groups = defaultdict(list)
    for w in words:
        groups[tuple(sorted(w))].append(w)  # or a 26-count tuple for O(L) keys
    return list(groups.values())
```

**Longest consecutive sequence** in $O(n)$: only start counting from numbers whose `x - 1` is absent.

```python
def longest_consecutive(nums):
    s, best = set(nums), 0
    for x in s:
        if x - 1 not in s:
            y = x
            while y + 1 in s:
                y += 1
            best = max(best, y - x + 1)
    return best
```

## Prefix sums

`prefix[i]` = sum of the first `i` elements, so `sum(a[i:j]) = prefix[j] - prefix[i]`.

**Subarray sum equals k** (counts, handles negatives): count earlier prefixes equal to `cur - k`.

```python
def subarray_sum(nums, k):
    count, cur, seen = 0, 0, Counter({0: 1})
    for x in nums:
        cur += x
        count += seen[cur - k]
        seen[cur] += 1
    return count
```

Variants: product of array except self (prefix and suffix products), 2D prefix sums for
rectangle queries, prefix XOR, mod-k prefix for "subarray sum divisible by k".

## Binary search

Search on a sorted array **or on the answer** for any monotone predicate.

```python
def first_true(lo, hi, ok):
    """Smallest x in [lo, hi] with ok(x) True (ok is False...False True...True)."""
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
```

- `bisect_left(a, x)`: first index with `a[i] >= x`; `bisect_right`: first `a[i] > x`.
- "Minimum capacity / speed such that ..." (Koko eating bananas, ship packages): binary search
  on the answer, check feasibility in $O(n)$ → $O(n \log M)$.
- Rotated sorted array: one half is always sorted; decide which side the target is on.

## Monotonic stack

Next greater element / daily temperatures / largest rectangle in histogram, $O(n)$:

```python
def next_greater(nums):
    res, stack = [-1] * len(nums), []  # stack of indices with decreasing values
    for i, x in enumerate(nums):
        while stack and nums[stack[-1]] < x:
            res[stack.pop()] = x
        stack.append(i)
    return res
```

## Other array tricks

- **Kadane** (max subarray): `cur = max(x, cur + x); best = max(best, cur)`.
- **Boyer-Moore voting** for majority element, $O(1)$ space.
- **Index as hash**: for values in `1..n`, mark `nums[abs(x) - 1]` negative to find missing/duplicates in $O(1)$ space.
- **Dutch national flag** (sort 0/1/2) with three pointers.
- **Intervals**: sort by start, merge if `start <= last_end`. Meeting rooms: sort starts and ends, or min-heap of end times.
- **Matrix**: rotate = transpose + reverse rows; spiral with four boundaries.

## Strings

- Immutable: build with a list and `"".join`.
- `ord(c) - ord("a")` for 26-letter count arrays.
- Palindromes: expand around each center ($2n - 1$ centers), $O(n^2)$.
- `s[::-1]` reverses; `str.isalnum()`, `str.lower()` for cleaning.

## Edge cases to mention

Empty input, single element, all duplicates, negatives, zeros, very large values, already sorted, unicode.

## Practice set

Two Sum · Contains Duplicate · Valid Anagram · Group Anagrams · Top K Frequent · Product
Except Self · Longest Consecutive Sequence · Subarray Sum Equals K · Search Rotated Sorted
Array · Koko Eating Bananas · Merge Intervals · Daily Temperatures.
