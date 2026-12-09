---
title: Clustering
summary: k-means, GMM, hierarchical, DBSCAN/HDBSCAN, choosing k, validation and pitfalls.
---

# Clustering

Unsupervised grouping of similar points. No ground truth, so the hard parts are **choosing
features / distance**, **choosing k** and **validating** that clusters are useful.

## Algorithms at a glance

| Method | Shape assumption | Needs k | Scales | Noise handling |
| --- | --- | --- | --- | --- |
| k-means | spherical, similar size | yes | very well, $O(nkd)$ per iter | none (outliers pull centroids) |
| GMM (EM) | ellipsoids, soft assignment | yes | well | soft, via low responsibility |
| Hierarchical (agglomerative) | depends on linkage | no (cut dendrogram) | $O(n^2)$ memory | poor |
| DBSCAN | arbitrary, density-based | no ($\varepsilon$, minPts) | $O(n \log n)$ with index | labels noise |
| HDBSCAN | arbitrary, varying density | no (min cluster size) | good | labels noise |
| Spectral | non-convex, graph-based | yes | $O(n^3)$ eigen, small n | poor |

## k-means

Minimise within-cluster sum of squares (inertia):

$$
J = \sum_{i=1}^n \min_{j} \lVert x_i - \mu_j \rVert^2
$$

Lloyd's algorithm: assign each point to nearest centroid, recompute centroids as means, repeat.

- Converges to a **local** optimum; use **k-means++** init and several restarts (`n_init`).
- Each step decreases $J$, so it always converges (finite partitions).
- Variants: **mini-batch** k-means (large data), **k-medoids** (PAM; any distance, robust
  to outliers), **k-modes** (categorical).
- Equivalent to a GMM with shared spherical covariance $\sigma^2 I$ as $\sigma \to 0$ (hard EM).

## Gaussian mixture models

$$
p(x) = \sum_{j=1}^k \pi_j\, \mathcal N(x \mid \mu_j, \Sigma_j)
$$

Fit with **EM**: E-step computes responsibilities $r_{ij} = \pi_j \mathcal N(x_i|\mu_j,\Sigma_j) / \sum_l \ldots$;
M-step updates $\pi, \mu, \Sigma$ with weighted MLEs. Gives soft assignments and a likelihood,
so choose $k$ with **BIC**. Covariance types: full, diag, tied, spherical.

## Hierarchical clustering

Agglomerative: start with singletons, merge the closest pair. Linkage decides "closest":

- **single** (min distance): chaining, finds elongated clusters.
- **complete** (max): compact clusters, sensitive to outliers.
- **average**: compromise.
- **Ward**: merge that least increases total within-cluster variance (k-means-like).

Dendrogram is useful for exploring structure at several granularities.

## Density-based

**DBSCAN**: core point has $\ge$ minPts neighbours within $\varepsilon$; clusters are connected
core points plus their border points; the rest is noise. Pick $\varepsilon$ from the knee of the
k-distance plot. Fails with varying densities. **HDBSCAN** builds a hierarchy over all $\varepsilon$
and keeps stable clusters: usually the better default for exploratory work.

## Choosing k and validating

- **Elbow** on inertia (subjective). **Silhouette** per point:

$$
s(i) = \frac{b(i) - a(i)}{\max(a(i), b(i))} \in [-1, 1]
$$

  $a$ = mean intra-cluster distance, $b$ = mean distance to nearest other cluster.
- **Davies-Bouldin** (lower is better), **Calinski-Harabasz** (higher is better), **gap statistic**.
- BIC/AIC for GMMs.
- With labels (rare): ARI, NMI, purity.
- **Stability**: rerun on bootstrap samples / different seeds; useful clusters are stable.
- **Business validation** beats all of these: are segments actionable, distinct in behaviour,
  and do they drive a downstream metric?

## Practical pipeline

1. Feature engineering is most of the work; decide what "similar" means for the use case.
2. **Scale features** (standardise) since distances are scale-sensitive. Log-transform skewed counts.
3. High dimensions: distances concentrate. Reduce with PCA (or use embeddings), cluster in
   that space. UMAP/t-SNE are for **visualisation**; clustering on UMAP output is possible
   but distorts densities (t-SNE distances are not meaningful).
4. Mixed data types: Gower distance + k-medoids / hierarchical, or k-prototypes.
5. Profile clusters (feature means vs overall), name them, check sizes.

## Pitfalls

- k-means on non-spherical clusters or very different cluster sizes / densities.
- Forgetting to scale; one large-range feature dominates.
- Outliers dragging centroids; consider k-medoids or removing them.
- Treating clusters as ground truth; they are a lens, not a fact.
- Clusters drift over time; re-fit and keep a mapping of segment ids.

## Interview questions

- Explain k-means and its complexity. When does it fail? *Non-convex shapes, varying density,
  outliers, wrong k, unscaled features.*
- k-means vs GMM? *Hard vs soft, spherical vs elliptical, GMM gives likelihood for BIC.*
- How would you segment customers? *RFM + behavioural features, scale, PCA, k-means/GMM,
  choose k by silhouette + business interpretability, validate with downstream lift.*
- How do you evaluate clustering without labels? *Internal indices, stability, downstream use.*
- Why does the curse of dimensionality hurt clustering? *Nearest and farthest distances converge.*
