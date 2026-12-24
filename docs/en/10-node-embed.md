# Node Embed

Some nodes have an interface of their own: a preview, a mask editor, a canvas, a custom widget. **Node Embed** shows that interface inside the panel, so you do not have to go back to the graph.

## Use

1. Add the **Node Embed** widget (group *Inputs*).
2. Bind its slot to the node.
3. The widget shows the live interface of the node. Edits you make in the panel are written into the node.

## Editing node values

Set **Part** to **Bounding Boxes / Style / Palette / Format**. For `CreateBoundingBoxes`, drag a box or enter its coordinates. Connect `LoadImage` directly to see the source image behind the boxes. For `BuildJsonPromptIdeogram`, edit the style and palette. For `SaveImageAdvanced`, switch formats to see their options. Switching back restores compatible values during the session. Linked inputs are read-only.

## Look

*Recolour to the theme* repaints the grey or dark native interface of the node in the colours of the current theme. It works with the translucent Frost and Glass themes too.

## Limits

- The native view shows widgets drawn inside the node. It cannot display external panels from other extensions.
- Some nodes size themselves; resize the widget on the page to give them room.
- The embedded interface is the real one: a node that is slow or heavy stays slow in the panel.
