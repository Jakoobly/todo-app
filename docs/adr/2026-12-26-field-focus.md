# Subtle outline when clicking fields

- **What:** Clicked text fields get a 2px outline in a softer blue (`--focus-soft`) that fades in gently. It is thicker than the normal field border and sits exactly on it.
- **Why:** The strong blue was too aggressive for Jakob. A thin gray line was tried and he did not like it.
- **Keyboard:** Anyone using Tab still sees the strong blue everywhere. `watchTabKey` sets `data-tab-focus` on `html` for this, and the next click removes it.
- **Contrast:** `--focus-soft` keeps at least 3:1 against field and page, in light and dark. It must not get any lighter in light mode.
