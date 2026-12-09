---
title: Time Series Forecasting
summary: Decomposition, ARIMA/ETS, ML with lag features, backtesting, metrics and pitfalls.
---

# Time Series Forecasting

## Core ideas

- **Components**: trend + seasonality (possibly several: daily, weekly, yearly) + cycles + noise.
  Additive $y_t = T_t + S_t + R_t$, or multiplicative $y_t = T_t \cdot S_t \cdot R_t$
  (use a log transform to make it additive when amplitude grows with level).
- **Stationarity**: constant mean, variance and autocovariance over time. Most classical models
  assume it. Fix with differencing ($y_t - y_{t-1}$), seasonal differencing ($y_t - y_{t-m}$),
  log / Box-Cox transforms. Tests: **ADF** (null = unit root, non-stationary), **KPSS** (null = stationary).
- **ACF / PACF**: ACF cuts off after lag $q$ → MA($q$); PACF cuts off after lag $p$ → AR($p$).
- **Forecast horizon** and **granularity** drive everything: one-step vs multi-step, hourly vs monthly.

## Baselines (always report these)

| Baseline | Forecast | When it is hard to beat |
| --- | --- | --- |
| Naive | $\hat y_{t+h} = y_t$ | random-walk-like series (prices) |
| Seasonal naive | $\hat y_{t+h} = y_{t+h-m}$ | strong stable seasonality |
| Mean / drift | average, or line from first to last point | short noisy series |
| Moving average | mean of last $k$ | smoothing, demand |

## Classical models

**Exponential smoothing (ETS)**: weighted average with exponentially decaying weights.

$$
\hat y_{t+1} = \alpha y_t + (1-\alpha)\hat y_t
$$

- Holt adds trend, Holt-Winters adds seasonality (additive or multiplicative). Damped trend
  is often the best default for long horizons.

**ARIMA(p, d, q)**: AR on $p$ lags + $d$ differences + MA on $q$ past errors.

$$
\phi(B)(1-B)^d y_t = \theta(B)\varepsilon_t
$$

- SARIMA adds seasonal $(P, D, Q)_m$; SARIMAX adds exogenous regressors.
- Pick orders with ACF/PACF or AIC/BIC (`auto_arima`). Assumes linear dynamics, one series at a time.

**Prophet**: additive trend (piecewise linear/logistic with changepoints) + Fourier seasonality +
holidays. Easy, interpretable, robust to missing data; often beaten by tuned ETS or GBMs.

**State space / Kalman filter**: unified view of ETS and ARIMA; handles missing data and
gives uncertainty naturally.

## ML approaches

**Global gradient boosting (LightGBM)** on many series is the workhorse in practice (M5 winner):

- Features: lags ($y_{t-1}, y_{t-7}, y_{t-364}$), rolling stats (mean/std over windows, computed
  on *shifted* data), calendar (dow, month, holiday flags), price/promo, series id embeddings.
- Multi-step strategies: **recursive** (feed predictions back; errors compound), **direct**
  (one model per horizon), **multi-output**. Direct is safer for long horizons.
- Trees can't extrapolate trend: detrend / predict differences or ratios to a recent level.

**Deep learning**: DeepAR (autoregressive RNN, probabilistic, global), N-BEATS / N-HiTS
(MLP stacks), Temporal Fusion Transformer (covariates + attention + interpretability),
PatchTST, foundation models (TimesFM, Chronos) for zero-shot. Win with many related series
and rich covariates; rarely worth it for a single short series.

## Probabilistic forecasts

- Decisions (inventory, capacity) need quantiles, not means. Train with **pinball loss**:

$$
L_\tau(y, \hat q) = \max\big(\tau (y - \hat q),\ (\tau - 1)(y - \hat q)\big)
$$

- Evaluate intervals with coverage and width, or the CRPS for full distributions.
- Conformal prediction gives distribution-free intervals around any point model.

## Evaluation

- **Never random-split.** Use time-based **rolling-origin backtesting** (expanding or sliding
  window), with a gap equal to the real data latency.
- Metrics:

| Metric | Formula | Notes |
| --- | --- | --- |
| MAE | $\frac1n\sum \lvert y-\hat y\rvert$ | median-optimal, scale-dependent |
| RMSE | $\sqrt{\frac1n\sum (y-\hat y)^2}$ | mean-optimal, punishes big misses |
| MAPE | $\frac{100}{n}\sum \lvert \frac{y-\hat y}{y}\rvert$ | breaks at $y=0$, asymmetric (favours under-forecasting) |
| sMAPE | symmetric variant | still unstable near 0 |
| WAPE | $\sum\lvert y-\hat y\rvert / \sum \lvert y\rvert$ | robust business metric for demand |
| MASE | MAE / MAE of seasonal naive in-sample | scale-free, $<1$ beats naive |

## Practical issues

- **Hierarchies** (store → region → total): forecasts must add up. Bottom-up, top-down or
  optimal reconciliation (MinT).
- **Intermittent demand** (many zeros): Croston, TSB, or Tweedie / Poisson loss in GBMs.
- **Cold start**: new items borrow from similar items via global models and static features.
- **Regime changes / anomalies** (COVID, outages): flag or clean them, add dummies, weight recent data.
- **Leakage**: features must be available at prediction time (e.g. future promos are known,
  future weather is not, unless you use forecasts of it).
- Censored demand: sales ≠ demand when out of stock.

## Interview questions

- How would you forecast daily demand for 10k products? *Global LightGBM with lags and calendar
  features, hierarchical reconciliation, quantile outputs for inventory, rolling backtest vs
  seasonal naive.*
- Why can't you use k-fold CV? *Temporal dependence leaks future info; use rolling origin.*
- How do you pick between ARIMA and a GBM? *Few short series and need intervals → ETS/ARIMA;
  many series with covariates → global GBM.*
- What's wrong with MAPE? *Undefined at zero, explodes for small actuals, biased to under-forecast.*
- How do you handle multiple seasonalities? *Fourier terms, TBATS, MSTL, or calendar features.*
