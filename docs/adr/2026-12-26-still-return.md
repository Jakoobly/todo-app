# Going back without a second animation

**What:** After going back or forward in the history, the page is there at once. The selected entry, the title bar and an open sheet do not move again either. Links and buttons, including the one with the arrow, still slide.

**Why:** On phones, the swipe from the edge already slides the page in. The app then played its own animation on top, which looked like a short flicker.

**Notes:** `useStillReturn.ts` ends all animations before the first frame. Browsers can report their own transition (`hasUAVisualTransition`), but not all of them do, so every step in the history is treated the same. The price: the back button of Android and of the browser no longer slides. While a page slides in from the right, `.stage` clips it. Without that, phones zoomed out for a moment, the bar jumped and the scroll position was slightly off.
