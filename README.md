# Sahm Food — Smart Order Workspace

A frontend architecture prototype for a browser-based restaurant POS that combines live order operations, asynchronous AI assistance, kitchen telemetry, high-volume menu search, and offline-safe actions.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
npm start
```

Open `http://localhost:4200`. Production build and tests:

```bash
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
```

No environment secrets are required. The mock backend runs in the browser. A production deployment would supply API/WebSocket URLs through Angular environment providers.

## Architecture

```text
src/app/
├── core/
│   ├── models.ts                 # Typed domain contracts and state machines
│   ├── mock-data.ts              # Orders and a 400+ item search corpus
│   ├── mock-backend.service.ts   # Latency, failures, streaming and command simulation
│   ├── live-order-events.service.ts # Random incoming orders and versioned updates
│   ├── connectivity.service.ts   # Browser/simulated connectivity signal
│   ├── order.store.ts            # Normalized entities, selectors, optimistic queue
│   └── search.store.ts           # Debounce, filtering, keyboard focus, recent history
├── features/workspace/
│   ├── workspace.component.*     # Lazy composition shell and top-level filtering
│   └── components/
│       ├── product-search.*      # Search interaction and keyboard ownership
│       ├── order-card.*          # Per-order presentation boundary
│       ├── ai-recommendation.*   # AI state rendering and controls
│       ├── order-status-control.*# Optimistic mutation controls
│       └── kitchen-monitor.*     # Reactive station telemetry
├── app.routes.ts                 # Feature lazy-loading boundary
└── app.config.ts
```

The dependency direction is `feature UI → store/facade → typed backend contract`. Components express user intent and render selectors; status transitions, persistence, retry behavior, and live-event reconciliation remain outside the component.

The workspace owns feature composition only. Focused `OnPush` children receive typed order inputs and delegate commands to stores, allowing order, AI, status, search, and kitchen behavior to be tested and evolved independently. The feature stylesheet is intentionally shared at the lazy route boundary to preserve the dashboard design across these presentation components.

## State management choice

Angular Signals hold synchronous client state and fine-grained computed selectors. RxJS models time and concurrency: debounced input, simulated server latency, cancellable AI streams, errors, and retry. This avoids a global action/reducer framework for a prototype while retaining a clean migration path: store methods are already commands and computed values are selectors.

Trade-offs:

- Signals are concise and work naturally with `OnPush`, but this hand-built store does not provide NgRx DevTools, action history, or effects conventions.
- Normalized order entities preserve object identity for unaffected records and make targeted patches cheap.
- For hundreds of branches and a larger team, the same domain boundary could move to NgRx Signal Store or NgRx without changing presentation contracts.

## Behavior demonstrated

- Live order filtering, randomly generated incoming orders, and immutable versioned status transitions across the full workflow.
- Simulated telemetry every seven seconds adjusts kitchen load and station utilization.
- Order priority is derived only from age: normal for under 10 minutes, high from 10–19 minutes, and urgent from 20 minutes onward. A 30-second clock promotes orders without coupling priority to kitchen load.
- AI requests show idle, loading, token streaming, success, failure, and retry states. A new request cancels the prior stream for that order.
- AI requests are isolated per order and carry request identities. Users can cancel or replace active streams; late chunks are ignored, silent responses time out, and transient failures retry twice with exponential backoff.
- Product search uses a 180 ms debounce, category predicates, capped rendering, highlighted matches, wrapping arrow-key navigation, Enter/Escape behavior, and persisted recent searches.
- Status commands update optimistically. When offline, idempotency keys and semantic duplicate checks prevent repeated commands; pending operations persist in `localStorage` and retry after reconnection.
- Online status changes expose per-order pending state, block duplicate clicks, roll back safely on failure, and can be retried without allowing stale callbacks to overwrite newer live events.
- Empty, loading, degraded, disconnected, and error states are visible without blocking the main workflow.
- The new-order dialog supports customer/channel entry, quick product adds, quantity changes, validation, totals, and real order creation. Menu search also adds products directly to the active draft.
- Channel and priority filters compose with status filtering, order cards open an accessible detail drawer, and live-region toasts announce successful and failed UI actions.
- Initial skeletons prevent layout jumps while the workspace hydrates, and a centralized Angular error handler reports unexpected UI failures without discarding local state.

## Performance and resilience

- `ChangeDetectionStrategy.OnPush` plus Signals limits change detection work.
- Normalized entities and immutable targeted updates keep stable references.
- Lazy-loaded standalone feature keeps the initial route boundary explicit.
- Search limits DOM results instead of rendering the entire dataset; production could add CDK virtual scroll for long browse lists.
- AI streams are scoped per order and cancelled with `takeUntil`, preventing stale responses and subscription leaks.
- Offline operations use unique operation IDs, persistent recovery, bounded retry, and removal only after acknowledgement.
- Reconnection drains commands sequentially with exponential backoff. A failed batch stops in place, retains attempt metadata, and exposes manual retry instead of entering an automatic retry loop.
- The mock server records processed operation IDs, so repeated delivery returns the original acknowledgement without applying a command twice.
- Angular event coalescing is enabled globally.

## Testing

The Jasmine tests cover:

- debouncing, category filtering, keyboard wraparound, and recent-search persistence;
- optimistic order transitions and backend dispatch;
- offline queue creation, reconnection, retry pipeline, and drain behavior;
- AI streaming completion and failure state transitions;
- root component/router behavior.
- component delegation for AI, status controls, search, dialogs, drawers, and keyboard behavior;
- an integrated workspace render from skeleton hydration through accessible order cards and modal opening;
- new-order validation, cart submission, composed filters, toast lifetime, and ARIA dialog semantics.

Generate a local HTML coverage report with `npm run test:coverage`; output is written to `coverage/` and remains git-ignored.

## Assumptions and limitations

- Currency is shown in USD for demonstration; production formatting would be branch-configured.
- Authentication, permissions, payment capture, printers, and real ticket creation are outside the requested frontend prototype.
- The local mock intentionally uses probabilistic sync failures. AI order `#1053` deterministically fails on its first request so retry can be evaluated.
- This browser-only queue is suitable for demonstrating recovery. Production should use IndexedDB, server-side idempotency enforcement, conflict/version resolution, observability, and background sync.
- The live event simulation produces random orders and versioned updates alongside kitchen telemetry. A real implementation would use a WebSocket adapter with polling fallback and visibility-aware reconnect backoff.

## Future improvements

- Extract backend interfaces and add REST/WebSocket adapters selected by environment providers.
- Add CDK virtual scrolling and a command palette for the complete menu.
- Introduce role-based routes for kitchen and support teams.
- Add Playwright integration tests for reconnect and critical order flows.
- Add server conflict UI, queue inspection, OpenTelemetry traces, and accessible toast announcements.
