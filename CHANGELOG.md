# Changelog

## 1.5.0

### Added

- Run to node can select a target inside a subgraph by name or execution path. Missing or ambiguous targets stop the run. Upstream dependencies can still load models.
- Node Embed now includes a structured editor for CreateBoundingBoxes, BuildJsonPromptIdeogram and SaveImageAdvanced. A directly connected LoadImage updates the background. Format-specific settings retain compatible values during the editing session.

### Changed

- Top bar scale now applies to the entire ND UI bar, including page tabs and the Project button. UI Scale controls page content. Pages automatically clear the bar without rewriting saved widget positions.

### Fixed

- Enabled ND UI Live Preview nodes now request frames even when offscreen at queue time. Moving back to them no longer requires reconnecting the live pin.
- Switching workflow tabs refreshes the active panel. The editor prevents saving a panel into another workflow.
- Audio and video inputs follow the available height. Waveforms redraw after resizing and share pending decode work.
- Fixed gradient edges on Neon buttons.

## 1.4.2

- Fixed drag and drop in the **Variant Preview** widget. Drag a finished image from the main preview or a thumbnail into **Images Input** or **Simple Load Image**. Dropping copies the original image into the target input. The main preview shows a zoom cursor on hover and switches to a grabbing cursor when a drag starts.
- Dropping an ND preview outside an image input cancels the drag. Hold **Alt** (**Option** on Mac) when releasing to open an embedded workflow or add the image to the graph.

## 1.4.1

- **Layout Prompt** shows an **Output format** switch (**MOSS-Image** / **Ideogram 4.6**) above the editor when the bound ND Layout Prompt node has the `output_mode` setting. It writes the node's own setting, so the choice is saved with the workflow and stays in sync with the graph. The editor's boxes are the same in both modes (only the node's `prompt` text changes). The switch is hidden for older nodes, disabled while the setting is wired, and can be turned off with **Show output format**.

## 1.4.0

- Added **Layout Prompt** under Inputs for the **ND Layout Prompt** node in Neural Dreamer Nodes 1.6.0. Draw, move, resize and reorder boxes and edit their captions, types, text and palettes. The graph and panel share the layout saved in the workflow.
- Name boxes, edit their captions and text on the canvas, and delete the selected box with **Delete**. Expand the canvas to hide the surrounding controls. The optional background toggle appears when an image is available.
- Lock boxes and drag their rows to reorder layers. The selector stays open after a drop. Manual text heights persist across ND UI sessions, and the two text box fields share a resize handle. The centered **Clear all** control resets the shared layout after a confirmation that expires on its own.
- The editor follows the panel theme, uses the ND UI dropdown, and offers palette swatches with a color picker, a screen eyedropper and right-click removal.
- Turn on **Show resolution** to edit unwired dimensions from the panel. The fields are hidden by default. On execution, the canvas follows linked dimensions and shows the connected background image and imported boxes.
- In **Text Output**, hovering over the text area reveals the translucent **Copy** button. Hover over the button or focus it with the keyboard for a solid theme accent.
- **Theme switcher** uses the same themed menu as **Dropdown**, including keyboard navigation and search in longer lists.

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
