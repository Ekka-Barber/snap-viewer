---
name: SnapViewer
description: A dark, phone-first gallery for public Snapchat stories and individual downloads.
colors:
  gold: "#ffde72"
  gold-hover: "#ffe896"
  gold-pressed: "#edc857"
  ink: "#201e15"
  charcoal: "#191919"
  field: "#30302e"
  player: "#141413"
  frame: "#000000"
  warm-white: "#fafaf5"
  quiet: "#c5c5bc"
  placeholder: "#bfbfb8"
  alert: "#ffb6a5"
  upcoming: "#53534c"
  seen: "#d0d0c8"
typography:
  brand: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1.5625rem", fontWeight: 785, lineHeight: 1.25, letterSpacing: "-.03em"}
  heading: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "2.375rem", fontWeight: 735, lineHeight: 1.14, letterSpacing: "-.035em"}
  profile: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1.25rem", fontWeight: 700, lineHeight: 1.25, letterSpacing: "-.02em"}
  guidance: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1rem", fontWeight: 400, lineHeight: 1.55}
  action: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1.0625rem", fontWeight: 720, lineHeight: 1.5}
  compact-action: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1rem", fontWeight: 720, lineHeight: 1.5}
  disclosure: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: "1rem", fontWeight: 555, lineHeight: 1.5}
  duration: {fontFamily: "Geist Variable, system-ui, sans-serif", fontSize: ".8125rem", fontWeight: 620, lineHeight: 1.5}
rounded:
  radius: ".875rem"
  thumbnail: ".45rem"
  dialog: "1.25rem"
  segment: "3px"
spacing:
  gutter: "1.5rem"
  gutter-narrow: "1rem"
  search-gap: ".75rem"
  gallery-gap: ".25rem"
  compact-gap: ".625rem"
components:
  search-field: {backgroundColor: "{colors.field}", textColor: "{colors.warm-white}", rounded: "{rounded.radius}", padding: "0 .5rem 0 1.125rem"}
  search: {backgroundColor: "{colors.gold}", textColor: "{colors.ink}", rounded: "{rounded.radius}", typography: "{typography.action}"}
  search-hover: {backgroundColor: "{colors.gold-hover}"}
  search-pressed: {backgroundColor: "{colors.gold-pressed}"}
  compact-search: {backgroundColor: "{colors.gold}", textColor: "{colors.ink}", rounded: "{rounded.radius}", typography: "{typography.compact-action}"}
  save: {backgroundColor: "{colors.gold}", textColor: "{colors.ink}", rounded: "{rounded.radius}", typography: "{typography.compact-action}", padding: "0 .5rem"}
  library: {textColor: "{colors.warm-white}", typography: "{typography.disclosure}"}
  bookmark: {textColor: "{colors.warm-white}"}
  bookmark-pressed: {textColor: "{colors.gold}"}
  position: {backgroundColor: "{colors.upcoming}", rounded: "{rounded.segment}", height: "3px"}
  position-seen: {backgroundColor: "{colors.seen}"}
  position-current: {backgroundColor: "{colors.gold}"}
  brand: {textColor: "{colors.warm-white}", typography: "{typography.brand}"}
---

# Design System: SnapViewer

## Overview

**Creative North Star: "A pocket photo album"**

SnapViewer opens with a single prompt, “Find a story.” The small stack of yellow frames beside the name fans out when the search field takes focus.

Once a profile opens, the photographs take up the width of the screen. In playback, a strip of short marks keeps your place and the download button stays within reach as you move between snaps.

**Key Characteristics:**

- Warm white text on charcoal.
- One yellow action in the foreground.
- Close-set portrait previews and an uncropped player.

## Colors

### Primary

Butter yellow (`gold`) marks Search, Save snap, the frame symbol, keyboard focus and selected states. The button label uses dark `ink`. Hover lightens the fill and pressing deepens it.

**The One Action Rule.** Give the filled yellow button to the main task in the active view. Keep navigation and bookmark controls bare.

### Neutral

Use `charcoal` for the page, `field` for the input and pending previews, `player` for playback controls and `frame` for letterboxing. Set names in `warm-white`, explanatory text in `quiet` and field hints in `placeholder`. The strip distinguishes `seen` from `upcoming` with a lighter tone. Reserve the peach `alert` color for errors and invalid outlines.

## Typography

Geist Variable carries the entire interface. Its weight changes distinguish the name, task, controls and supporting copy. Durations and playback counts use tabular figures.

### Hierarchy

- **Brand and heading.** The wordmark shrinks to 1.25rem in results. The home heading grows to 3rem at 640px.
- **Profile.** A compact title sits above a .875rem handle and count. In the player, the handle takes the lead at .9375rem and weight 650.
- **Guidance.** Limit the introduction to 21rem on a phone. At 640px it grows to 1.125rem within 26rem.
- **Actions and details.** Compact actions retain the weight of Search. Disclosure labels are lighter, with expanded copy at .90625rem and 1.6 line height.

## Layout

Center the home column within 34rem and align its contents to the left. Keep the library near the bottom with flexible space after the form. Below 360px use the narrow gutter. At heights up to 685px shorten the home controls to a 3.25rem minimum.

Results use up to 64rem. Three portrait columns run within .375rem of each phone edge. At 640px the grid returns to the page gutters, uses the compact gap and gains a fourth column. At 900px it gains two more columns and the search form sits beside the brand.

## Elevation & Depth

Surface color separates controls without shadows. The modal dims the surrounding gallery with `rgb(5 5 4 / .94)`. A fade to 85% black at the foot of a video preview keeps its white duration legible.

**The Whole Frame Rule.** Fill the preview with a crop. Fit the complete snap inside the black playback area.

## Shapes

Search, its input and Save snap share the same rounded corners. Previews use a tighter curve below 640px and the control radius above it. Avatars are circular. Only the inset player has rounded corners.

## Components

- **Search.** Stack the field and button with equal minimum heights of 3.6875rem. Show a clear action when text is present. On invalid submission, return focus to the field and explain the error below it.
- **Compact search.** Pair a flexible field with a 3rem minimum button. At 480px and below show the magnifier while keeping the Search label accessible.
- **Library.** Use native disclosures with 54px minimum rows. Rotate the trailing chevron when open and align the expanded text with the label.
- **Profile.** A filled gold bookmark indicates a saved name. Disable refresh during a request. Keep the empty story message separate from errors that offer a retry.
- **Player.** Use the available height and respect safe areas. At 640px wide and 560px high or larger, center a dialog up to 31rem wide and the smaller of 95dvh and 62rem tall. In landscape up to 559px high, move controls to the left and hide the avatar and strip.
- **Position.** Use one segment per snap through 36 snaps, then a continuous fill. Keep the numeric position in the header.
- **Save snap.** Center the action between the previous and next controls in portrait. Disable it while saving or when media fails. Show “Save started” when the download begins.

## Do's and Don'ts

### Do:

- **Do** keep controls at least 44px across and player footer targets at least 48px across.
- **Do** use a 2px gold focus outline and inset it on previews to keep it visible.
- **Do** honor reduced motion by disabling transitions and animations.

### Don't:

- **Don't** crop a snap in playback or place the save button over the media.
- **Don't** hide the current snap number when the position strip disappears.
