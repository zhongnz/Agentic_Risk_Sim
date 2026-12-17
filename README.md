# Agentic Risk Sim

A browser-based visual laboratory for exploring failure propagation and controls in hypothetical autonomous-agent networks.

**Scope:** educational and research toy model. No live LLMs, agent frameworks, API keys, backend, or actual transactions.

## Run locally

Requires Python 3 for a static server (or any equivalent web server). From the repository:

```bash
python -m http.server 8000
```

Open http://localhost:8000 in a modern browser. The application is served as native JavaScript modules, so opening index.html via file:// is not recommended.

## First walkthrough

1. Load the Financial research template (default).
2. Select a component or connection to edit its properties.
3. Set the initial failure and random seed.
4. Run the simulation and step through the event history.
5. Compare controls using paired Monte Carlo trials.
6. Add nodes and use Connect to create directed edges. Drag nodes to arrange them.
7. Export or import a model as JSON. The current model also persists locally in the browser.

## Model assumptions

Each edge has an independent transmission probability. Conditional on a forced initial fault, a failed node attempts each outgoing edge once. Each node has a single independently sampled control gate per trial; a successful gate blocks all incoming failure propagation. The origin is already failed and its control is bypassed. Failed nodes do not recover. Cycles terminate because nodes transmit only when first failed.

A run fails at system level if any business-outcome node fails. Loss is the sum of user-assigned amounts at failed outcome nodes. Controls have no simulated cost in this release. No outcome nodes means outcome risk and loss are undefined in the UI. Component types are descriptive, not different behavioural models.

The paired estimator uses the same seed and stable edge/control identifiers in both configurations. Probabilities are conditional on the selected initial fault. They are not empirical estimates of actual agent failures, nor financial forecasts.

## Tests

Run the dependency-free engine checks with Node.js:

```bash
node engine.test.mjs
```

## Files

- index.html / style.css / app.mjs — static visual editor and playback.
- engine.mjs — pure simulation, paired Monte Carlo and model validation.
- engine.test.mjs — deterministic edge cases and regression checks.

## Hosting

Enable GitHub Pages under Settings → Pages, select Deploy from a branch, main, / (root). The app uses relative asset paths. Deployment itself must be enabled separately.

## Next steps

Improve graph layout and accessibility; add independent spontaneous failures, multiple simultaneous origins, explicit aggregation rules, recovery dynamics and calibrated scenarios only when justified. No licence is assigned yet; confirm licensing and institutional requirements before reuse or redistribution.
