---
title: Heaps & Priority Queues
summary: heapq idioms, top-k, k-way merge, two-heap median, scheduling and interval problems.
---

# Heaps and Priority Queues

A binary heap is a complete binary tree stored in an array where each parent ≤ its children
(min-heap). Children of `i` are `2i + 1`, `2i + 2`; parent is `(i - 1) // 2`.

| Operation | Complexity |
| --- | --- |
| peek min `h[0]` | $O(1)$ |
| push / pop | $O(\log n)$ |
| heapify a list | $O(n)$ |
| arbitrary delete / decrease-key | $O(n)$ find (use lazy deletion instead) |

## Python `heapq` idioms

```python
import heapq

h = []
heapq.heappush(h, (priority, tie_breaker, item))  # tuples compare element-wise
priority, _, item = heapq.heappop(h)
heapq.heapify(nums)                    # in place, O(n)
heapq.heappushpop(h, x)                # push then pop, faster than both
heapq.heapreplace(h, x)                # pop then push
heapq.nlargest(k, nums, key=f)         # O(n log k)
heapq.nsmallest(k, nums)

# Max-heap: negate the priority.
heapq.heappush(h, -x); largest = -h[0]
```

- Add a counter as tie-breaker when items are not comparable (e.g. nodes): `(dist, next(counter), node)`.
- `heapq.merge(*sorted_iterables)` lazily merges sorted inputs.

## Top-k pattern

Keep a **min-heap of size k** for the k largest (the root is the k-th largest). $O(n \log k)$
time, $O(k)$ space: works on streams.

```python
def kth_largest(nums, k):
    h = nums[:k]
    heapq.heapify(h)
    for x in nums[k:]:
        if x > h[0]:
            heapq.heapreplace(h, x)
    return h[0]


def top_k_frequent(nums, k):
    return [x for x, _ in Counter(nums).most_common(k)]   # or bucket sort for O(n)
```

Alternatives: **quickselect** $O(n)$ average (not streaming), **bucket sort** by frequency $O(n)$.

K closest points: max-heap of size k on `-distance`, or `heapq.nsmallest(k, points, key=dist)`.

## K-way merge

Merge k sorted lists in $O(N \log k)$: heap holds the current head of each list.

```python
def merge_k_sorted(lists):
    h = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(h)
    res = []
    while h:
        val, i, j = heapq.heappop(h)
        res.append(val)
        if j + 1 < len(lists[i]):
            heapq.heappush(h, (lists[i][j + 1], i, j + 1))
    return res
```

Also: k-th smallest in a sorted matrix, smallest range covering k lists, k pairs with smallest sums.

## Two heaps: running median

Max-heap `low` (smaller half, negated) and min-heap `high` (larger half), sizes differ by ≤ 1.

```python
class MedianFinder:
    def __init__(self):
        self.low, self.high = [], []   # low is a max-heap via negation

    def add(self, x):
        heapq.heappush(self.low, -x)
        heapq.heappush(self.high, -heapq.heappop(self.low))
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))

    def median(self):
        if len(self.low) > len(self.high):
            return -self.low[0]
        return (-self.low[0] + self.high[0]) / 2
```

Sliding window median: two heaps + lazy deletion (a dict of values to remove when they surface at the top).

## Scheduling and intervals

- **Meeting rooms II** (min rooms): sort by start; min-heap of end times; pop if the earliest
  end ≤ current start; answer = max heap size.
- **Task scheduler / reorganize string**: max-heap of counts, greedily take the most frequent
  available, cooldown queue for tasks waiting.
- **IPO / maximize capital**: sort projects by capital, push affordable ones into a max-heap
  of profit, pick the best k times.
- **Furthest building / min refuel stops**: greedy with a heap of past choices you can "undo".

```python
def min_meeting_rooms(intervals):
    ends = []
    for start, end in sorted(intervals):
        if ends and ends[0] <= start:
            heapq.heapreplace(ends, end)
        else:
            heapq.heappush(ends, end)
    return len(ends)
```

## Heaps in graph algorithms

Dijkstra, Prim's MST, A*: priority queue of frontier nodes with lazy deletion of stale
entries (see [trees and graphs](trees-and-graphs.md#shortest-paths)).

## Pitfalls

- `heapq` is a **min**-heap only; negate for max (and negate back on read).
- Tuples with equal priorities compare the next element: add a tie-breaker if that would fail.
- `h[0]` is the min, but `h` is not sorted; `h[-1]` is not the max.
- Don't `heapify` inside a loop.

## Practice set

Kth Largest Element in a Stream · Last Stone Weight · K Closest Points to Origin · Top K
Frequent Elements · Merge K Sorted Lists · Find Median from Data Stream · Task Scheduler ·
Meeting Rooms II · Reorganize String · IPO · Sliding Window Median.
