---
name: lenis-core
description: Learn, build, or troubleshoot Lenis smooth scrolling from beginner setup through production APIs, configuration, accessibility, performance, and framework integrations.
---

# Lenis Core

Use the official `lenis` package as a lightweight smooth-scroll layer over native browser scrolling. Preserve native semantics, keyboard access, anchor navigation, and reduced-motion behavior; do not replace browser scrolling wholesale.

Start with the smallest working setup and the project's actual framework. When the user is new to Lenis, explain the frame loop and CSS before introducing tuning. For focused integrations, also read the matching skill: `lenis-gsap`, `lenis-react`, `lenis-vue`, or `lenis-snap`.

For a copy-ready beginner path and practical recipes, read [references/recipes.md](references/recipes.md). For the current core options, events, properties, and methods at a glance, read [references/api-map.md](references/api-map.md). Confirm exact signatures against the installed version's types or official docs when implementing.

## Setup and frame loop

- Install `lenis` with the project's package manager and import `Lenis` from `lenis`.
- Include `lenis/dist/lenis.css` unless the project already includes equivalent recommended Lenis styles. Inspect existing CSS before adding duplicate global rules.
- Choose exactly one frame-loop owner: `autoRaf: true`, or a manual loop that calls `lenis.raf(time)` with the timestamp in milliseconds. Avoid running both.
- In a manual loop, retain the request ID and cancel it on teardown. Call `destroy()` when the instance is no longer needed.
- Use a single shared instance for the intended scroll container; don't create competing instances that control the same container.

## API guidance

- Configure `wrapper`, `content`, `orientation`, `gestureOrientation`, `smoothWheel`, `syncTouch`, `lerp` or `duration`/`easing` based on the requested interaction. `lerp` takes precedence over duration/easing; don't suggest tuning both as if both govern the same interpolation.
- Use `scrollTo(target, options)` for programmatic scrolling. Targets may be a pixel value, selector/keyword, or element. Consider `offset` for fixed headers and `immediate` for intentional instant jumps. Follow the current package types for available options.
- Use `on('scroll', callback)` for events. It returns an unsubscribe function; call it during teardown, or use `off(event, callback)` when that better fits the code. Scroll events provide the Lenis instance; use documented properties such as `animatedScroll`, `actualScroll`, `direction`, `velocity`, and `isScrolling` rather than maintaining duplicate state without need.
- `start()` resumes scrolling; `stop()` pauses it; `resize()` recalculates dimensions when `autoResize` is disabled; `destroy()` removes listeners and tears down the instance.
- Use `anchors: true` or an anchor options object when Lenis should handle anchor clicks. Confirm IDs and account for fixed-header offsets.
- For nested scroll regions, prefer targeted `data-lenis-prevent` attributes (or axis-specific variants) / the `prevent` callback when the affected elements are known. `allowNestedScroll` is convenient but checks the DOM during scroll and may cost more.

## Accessibility and diagnostics

- Keep `respectReducedMotion` enabled unless the user explicitly asks otherwise; adapt related motion using the preference exposed by Lenis when appropriate.
- Avoid claiming Lenis replaces native scroll behavior or supports every CSS scroll feature. The project documents limitations including CSS scroll-snap (use `lenis/snap`), iframe wheel input, and device/browser-specific behavior.
- When diagnosing no movement, verify the container is scrollable, recommended CSS is present, and either `autoRaf` or one valid frame loop is active. Check that framework teardown or another library is not stopping/destroying the instance.
- Treat option names and defaults as versioned API. Inspect the project's installed package types or the current official README when exact signatures/defaults matter; do not assume examples from another version apply.

## Work at the right level

- Beginner request: provide a minimal complete example, tell the user where CSS and JavaScript belong, explain how Lenis gets updated each frame, and show how to clean it up.
- Feature request: use the relevant API rather than adding a second scrolling abstraction. Explain only the options that affect the requested behavior.
- Professional integration: inspect framework lifecycle, route transitions, custom scrollers, animation clocks, dynamic content, reduced motion, and teardown; avoid forcing a one-size-fits-all setup.
- If a requested behavior is outside Lenis's supported scope, name the limitation and recommend the supported alternative (for example `lenis/snap` for snapping).

## Official reference

- https://github.com/darkroomengineering/lenis
- https://github.com/darkroomengineering/lenis/blob/main/packages/core/lenis.css
