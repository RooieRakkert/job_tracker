---
title: Complexity Cheat Sheet
summary: Big-O of Python built-ins, common algorithms, input-size heuristics and the interview routine.
---

# Complexity Cheat Sheet

## Input size → target complexity

Rough rule: ~$10^7$-$10^8$ simple operations per second (fewer in Python).

| n | Acceptable | Typical technique |
| --- | --- | --- |
| ≤ 12 | $O(n!)$ | permutations, brute force |
| ≤ 25 | $O(2^n)$ | subsets, bitmask DP |
| ≤ 500 | $O(n^3)$ | interval DP, Floyd-Warshall |
| ≤ 5,000 | $O(n^2)$ | 2D DP, all pairs |
| ≤ $10^6$ | $O(n \log n)$ | sorting, heaps, binary search |
| ≤ $10^8$ | $O(n)$ | two pointers, hashing, prefix sums |
| huge | $O(\log n)$ / $O(1)$ | binary search on answer, math |

## Python built-ins

| Operation | list | dict / set | deque | heapq (list) |
| --- | --- | --- | --- | --- |
| index / lookup `x[i]`, `k in d` | $O(1)$ | $O(1)$ avg | $O(n)$ middle | - |
| append / add | $O(1)$ amortized | $O(1)$ avg | $O(1)$ both ends | push $O(\log n)$ |
| pop end / popleft | $O(1)$ / $O(n)$ | $O(1)$ | $O(1)$ both ends | pop min $O(\log n)$ |
| insert / delete middle | $O(n)$ | $O(1)$ | $O(n)$ | - |
| `x in` | $O(n)$ | $O(1)$ avg | $O(n)$ | $O(n)$ |
| min / max | $O(n)$ | $O(n)$ | $O(n)$ | peek $O(1)$ |
| sort | $O(n \log n)$ Timsort, stable | - | - | heapify $O(n)$ |
| slice `a[i:j]` | $O(j-i)$ copy | - | - | - |

- String concatenation in a loop is $O(n^2)$: collect in a list and `"".join(parts)`.
- `list.pop(0)` and `list.insert(0, x)` are $O(n)$: use `collections.deque`.
- `sorted(a)` returns a new list; `a.sort()` sorts in place. Both accept `key=` and `reverse=`.
- `bisect.bisect_left(a, x)`: $O(\log n)$ search in a sorted list (insert is still $O(n)$).

## Algorithms

| Algorithm | Time | Space | Notes |
| --- | --- | --- | --- |
| Binary search | $O(\log n)$ | $O(1)$ | sorted / monotone predicate |
| Merge sort | $O(n \log n)$ | $O(n)$ | stable |
| Quick sort | $O(n \log n)$ avg, $O(n^2)$ worst | $O(\log n)$ | in-place |
| Heap sort | $O(n \log n)$ | $O(1)$ | not stable |
| Counting / radix sort | $O(n + k)$ | $O(n + k)$ | small integer range |
| Quickselect (k-th) | $O(n)$ avg | $O(1)$ | |
| BFS / DFS | $O(V + E)$ | $O(V)$ | |
| Dijkstra (binary heap) | $O((V + E)\log V)$ | $O(V)$ | non-negative weights |
| Bellman-Ford | $O(VE)$ | $O(V)$ | negative weights, detects negative cycles |
| Floyd-Warshall | $O(V^3)$ | $O(V^2)$ | all pairs |
| Topological sort | $O(V + E)$ | $O(V)$ | DAG |
| Union-find | ~$O(\alpha(n))$ per op | $O(n)$ | path compression + union by rank |
| Trie insert / search | $O(L)$ | $O(\text{total chars})$ | prefix queries |

## Recursion and master theorem

$T(n) = a\,T(n/b) + O(n^d)$:

- $d > \log_b a$: $O(n^d)$
- $d = \log_b a$: $O(n^d \log n)$ (merge sort: $a=2, b=2, d=1$)
- $d < \log_b a$: $O(n^{\log_b a})$

Recursion depth costs stack space. Python's default limit is ~1000: use iteration or
`sys.setrecursionlimit` for deep recursion. Backtracking: branching factor$^\text{depth}$.

## Space

- Recursion stack counts as space.
- Output space is usually excluded from auxiliary space; say so.
- Hash maps trade space for time: $O(n)$ memory for $O(1)$ lookups.

## Interview routine (45 min)

1. **Clarify** (3-5 min): inputs, sizes, edge cases (empty, duplicates, negatives, overflow), expected output.
2. **Examples**: walk a small one by hand, including an edge case.
3. **Brute force** first, state its complexity.
4. **Optimise**: which pattern? (hashing, two pointers, sorting, heap, BFS, DP, binary search).
5. **State the plan and complexity** before coding; get buy-in.
6. **Code** cleanly: helper functions, good names.
7. **Test**: trace the example, then edge cases; fix bugs calmly.
8. **Discuss** trade-offs and follow-ups (streaming input, memory limits, parallelism).

## Pattern triggers

| Clue in the problem | Try |
| --- | --- |
| sorted array, "find target / boundary" | binary search, two pointers |
| contiguous subarray / substring | sliding window, prefix sums |
| "top k", "k-th largest", streaming median | heap |
| pairs summing to X, duplicates, counts | hash map / set |
| shortest path, minimum steps (unweighted) | BFS |
| all combinations / permutations | backtracking |
| "number of ways", "min/max cost", overlapping subproblems | DP |
| connectivity, grouping | union-find, DFS |
| dependencies, ordering | topological sort |
| next greater element | monotonic stack |
| prefix matching | trie |
