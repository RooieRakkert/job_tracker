---
title: Two Pointers & Sliding Window
summary: Opposite-end pointers, fast/slow pointers, fixed and variable sliding windows with templates.
---

# Two Pointers and Sliding Window

Turn $O(n^2)$ pair/subarray scans into $O(n)$ by moving pointers monotonically.

## Opposite ends (sorted input)

**Two Sum II** (sorted): move the side that fixes the sum.

```python
def two_sum_sorted(a, target):
    i, j = 0, len(a) - 1
    while i < j:
        s = a[i] + a[j]
        if s == target:
            return i, j
        if s < target:
            i += 1
        else:
            j -= 1
```

**3Sum**: sort, fix `i`, two-pointer on the rest, skip duplicates. $O(n^2)$.

```python
def three_sum(nums):
    nums.sort()
    res = []
    for i, x in enumerate(nums):
        if i and x == nums[i - 1]:
            continue
        lo, hi = i + 1, len(nums) - 1
        while lo < hi:
            s = x + nums[lo] + nums[hi]
            if s < 0:
                lo += 1
            elif s > 0:
                hi -= 1
            else:
                res.append([x, nums[lo], nums[hi]])
                lo += 1
                while lo < hi and nums[lo] == nums[lo - 1]:
                    lo += 1
    return res
```

**Container with most water**: move the shorter wall inward (the taller can't help with a narrower width).

**Trapping rain water**: two pointers with `left_max`, `right_max`; process the side with the smaller max.

Also: valid palindrome, reverse in place, squares of a sorted array (fill from the back).

## Same direction (read / write pointers)

In-place compaction: remove duplicates, move zeroes, remove element.

```python
def remove_duplicates(nums):
    w = 0
    for x in nums:
        if w == 0 or x != nums[w - 1]:
            nums[w] = x
            w += 1
    return w
```

Merge two sorted arrays: pointers into each; merge from the back to do it in place.

## Fast and slow pointers (linked lists, cycles)

- **Cycle detection** (Floyd): slow moves 1, fast moves 2; they meet iff there's a cycle.
  Cycle start: reset one pointer to head, move both by 1 until they meet.
- **Middle of list**: when fast reaches the end, slow is at the middle.
- **Find duplicate number** in `1..n` array: treat values as next pointers, Floyd again.
- **k-th from end**: advance one pointer k steps first.

```python
def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            return True
    return False
```

## Sliding window

Use for **contiguous** subarrays/substrings with a property that's monotone when the window
grows or shrinks (e.g. "at most k distinct"). Doesn't work directly with negative numbers for
sum constraints: use prefix sums + hash map instead.

### Fixed size k

```python
def max_sum_k(a, k):
    cur = best = sum(a[:k])
    for i in range(k, len(a)):
        cur += a[i] - a[i - k]
        best = max(best, cur)
    return best
```

### Variable size: longest valid window

Expand right; shrink left while invalid; record after the window is valid.

```python
def longest_without_repeat(s):
    last, left, best = {}, 0, 0
    for right, c in enumerate(s):
        if last.get(c, -1) >= left:
            left = last[c] + 1
        last[c] = right
        best = max(best, right - left + 1)
    return best


def longest_at_most_k_distinct(s, k):
    count, left, best = Counter(), 0, 0
    for right, c in enumerate(s):
        count[c] += 1
        while len(count) > k:
            count[s[left]] -= 1
            if count[s[left]] == 0:
                del count[s[left]]
            left += 1
        best = max(best, right - left + 1)
    return best
```

### Variable size: shortest valid window

Expand right until valid; then shrink left while still valid, recording the minimum.

```python
def min_window(s, t):
    need, missing = Counter(t), len(t)
    left, best = 0, (0, float("inf"))
    for right, c in enumerate(s):
        if need[c] > 0:
            missing -= 1
        need[c] -= 1
        while missing == 0:
            if right - left < best[1] - best[0]:
                best = (left, right)
            need[s[left]] += 1
            if need[s[left]] > 0:
                missing += 1
            left += 1
    return "" if best[1] == float("inf") else s[best[0] : best[1] + 1]
```

### Counting windows

"Number of subarrays with exactly k X" = atMost(k) - atMost(k - 1).

### Sliding window maximum

Monotonic **deque** of indices with decreasing values; pop front when out of window. $O(n)$.

```python
def max_sliding_window(nums, k):
    dq, res = deque(), []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()
        if i >= k - 1:
            res.append(nums[dq[0]])
    return res
```

## Practice set

Valid Palindrome · Two Sum II · 3Sum · Container With Most Water · Trapping Rain Water ·
Linked List Cycle II · Longest Substring Without Repeating Characters · Longest Repeating
Character Replacement · Permutation in String · Minimum Window Substring · Sliding Window
Maximum · Subarrays with K Different Integers.
