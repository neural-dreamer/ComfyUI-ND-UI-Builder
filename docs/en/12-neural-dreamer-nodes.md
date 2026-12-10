# Neural Dreamer Nodes

ComfyUI ND UI Builder works on its own. The companion pack **Neural Dreamer Nodes** adds nodes that have a native widget in the panel. Install version **1.3.1 or newer** from [github.com/neural-dreamer/ComfyUI-NeuralDreamer-Nodes](https://github.com/neural-dreamer/ComfyUI-NeuralDreamer-Nodes).

| Node | Widget in the panel |
|---|---|
| ND Load Images | Images Input |
| ND Load Video | Video Input |
| ND Load Audio | Audio Input |
| ND LoRA Stack, ND LoRA Stack H3 Temporal | LoRA Stack (time settings: Nodes 1.4.0 or newer) |
| ND Show Any As Text | Show Any As Text |
| ND Variant Preview Selector | Variant Preview |
| ND Layout Prompt | Layout Prompt (Nodes 1.6.0 or newer) |
| ND Slider, ND Resolution | Slider, Resolution (as virtual parameters) |

If a widget needs a node that is missing, it shows which pack to install.

## Variant Preview

The **ND Variant Preview Selector** shows a batch of images, lets you pick one and starts an upscale branch with a button. The **Variant Preview** widget brings it into the panel: thumbnails, a switch for several variants, the **Upscale** button, live frames and a before / after compare. It talks to the node through a small public interface (`node.ndApi`), so the node and the panel stay independent.

## Layout Prompt

In the editor, add **Inputs → Layout Prompt**. In **Values**, bind the **ND Layout Prompt node** slot to the node tagged in your workflow or pick it on the canvas. You can use the panel to edit the scene caption, box placement and order, each box's type and caption, text in the image and the color palette. The panel and graph share the layout saved by ComfyUI.

Give a box a short name for the selector. Double-click a box to edit its caption on the canvas. For text boxes, switch to **Text in image** in the inline editor. When a box is selected, **Delete** removes it. **Expand canvas** hides the surrounding controls and keeps on-canvas editing available.

Lock a box to draw over it and select it from the list. Drag rows in the list to change layer order. The menu stays open and highlights the moved box. The scene caption and box fields retain manual heights when reopening ND UI mode. The two text fields share a resize handle. **Clear all** resets the shared layout after confirmation.

Each box has up to five color swatches. Add a white swatch with **+**, click it to open the color picker, or sample a color from the screen with the eyedropper. Right-click a swatch to remove it.

**Show resolution** in the widget settings reveals width and height. Unwired dimensions can then be edited in the panel. Run the workflow to get the actual size of linked dimensions or to display a connected background or import boxes. With **Show background toggle** enabled, the eye button appears as soon as the connected background image is available. It controls the background on this widget's canvas. The node supplies the preview image, pixel boxes and a structured JSON layout prompt.

**Show output format** (on by default) puts a **MOSS-Image / Ideogram 4.6** switch above the editor. It sets the node's `output_mode` setting, which is saved with the workflow. **MOSS-Image** keeps the original JSON prompt (boxes in pixels counted from the canvas center). **Ideogram 4.6** produces an Ideogram caption with boxes as integers from 0 to 1000 counted from the top-left corner. The boxes in the editor are the same in both modes; only the text on the node's `prompt` output changes. The switch is hidden when the bound node has no `output_mode` setting (an older Neural Dreamer Nodes) and is disabled while the setting is driven by a wire.
