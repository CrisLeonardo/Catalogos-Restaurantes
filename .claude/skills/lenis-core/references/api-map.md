# Lenis Core API Map

This is a practical map, not a frozen copy of the full API. Defaults and availability can change; the installed package's TypeScript declarations and the official README are authoritative for a project.

## Constructor options

| Concern | Options | Current documented defaults / guidance |
|---|---|---|
| Scroll elements | `wrapper`, `content`, `eventsTarget` | `window`, `document.documentElement`, and the wrapper respectively. Custom wrappers need a real scrollable layout. |
| Input | `smoothWheel`, `syncTouch`, `syncTouchLerp`, `touchInertiaExponent`, `touchMultiplier`, `wheelMultiplier` | Wheel smoothing on; touch sync off; touch sync lerp `0.075`; inertia exponent `1.7`; multipliers `1`. Tune only for a clear interaction need. |
| Motion | `lerp`, `duration`, `easing` | `lerp: 0.1`; duration/easing are alternatives for smoothing because lerp takes precedence. Duration uses seconds. |
| Axes/looping | `orientation`, `gestureOrientation`, `infinite` | Vertical, vertical gestures, not infinite. Infinite touch requires `syncTouch: true`. |
| Sizing | `autoResize`, `naiveDimensions` | Auto resize on; naive dimensions off and documented as potentially costly. If auto resize is disabled, call `resize()` when dimensions change. |
| Nested scroll | `prevent`, `allowNestedScroll`, `overscroll` | Predicate undefined; nested auto-detection off; overscroll on. Prefer targeted prevent attributes for known nested panes. |
| Runtime | `autoRaf`, `autoToggle`, `stopInertiaOnNavigate` | Auto RAF off; auto toggle off; stop inertia on navigation off. `autoToggle` requires the recommended CSS and modern browser support. |
| Navigation/accessibility | `anchors`, `respectReducedMotion` | Anchors off; reduced motion respected. Keep reduced-motion support unless there is a concrete reason not to. |

Other core options can appear in version-specific types. Do not invent a default or silently use deprecated/experimental settings; check the local package before adopting them.

## `scrollTo(target, options)`

Target: number (pixels), string (selector or keywords such as `top`, `bottom`, `start`, `end`), or an element.

Useful options include `offset`, `immediate`, `lock`, `duration`, `easing`, `lerp`, `onStart`, `onComplete`, `force`, `programmatic`, and `userData`. Confirm the current `ScrollToOptions` type; options and defaults may depend on Lenis version. Use `offset` for fixed headers. Use `force` only when a deliberate programmatic scroll must happen while stopped.

`anchors` accepts `true` or scroll options and can reuse offset/scroll settings for anchor navigation.

## Events

- `on('scroll', callback)` callback argument: the Lenis instance.
- `on('virtual-scroll', callback)` callback argument: `{ deltaX, deltaY, event }`.
- `on` returns an unsubscribe function. `off(event, callback)` is also available.
- Unsubscribe listeners you add before destroying or replacing an instance.

## State to read

Commonly useful: `scroll`, `animatedScroll`, `actualScroll`, `targetScroll`, `progress`, `limit`, `direction`, `velocity`, `lastVelocity`, `isScrolling`, `isStopped`, `isLocked`, `isHorizontal`, and `prefersReducedMotion`. Check the local types for exact semantics. Prefer computed Lenis state over duplicating it from raw DOM scroll events.

## Methods

| Method | Purpose |
|---|---|
| `raf(time)` | Advance Lenis by a requestAnimationFrame timestamp in milliseconds. |
| `scrollTo(target, options)` | Scroll to a coordinate, selector/keyword, or element. |
| `start()` / `stop()` | Resume or pause Lenis scrolling. |
| `resize()` | Recalculate scroll dimensions when needed, especially with `autoResize: false`. |
| `on()` / `off()` | Add/remove supported event listeners. `on` returns an unsubscriber. |
| `destroy()` | Remove listeners and tear down the instance. |

`lenis/snap` is a separate package export and is required for snapping; core does not implement CSS scroll-snap. See the `lenis-snap` skill and its official package README.
