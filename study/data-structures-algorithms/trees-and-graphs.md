---
title: Trees & Graphs
summary: Tree traversals, BST, BFS/DFS, topological sort, union-find, Dijkstra and other shortest paths.
---

# Trees and Graphs

## Binary trees

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right
```

- Traversals: **pre-order** (node, L, R: copy/serialize), **in-order** (L, node, R: sorted for a BST),
  **post-order** (L, R, node: compute from children, e.g. heights, delete), **level-order** (BFS).
- Most tree problems = recursive function returning info from subtrees. Define precisely what it returns.

```python
def max_depth(root):
    return 0 if not root else 1 + max(max_depth(root.left), max_depth(root.right))


def diameter(root):
    best = 0
    def height(node):
        nonlocal best
        if not node:
            return 0
        l, r = height(node.left), height(node.right)
        best = max(best, l + r)       # path through node
        return 1 + max(l, r)          # what the parent can use
    height(root)
    return best


def level_order(root):
    res, q = [], deque([root] if root else [])
    while q:
        res.append([n.val for n in q])
        q = deque(c for n in q for c in (n.left, n.right) if c)
    return res
```

Iterative in-order (avoid recursion limits):

```python
def inorder(root):
    res, stack, node = [], [], root
    while stack or node:
        while node:
            stack.append(node)
            node = node.left
        node = stack.pop()
        res.append(node.val)
        node = node.right
    return res
```

**BST**: validate by passing `(lo, hi)` bounds down; k-th smallest via in-order; LCA in a BST:
walk down until `p` and `q` split. LCA in a general tree: return the node if it is `p` or `q`,
else combine non-null child results. Ops $O(h)$: $O(\log n)$ balanced, $O(n)$ skewed.

## Graph representations

```python
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    graph[v].append(u)   # undirected

DIRS = [(1, 0), (-1, 0), (0, 1), (0, -1)]  # grid neighbours
```

Adjacency list: $O(V + E)$ space (sparse graphs). Adjacency matrix: $O(V^2)$, $O(1)$ edge check.

## DFS

Connected components, cycle detection, paths, flood fill, backtracking.

```python
def num_islands(grid):
    rows, cols = len(grid), len(grid[0])
    def sink(r, c):
        if 0 <= r < rows and 0 <= c < cols and grid[r][c] == "1":
            grid[r][c] = "0"
            for dr, dc in DIRS:
                sink(r + dr, c + dc)
    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                sink(r, c)
                count += 1
    return count
```

Cycle in a **directed** graph: three colours (unvisited / in stack / done); a back edge to an
"in stack" node means a cycle. Undirected: visited neighbour that isn't the parent.

## BFS

Shortest path in **unweighted** graphs, level by level. Mark visited when **enqueuing**.

```python
def shortest_path(graph, start, goal):
    dist, q = {start: 0}, deque([start])
    while q:
        u = q.popleft()
        if u == goal:
            return dist[u]
        for v in graph[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                q.append(v)
    return -1
```

- **Multi-source BFS**: enqueue all sources at distance 0 (rotting oranges, walls and gates).
- **0-1 BFS**: deque, push weight-0 edges to the front.
- Word ladder: implicit graph, neighbours generated on the fly.

## Topological sort (DAG)

Course schedule, build order. Kahn's algorithm (BFS on in-degree 0):

```python
def topo_sort(n, edges):
    indeg, graph = [0] * n, defaultdict(list)
    for u, v in edges:          # u before v
        graph[u].append(v)
        indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == n else []   # [] means a cycle
```

## Union-find (disjoint set)

Dynamic connectivity, number of components, redundant connection, Kruskal's MST.

```python
class DSU:
    def __init__(self, n):
        self.parent, self.size = list(range(n)), [1] * n

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]  # path halving
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a
        self.size[a] += self.size[b]
        return True
```

## Shortest paths

| Algorithm | Graph | Complexity |
| --- | --- | --- |
| BFS | unweighted | $O(V + E)$ |
| Dijkstra | non-negative weights | $O((V + E)\log V)$ |
| Bellman-Ford | negative weights allowed, detects negative cycles | $O(VE)$ |
| Floyd-Warshall | all pairs, dense, small V | $O(V^3)$ |
| DAG relaxation in topo order | DAG, any weights | $O(V + E)$ |
| A* | Dijkstra + admissible heuristic | problem-dependent |

```python
import heapq

def dijkstra(graph, src):          # graph[u] = [(v, w), ...]
    dist = {src: 0}
    pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, float("inf")):
            continue                # stale entry (lazy deletion)
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist
```

Variants: cheapest flights within k stops (Bellman-Ford limited to k rounds, or BFS with state
`(node, stops)`); path with minimum maximum effort (Dijkstra on max instead of sum, or binary search + BFS).

**MST**: Kruskal (sort edges + DSU, $O(E \log E)$) or Prim (heap, $O(E \log V)$).

## Pitfalls

- Forgetting `visited` → infinite loops; marking visited on pop instead of push in BFS → duplicates.
- Recursion depth on large grids: use an explicit stack or BFS.
- Disconnected graphs: loop over all nodes as start points.
- Mutating the input grid: ask first or copy.

## Practice set

Invert Tree · Max Depth · Diameter · Validate BST · LCA · Level Order · Serialize/Deserialize ·
Number of Islands · Clone Graph · Pacific Atlantic · Rotting Oranges · Course Schedule I/II ·
Redundant Connection · Word Ladder · Network Delay Time · Cheapest Flights Within K Stops.
