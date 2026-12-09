---
title: Recommender Systems
summary: Collaborative filtering, matrix factorization, two-tower retrieval, ranking, metrics, cold start.
---

# Recommender Systems

## Problem framing

- **Explicit feedback** (ratings) vs **implicit** (clicks, watches, purchases). Implicit is the
  norm: no negatives, only "not observed", heavily biased by what was shown.
- Objective is rarely accuracy alone: engagement, retention, revenue, diversity, freshness,
  creator fairness. Define the **north star** and **guardrails** first.
- Industry architecture is a **funnel**:

| Stage | Input → output | Model | Latency budget |
| --- | --- | --- | --- |
| Candidate generation (retrieval) | millions → ~1000 | two-tower + ANN, co-visitation, popular, graph | few ms |
| Ranking | ~1000 → ~100 | GBDT or deep model with rich features (DLRM, DCN, multi-task) | tens of ms |
| Re-ranking | ~100 → page | business rules, diversity (MMR), dedupe, freshness, ads blending | ms |

## Collaborative filtering

**Neighbourhood methods**: item-item similarity (cosine / Jaccard on co-interaction vectors)
"users who bought X also bought Y". Simple, explainable, strong baseline; item-item is more
stable than user-user.

**Matrix factorization**: approximate interaction matrix $R \approx U V^\top$, user vector
$p_u$, item vector $q_i$:

$$
\min_{P,Q} \sum_{(u,i)\in\Omega} \left(r_{ui} - \mu - b_u - b_i - p_u^\top q_i\right)^2 + \lambda\left(\lVert p_u\rVert^2 + \lVert q_i\rVert^2\right)
$$

- Solve with SGD or **ALS** (alternate closed-form least squares; parallelises well).
- Implicit ALS (Hu, Koren, Volinsky): confidence $c_{ui} = 1 + \alpha r_{ui}$ over all cells,
  preference $p_{ui} = \mathbb 1[r_{ui} > 0]$.
- BPR: pairwise loss, observed item should outrank a sampled unobserved one:
  $-\ln \sigma(\hat x_{ui} - \hat x_{uj})$.

## Content-based and hybrid

- Item features (text embeddings, category, price), user profile = aggregate of consumed items.
- Solves item cold start; tends to over-specialise (filter bubble).
- **Factorization machines** model pairwise feature interactions with low-rank factors:
  $\hat y = w_0 + \sum_i w_i x_i + \sum_{i<j} \langle v_i, v_j\rangle x_i x_j$, computable in $O(kn)$.

## Deep learning recsys

- **Two-tower** (dual encoder): user tower and item tower produce embeddings, score = dot product.
  Train with **in-batch negatives / sampled softmax**; correct popularity bias of in-batch
  negatives with logQ correction. Item embeddings precomputed and served via **ANN**
  (HNSW, ScaNN, FAISS IVF-PQ).
- **Ranking models**: Wide & Deep, DeepFM, DCN-v2 (explicit feature crosses), DLRM (embedding
  tables + MLP). Multi-task heads (click, like, share, watch time) combined with tuned weights;
  MMoE / PLE for task conflicts.
- **Sequential models**: GRU4Rec, SASRec, BERT4Rec: treat history as a sequence, predict next item.
  Generative retrieval with semantic IDs is a newer direction.

## Evaluation

Offline (on a **time-based** split, never random):

- Retrieval: Recall@K, HitRate@K.
- Ranking: NDCG@K, MAP@K, MRR (see [evaluation metrics](evaluation-metrics.md#ranking)), AUC / log loss for the pointwise model.
- Beyond accuracy: coverage, diversity (intra-list distance), novelty, serendipity, calibration.

Online: A/B test on CTR, conversion, watch time, retention; guardrails on latency and
complaints. Offline-online gaps are common because of **exposure bias** and feedback loops.
Interleaving is a sensitive way to compare rankers with less traffic.

## Key challenges

- **Cold start**: new users → popularity, onboarding questions, context (geo, device); new
  items → content features, exploration budget, boosting.
- **Popularity bias / feedback loops**: model recommends what it showed. Mitigate with
  exploration (epsilon-greedy, Thompson sampling, contextual bandits), inverse propensity
  scoring, logging propensities.
- **Position bias**: clicks depend on rank. Use position as a training feature (set to a
  constant at serving) or propensity-weighted losses.
- **Negative sampling**: random negatives are too easy; mix in hard negatives (impressed but
  not clicked, or nearest neighbours) for ranking.
- **Freshness**: streaming features, frequent retraining, real-time user embeddings.
- **Scale**: billions of embedding rows; hashing tricks, sharded embedding tables.

## Interview questions

- Design a "people you may know" / video / product recommender. *Funnel: multiple candidate
  sources → ranking with engagement multi-task model → re-ranking with diversity; offline
  NDCG + online A/B on long-term engagement.*
- How do you handle a new item with no interactions? *Content embedding into the item tower,
  exploration slots, popularity priors.*
- Why is offline improvement not showing up online? *Exposure bias, metric mismatch, leakage
  from random split, novelty effect, serving/training skew.*
- Explicit vs implicit feedback: how do losses differ? *Regression on ratings vs pointwise
  logistic / pairwise BPR / sampled softmax on implicit.*
- How do you avoid a filter bubble? *Diversity re-ranking, exploration, long-term metrics.*
