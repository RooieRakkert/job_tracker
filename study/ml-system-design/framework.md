---
title: ML System Design Framework
summary: A 45-minute structure for ML system design interviews, with checklists per stage and common trade-offs.
---

# ML System Design Framework

Interviewers grade **structure, judgement and trade-offs**, not a perfect architecture. Drive
the conversation, state assumptions, check in at each stage.

## Time plan (45 min)

| Stage | Minutes | Output |
| --- | --- | --- |
| 1. Clarify requirements | 5 | goal, scope, scale, constraints |
| 2. Frame as ML problem | 5 | task type, label, objective, metrics |
| 3. Data and features | 8 | sources, labels, features, sampling |
| 4. Model | 10 | baseline → main model, loss, training |
| 5. Evaluation | 5 | offline metrics, online A/B test |
| 6. Serving and infrastructure | 7 | architecture, latency, scaling |
| 7. Monitoring and iteration | 5 | drift, retraining, feedback loops |

## 1. Clarify requirements

- **Business goal**: what are we optimising? (engagement, revenue, safety, cost) Who are the users?
- **Scope**: which surfaces, languages, regions; MVP vs full.
- **Scale**: users (DAU), items, QPS, data volume, growth.
- **Constraints**: latency (p99), freshness (real-time vs daily), compute budget, privacy /
  regulation, interpretability, fairness.
- **Existing system**? Heuristics, prior models, available data.

## 2. Frame as an ML problem

- Is ML needed? A rule or heuristic baseline first.
- Input → output: classification, regression, ranking, retrieval, generation, forecasting.
- **Label definition** is the crux: what counts as positive (click? 30s dwell? purchase within 7 days?)
- **Business metric vs ML metric**: tie offline metric (NDCG, PR AUC) to online metric (CTR,
  retention) and guardrails.

## 3. Data and features

- **Sources**: logs (impressions, clicks), user profile, item metadata, context (time, device, location), graph.
- **Labels**: implicit feedback, human annotation (cost, quality, guidelines, inter-rater
  agreement), weak supervision, LLM labelling with audits. Delayed labels (conversions, fraud chargebacks).
- **Sampling**: class imbalance (downsample negatives + recalibrate), hard negatives, time-based splits.
- **Features**:
  - user (history aggregates over windows, embeddings), item (content embeddings, popularity,
    age), user × item (past interactions, similarity), context.
  - categorical: embeddings or hashing; numerical: normalise, bucketise; text/images:
    pretrained encoders.
- **Feature store**: same definitions offline and online → avoids **training/serving skew**;
  point-in-time correct joins to avoid leakage.
- Privacy: PII handling, consent, retention, differential privacy where needed.

## 4. Model

- Always start with a **baseline** (popularity, logistic regression, GBDT) and explain why the
  next step is worth its complexity.
- Typical choices: GBDT for tabular; two-tower + ANN for retrieval; deep ranking model
  (DCN / multi-task) for ranking; transformers for text / sequences; fine-tuned or prompted LLMs
  for language tasks (discuss cost and latency).
- **Loss**: matches the objective (log loss, pairwise / listwise ranking, multi-task weighted sum, quantile).
- **Training**: data volume, distributed training, retraining cadence, warm start, handling
  imbalance, hyperparameter tuning.
- Multi-stage funnels when the candidate set is large (retrieval → ranking → re-ranking).

## 5. Evaluation

- **Offline**: metric per task, sliced by segment (new users, regions, devices), calibration,
  latency budget per model. Compare to baseline with CIs.
- **Online**: A/B test with primary metric + guardrails, power analysis, ramp-up; watch for
  novelty effects and interference. Shadow / canary deployments first.
- Human evaluation for generative or safety-critical tasks.

## 6. Serving

- **Batch** (precompute daily, cheap, stale) vs **online** (fresh, latency-bound) vs hybrid
  (precompute embeddings, score online).
- Latency: caching, ANN indices, model distillation / quantisation, feature precomputation,
  cascade of cheap → expensive models, GPU batching.
- Scaling: stateless model servers behind a load balancer, autoscaling, sharded embedding
  tables, fallbacks when the model or a feature is unavailable.
- Draw a simple diagram: client → API → candidate generation → feature fetch → ranker → post-processing → response, with logging back to the data pipeline.

## 7. Monitoring and iteration

- **Data drift** (input distribution: PSI, KL), **concept drift** (P(y|x) changes), feature
  pipeline breakages (nulls, schema), prediction distribution, online metrics, latency, errors.
- Retraining: scheduled vs triggered; validate new model against the current one before promotion.
- **Feedback loops**: model influences its own training data; keep exploration traffic and
  log propensities.
- Responsible AI: fairness across groups, explainability, abuse / adversarial behaviour, appeal processes.

## Common trade-offs to name

| Trade-off | Considerations |
| --- | --- |
| Accuracy vs latency | bigger model vs p99 budget; distillation, cascades |
| Freshness vs cost | streaming features and frequent retraining vs batch |
| Precision vs recall | cost of false positives vs negatives (moderation, fraud) |
| Exploration vs exploitation | long-term learning vs short-term metric |
| Personalisation vs privacy | data minimisation, on-device models |
| Build vs buy / LLM API vs own model | cost per query, control, data sharing |
| Simplicity vs performance | maintainability, debuggability, team skills |

## Classic prompts and key angles

- **Feed / video / product recommendations**: funnel, multi-task engagement objective, cold start, diversity.
- **Search ranking**: query understanding, retrieval (lexical + semantic), learning to rank, NDCG, position bias.
- **Ads click prediction**: calibration matters (auction), huge sparse features, delayed feedback.
- **Fraud / abuse detection**: extreme imbalance, adversarial drift, delayed labels, human review queue, precision at capacity.
- **Content moderation**: multi-modal, policy definitions, human-in-the-loop, appeal, fairness.
- **ETA / demand forecasting**: regression with quantiles, spatial-temporal features, real-time traffic.
- **RAG assistant**: chunking, embedding retrieval + re-ranker, grounding and citations, eval sets, hallucination monitoring.

## Tips

- Say "let me state my assumptions" and write them down.
- Check in: "Does this scope work, or should I go deeper on X?"
- Go deep where you're strong (modelling or experimentation) once the skeleton is complete.
- Always mention baselines, leakage, skew, monitoring and an A/B test: they signal seniority.
