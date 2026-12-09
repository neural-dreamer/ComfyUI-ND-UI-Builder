# Changelog

## 1.3.0

- Save named themes in the workflow. Presets capture the palette, kit, shadows, borders, page and node backgrounds, and the top bar appearance.
- Find Theme switcher in Layout. It shows the built-in and saved themes enabled in its inspector. Changing a theme refreshes the open panel and saves the choice with the workflow.
- Added Title to the top bar with configurable text, width, font size, colour, glow, shadow, text alignment, and independent block placement.
- Text block now supports a custom colour for regular and bold text.
- Slider dragging blocks text selection and recovers when pointer capture is interrupted.

## 1.2.0

- The top bar Run widget combines Generate and Queue. Set the batch count, interrupt the active job, inspect running and pending prompt IDs, and clear pending jobs. The busy spinner stays round, the status shows the waiting count, and pressing Run keeps the toolbar scrollbar hidden. Configure the widget width, Run button width, and all five gaps in pixels before scaling.
- Space controls the foreground ND UI video player. Reference prompts switch between the graph and panel. The graph Live Preview listens only to its connected active bridge and pauses offscreen playback. It retains the last frame across viewport crossings, caches decoded video frames for classic LiteGraph and uses a persistent surface with Vue Nodes. The LIVE badge sits at top left, audio and visibility controls sit at top right, and progress appears along the bottom.
- H3 Reference Prompt adds reference completion, highlights and preview cards. Existing bound prompts gain the same behavior.
- Live viewers can receive frames before their page opens. Divider supports explicit orientation and automatic orientation for older layouts.
- First-frame previews slice the video latent before decoding. The new **fast steps + final clip** mode uses a lightweight single-frame colour projection during sampling and the configured decoder and optional audio on the last step. The graph Live Preview node requests suppression of duplicate ComfyUI previews while watching a bridge.
