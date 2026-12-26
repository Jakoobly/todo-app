# Smooth transition for switches

- **What:** The light field in `Segmented` is a single element and glides to the new selection. This applies wherever the component is used. Weekdays and the icon picker cross-fade their color.
- **Light and dark:** The color values are registered as colors with `@property` and fade together on `:root`. Add new colors there and in the `transition`.
- **Separate color `selected`:** In the dark sheet, field and background had the same color, so the selection was hardly visible.
- **Why:** Jakob's request that the app should feel high-quality. CSS only, no animation package. Same curve as the `Sheet`.
- **Note:** All fields of a switch have the same width. With `prefers-reduced-motion`, everything switches without animation.
