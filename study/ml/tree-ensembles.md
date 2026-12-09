---
title: Tree Ensembles
summary: Decision trees, random forests, gradient boosting (XGBoost, LightGBM, CatBoost), tuning, interpretation.
---

# Tree Ensembles

The default for **tabular** data: handle mixed types, non-linearity and interactions, need
little preprocessing, and usually beat deep nets on tabular benchmarks.

## Decision trees

- Greedy recursive binary splits that maximise impurity reduction.
- Classification impurity: **Gini** $1 - \sum_k p_k^2$ or **entropy** $-\sum_k p_k \log p_k$
  (information gain). Regression: variance (MSE) reduction.
- Pros: interpretable, no scaling needed, handles interactions. Cons: high variance, axis-aligned
  splits, piecewise constant (cannot extrapolate).
- Control overfitting with `max_depth`, `min_samples_leaf`, cost-complexity pruning.
- Split search: sort each feature, $O(n \log n \cdot d)$ per node; histogram binning makes it $O(n \cdot d)$.

## Random forest (bagging)

- Train many deep trees on **bootstrap samples**, each split considers a random subset of
  features (`max_features` ≈ $\sqrt d$ classification, $d/3$ regression). Average / vote.
- Variance of an average of $B$ trees with pairwise correlation $\rho$:
  $\rho\sigma^2 + \frac{1-\rho}{B}\sigma^2$. Feature subsampling lowers $\rho$.
- **Out-of-bag** error: each tree misses ~37% ($1 - 1/e$) of rows, a free validation estimate.
- Robust, hard to overfit by adding trees, few hyperparameters, parallel. Usually slightly
  below tuned boosting in accuracy.
- Extra Trees: random split thresholds too; even lower variance, faster.

## Gradient boosting

Additive model built stage-wise; each tree fits the **negative gradient** of the loss
(pseudo-residuals) of the current ensemble:

$$
F_m(x) = F_{m-1}(x) + \eta\, h_m(x), \qquad h_m \approx -\frac{\partial L(y, F)}{\partial F}\Big|_{F_{m-1}}
$$

- For squared loss the pseudo-residuals are just $y - F_{m-1}(x)$.
- Shallow trees (depth 3-8), small learning rate $\eta$ (0.01-0.1) with many trees + early stopping.
- Reduces bias; can overfit with too many trees or deep trees, so always early-stop on validation.

**XGBoost** uses a second-order Taylor expansion with gradients $g_i$ and Hessians $h_i$ and
regularises leaves. Optimal leaf weight and split gain:

$$
w_j^* = -\frac{\sum_{i\in j} g_i}{\sum_{i\in j} h_i + \lambda}, \qquad \text{Gain} = \frac12\left[\frac{G_L^2}{H_L+\lambda} + \frac{G_R^2}{H_R+\lambda} - \frac{(G_L+G_R)^2}{H_L+H_R+\lambda}\right] - \gamma
$$

| Library | Distinctive features |
| --- | --- |
| XGBoost | 2nd-order, L1/L2 on leaves, sparsity-aware missing value handling, level-wise growth (hist method available) |
| LightGBM | histogram binning, **leaf-wise** growth (faster, deeper; limit `num_leaves`), GOSS sampling, EFB feature bundling, native categoricals |
| CatBoost | **ordered target statistics** for categoricals (no target leakage), ordered boosting, symmetric (oblivious) trees → fast inference, good defaults |

## Key hyperparameters (boosting)

- `learning_rate` + `n_estimators` (with early stopping): the main trade-off.
- Tree complexity: `max_depth` / `num_leaves`, `min_child_samples` / `min_child_weight`.
- Randomness: `subsample` (rows, 0.6-0.9), `colsample_bytree` (features).
- Regularization: `lambda` (L2), `alpha` (L1), `gamma` / `min_split_gain`.
- Imbalance: `scale_pos_weight` or class weights; objective choice (logloss, Tweedie, quantile, lambdarank for ranking).
- Monotonic constraints for business logic (price up → demand not up), and fairness.

## Interpretation

- **Impurity (gain) importance**: fast but biased toward high-cardinality / continuous features.
- **Permutation importance** on validation data: model-agnostic; misleading with correlated features.
- **SHAP** (TreeSHAP exact and fast): additive per-prediction attributions, consistent;
  global importance = mean $\lvert\text{SHAP}\rvert$. Dependence plots reveal interactions.
- **Partial dependence / ICE** plots for feature effects (assume independence).

## Practical notes

- No scaling needed; monotone transforms of features do not change trees.
- Missing values handled natively (learned default direction) in XGBoost / LightGBM / CatBoost.
- High-cardinality categoricals: target encoding (out-of-fold!), native categorical support, or CatBoost.
- Trees cannot extrapolate beyond the training range: problem for trends (model differences or ratios instead).
- Probabilities from boosting can be miscalibrated; calibrate if needed.
- Deep learning wins when data is unstructured (text, images) or extremely large with
  embeddings; GBDT + embedding features is a strong hybrid.

## Bagging vs boosting

| | Random forest | Gradient boosting |
| --- | --- | --- |
| Trees | deep, independent, parallel | shallow, sequential |
| Reduces | variance | bias (and variance via shrinkage/subsampling) |
| Overfitting with more trees | no | yes, needs early stopping |
| Tuning effort | low | medium-high |
| Typical accuracy | good | best on tabular |

## Interview questions

- How does a random forest reduce variance? *Bootstrap + feature subsampling decorrelate trees; averaging.*
- Explain gradient boosting in your own words. *Each new tree fits the gradient of the loss w.r.t. current predictions.*
- LightGBM leaf-wise vs XGBoost level-wise growth? *Leaf-wise picks the best leaf globally: lower loss, more overfit risk.*
- Why is impurity importance misleading? *Biased to features with many split points; computed on training data.*
- How does CatBoost avoid target leakage in categorical encoding? *Ordered statistics using only preceding rows in a permutation.*
- Would you use a GBDT or a neural net for churn prediction on tabular data? *GBDT first.*
