---
title: Optimization Algorithms
summary: Convexity basics, GD/SGD, momentum, Adam/AdamW, learning-rate schedules, regularization.
---

# Optimization Algorithms

## Convex basics

- $f$ is **convex** if $f(\lambda x + (1-\lambda)y) \le \lambda f(x) + (1-\lambda) f(y)$;
  equivalently Hessian $\nabla^2 f \succeq 0$. Every local minimum is global.
- **Strongly convex** ($\nabla^2 f \succeq \mu I$): unique minimiser, linear convergence for GD.
- **L-smooth**: gradient is $L$-Lipschitz; GD with step $\eta \le 1/L$ converges.
- Convex: linear/logistic regression, SVM, Lasso. Non-convex: neural nets, matrix
  factorization, k-means. In deep nets, saddle points and flat regions matter more than bad local minima.
- Condition number $\kappa = L/\mu$: large $\kappa$ → slow, zig-zagging GD. Feature scaling
  and normalisation layers reduce it.

## Gradient descent family

$$
\theta_{t+1} = \theta_t - \eta\, \nabla_\theta L(\theta_t)
$$

| Variant | Gradient from | Pros | Cons |
| --- | --- | --- | --- |
| Batch GD | full dataset | exact, stable | slow per step, memory |
| SGD | one sample | cheap, noise helps escape saddles | very noisy |
| Mini-batch | $B$ samples (32-4096) | GPU-efficient, standard | batch size interacts with LR |

Convergence (convex, smooth): GD $O(1/t)$, strongly convex GD linear rate; SGD $O(1/\sqrt t)$
with decaying step size. Linear scaling rule: when multiplying batch size by $k$, scale LR by $k$ (with warmup).

## Momentum and adaptive methods

**Momentum** (heavy ball): accumulate velocity, dampens oscillation across ravines.

$$
v_{t+1} = \beta v_t + \nabla L(\theta_t), \qquad \theta_{t+1} = \theta_t - \eta v_{t+1}
$$

**Nesterov**: compute gradient at the look-ahead point $\theta_t - \eta\beta v_t$; better theory and often faster.

**AdaGrad**: per-parameter LR $\eta / \sqrt{G_t + \epsilon}$ with $G_t = \sum g^2$. Great for sparse
features; LR decays to zero.

**RMSProp**: replaces the sum with an EMA, $s_t = \rho s_{t-1} + (1-\rho) g_t^2$.

**Adam** = momentum + RMSProp + bias correction:

$$
m_t = \beta_1 m_{t-1} + (1-\beta_1) g_t, \qquad v_t = \beta_2 v_{t-1} + (1-\beta_2) g_t^2
$$

$$
\hat m_t = \frac{m_t}{1-\beta_1^t}, \quad \hat v_t = \frac{v_t}{1-\beta_2^t}, \quad \theta_{t+1} = \theta_t - \eta \frac{\hat m_t}{\sqrt{\hat v_t} + \epsilon}
$$

Defaults $\beta_1 = 0.9,\ \beta_2 = 0.999,\ \epsilon = 10^{-8}$. Bias correction matters early
because $m, v$ start at 0.

**AdamW**: decoupled weight decay, $\theta \leftarrow \theta - \eta\lambda\theta$ applied
separately from the adaptive step. In Adam, L2 in the loss gets divided by $\sqrt{\hat v}$, so
it is **not** equivalent to weight decay. AdamW is the default for transformers.

Others: **Adafactor** (factored second moments, less memory), **LAMB/LARS** (layer-wise
trust ratio for huge batches), **Lion** (sign of momentum), **Shampoo / SOAP / Muon**
(preconditioned / orthogonalised updates, used in recent large-scale training).

**SGD vs Adam**: Adam converges fast with little tuning and handles sparse / poorly scaled
gradients; well-tuned SGD + momentum can generalise slightly better on vision CNNs.

## Second-order methods

- **Newton**: $\theta \leftarrow \theta - H^{-1}\nabla L$. Quadratic convergence near optimum,
  $O(d^3)$ per step. Used for logistic regression (IRLS) and in XGBoost (second-order Taylor expansion).
- **Quasi-Newton (L-BFGS)**: approximates $H^{-1}$ from recent gradients; great for
  medium-size deterministic convex problems (scikit-learn's default for logistic regression).

## Learning-rate schedules

- **Warmup** (linear, few hundred to few thousand steps): stabilises Adam and large batches.
- **Step decay**, **exponential**, **cosine annealing** (to ~0), **one-cycle**, **WSD**
  (warmup-stable-decay), reduce-on-plateau.
- LR is the most important hyperparameter. LR range test: increase exponentially, pick just
  before loss explodes.

## Regularization

| Technique | Effect |
| --- | --- |
| L2 / ridge $\lambda\lVert w\rVert_2^2$ | shrinks weights, Gaussian prior, handles collinearity |
| L1 / lasso $\lambda\lVert w\rVert_1$ | sparse weights (feature selection), Laplace prior |
| Elastic net | L1 + L2, groups correlated features |
| Weight decay | multiplicative shrink each step (= L2 for plain SGD only) |
| Dropout | random unit masking, implicit ensemble; scale by $1/(1-p)$ at train time |
| Early stopping | stop when validation loss rises; acts like L2 |
| Data augmentation, label smoothing, mixup | better invariances, softer targets |
| Batch / layer norm | smoother loss landscape, mild regularization |
| Gradient clipping | not a regularizer: prevents exploding gradients (RNNs, transformers) |

Why L1 gives sparsity: its constraint region has corners on the axes, and its subgradient
pushes small weights exactly to zero (soft-thresholding), while L2 shrinks proportionally.

## Debugging training

- Loss NaN / exploding: lower LR, gradient clipping, check data, fp16 overflow (use bf16 or loss scaling).
- Loss flat: LR too low, dead ReLUs, bad init, labels shuffled, frozen layers.
- First sanity check: **overfit a single batch** to near-zero loss.
- Train loss down, val loss up: overfitting → more data / regularization / early stop.
- Vanishing gradients: ReLU-family activations, residual connections, normalisation, good init (He / Xavier).

## Interview questions

- Derive the gradient of logistic regression: $\nabla_w = X^\top(\sigma(Xw) - y)$.
- Why does Adam need bias correction? *Moment EMAs start at zero and are biased low early.*
- Adam vs AdamW? *Decoupled weight decay; L2 inside Adam is scaled per-parameter.*
- Why use mini-batches? *Hardware efficiency + gradient noise; trade-off with generalization.*
- What does a too-large learning rate look like? *Loss oscillates or diverges.*
- L1 vs L2: when and why?
