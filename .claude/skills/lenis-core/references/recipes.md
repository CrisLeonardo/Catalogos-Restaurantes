# Lenis Core Recipes

These examples target the current `lenis` package. Check the installed version's types before relying on newer options. In a framework, put construction and teardown in that framework's client lifecycle instead of running this top-level browser code during server rendering.

## 1. Beginner setup (manual RAF)

```js
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

const lenis = new Lenis()
let rafId

function raf(time) {
  lenis.raf(time) // requestAnimationFrame timestamps are milliseconds
  rafId = requestAnimationFrame(raf)
}

rafId = requestAnimationFrame(raf)

// When the page/app is torn down:
cancelAnimationFrame(rafId)
lenis.destroy()
```

`autoRaf: true` is an equally valid beginner setup when the application does not need to own the animation clock. In that case omit the manual RAF loop. Never run both for one instance.

## 2. Scroll to a section

```js
lenis.scrollTo('#contact', {
  offset: -80, // compensate for a fixed header
  onComplete: () => console.log('Arrived'),
})
```

Targets can be a pixel number, selector/keyword, or element. A negative offset scrolls above the target. Use `anchors: true` (or an options object) to have Lenis handle anchor clicks; ensure the destination ID exists and works as a native link too.

## 3. Observe and unsubscribe

```js
const unsubscribe = lenis.on('scroll', (instance) => {
  console.log(instance.scroll, instance.progress, instance.velocity)
})

// On teardown:
unsubscribe()
```

The `scroll` callback receives the Lenis instance. `virtual-scroll` receives `{ deltaX, deltaY, event }`; use it only when raw wheel/touch input is needed. `on` returns an unsubscribe function; `off(event, callback)` is also available.

## 4. Nested scroll areas

For a known modal or panel, mark the actual scrollable region:

```html
<div class="modal-body" data-lenis-prevent>
  <!-- long modal content -->
</div>
```

Use `data-lenis-prevent-wheel`, `data-lenis-prevent-touch`, `data-lenis-prevent-vertical`, or `data-lenis-prevent-horizontal` when only one input type or axis should bypass smoothing. The JS alternative is `prevent: (node) => node.classList.contains('modal-body')`. `allowNestedScroll: true` is convenient when regions are dynamic, but it inspects the DOM path during input handling and may cost more.

## 5. Custom scroll wrapper

```js
const wrapper = document.querySelector('.scroll-container')
const content = wrapper?.querySelector('.scroll-content')

const lenis = new Lenis({
  wrapper,
  content,
  eventsTarget: wrapper,
})
```

The wrapper is the scrolling viewport; content is the element whose dimensions Lenis measures. Ensure CSS makes the wrapper scrollable and the content contains the full scrollable area. Use the same instance and wrapper when wiring ScrollTrigger or another observer.

## 6. Motion and input options

- Keep `respectReducedMotion` enabled (default). When the OS requests reduced motion, Lenis removes smoothing and makes programmatic scrolls immediate while keeping its scroll updates running. Adapt decorative motion too; do not assume the user only wants Lenis changed.
- `lerp` controls smoothing intensity and takes precedence over `duration`/`easing`. Prefer one model when tuning. `duration` is seconds.
- `smoothWheel` controls wheel smoothing; `syncTouch` enables touch synchronization but can have device-specific caveats. Do not change multipliers to mask an incorrectly configured wrapper.
- `orientation` selects vertical or horizontal scrolling; `gestureOrientation` controls recognized gesture axes. Horizontal mode still needs a layout that produces horizontal overflow.
- `virtualScroll(data)` can alter `deltaX`/`deltaY` or return `false` to bypass smoothing for an event. Keep transformations small and intentional, and test mouse, touch, trackpad, and keyboard separately.
- `infinite: true` enables looping scroll behavior; touch use requires `syncTouch: true` per the README. Confirm that looping is desired and provide sensible navigation/position cues.

## Troubleshoot in order

1. Verify the page or chosen wrapper is natively scrollable and content exceeds its viewport.
2. Confirm `lenis/dist/lenis.css` (or equivalent official styles) is loaded.
3. Confirm exactly one update loop is active: `autoRaf` or manual RAF or a framework/ticker owner.
4. Check the timestamp passed to `raf` is milliseconds; GSAP's ticker is seconds and needs `time * 1000`.
5. Check `stop()` has not been called, `prevent` is not matching the target, and nested-scroll markers are on the intended element.
6. Inspect custom `wrapper`/`content`, route remounts, and any other code changing `overflow` or scroll position.
7. Reproduce without Lenis to distinguish native layout/scroll issues from Lenis integration issues.

Official docs: https://github.com/darkroomengineering/lenis
