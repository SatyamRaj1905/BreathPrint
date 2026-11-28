# Accessibility decisions and verification

BreathPrint uses a semantic main region, a skip link, named navigation, native buttons and form controls, explicit input labels, fieldsets and legends. AQI category and provenance appear as text as well as color. Illustrative SVG artwork is hidden from assistive technology; the meaningful facts remain in ordinary text.

The personalization interface uses a native modal dialog with an accessible title and Escape/cancel handling. Action completion uses named checkboxes. Assistant loading/output has a polite live region and busy state; the request button exposes its loading state. Visible focus outlines support keyboard use. Reduced-motion rules remove optional animation/transitions, and responsive layouts support narrow screens without requiring a chart interaction.

These choices are implementation evidence, not a WCAG certification. Source locations are `src/components/navigation.tsx`, `profile-dialog.tsx`, `profile-fields.tsx`, `action-card.tsx`, `assistant-card.tsx`, and the styles under `src/app`.

## Automated checks

```bash
npm run test:e2e
```

The final browser run on 29 November 2026 passed 34 production checks with zero serious/critical axe findings across the tested views. It exercised Chromium desktop and mobile emulation, semantic controls, tablet navigation names, native dialog focus restoration, live matching and empty city-suggestion states, mouse/touch/keyboard city selection, 125% text enlargement, reduced motion and axe checks. Component tests also check accessible names, state transitions and native input behavior. Record the actual final number and severity of axe findings in `JUDGING.md`; an automated pass does not establish screen-reader usability or complete WCAG conformance.

## Manual checklist

Record platform/browser and outcome before submission. Unchecked items remain unverified.

- [ ] Navigate the full journey using Tab, Shift+Tab, Enter, Space and Escape; confirm all visible controls are reachable.
- [ ] Open and close personalization; confirm focus enters the dialog, stays within it, and returns to the launching control.
- [ ] With VoiceOver or another screen reader, read navigation, AQI category/provenance, field errors, action completion and assistant status in a sensible order.
- [ ] Zoom to 200% and 400%; check reflow, readable text, dialog scrolling and absence of clipped controls.
- [ ] Inspect text and control contrast, including muted labels, disabled states and focus indicators.
- [ ] Enable reduced motion and complete the journey.
- [ ] Test browser text-size overrides and a narrow mobile viewport.
- [ ] Apply `dir="rtl"` in a manual layout review; inspect navigation, form labels, icon spacing and numeric AQI/units. The current product copy is English; no translated locale is claimed.
- [ ] Test a slow or unavailable connection; confirm status text explains the fallback and does not depend solely on color.

For health-related decisions, the UI retains source links, avoids precise health-benefit promises, and clearly distinguishes a scenario or user-entered reading from live monitoring. Users should be able to understand the data limitation without opening developer tools.

The second audit added visible-name-matching source links, routine filter counts with native names, focus recovery when filtered rows disappear, a direct AI focus jump, task-first mobile layouts, a live city-suggestion combobox and long-name handling. Automated coverage includes 320px views and modal 200% text bounds; this does not replace actual browser zoom or screen-reader review.

City autocomplete retains input focus while Arrow keys move the active descendant through a bounded listbox. Enter selects without submitting the profile form. Escape first closes suggestions, then can close the dialog; Tab/blur dismiss suggestions without committing typed text. Matching city/state labels and selection status remain available to assistive technology.

The **Ask BreathPrint** chat uses a named native modal dialog with focus entry/restoration, a labeled question field, keyboard sending, quick-question buttons, a polite conversation log and explicit loading/Stop controls. Answers remain plain text with canonically named source links. Closing, clearing or changing profile prevents stale replies from being announced. Desktop/mobile and enlarged-text checks exercise the dialog; manual screen-reader verification remains outstanding.

Visual QA found that a narrow AQI column could split a three-digit value across lines. The score now keeps its digits together while the summary wraps below when needed. A browser regression measures one text line at 320px with 100% and 200% text and checks both document and score bounds. Mobile navigation uses intrinsic item widths with a scrollable navigation region rather than splitting labels into isolated letters.
