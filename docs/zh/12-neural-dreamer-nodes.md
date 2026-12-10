# Neural Dreamer Nodes

ComfyUI ND UI Builder 可单独使用。配套插件 **Neural Dreamer Nodes** 提供在面板中有原生控件的节点。请从 [github.com/neural-dreamer/ComfyUI-NeuralDreamer-Nodes](https://github.com/neural-dreamer/ComfyUI-NeuralDreamer-Nodes) 安装 **1.3.1 或更高版本**。

| 节点 | 面板中的控件 |
|---|---|
| ND Load Images | Images Input |
| ND Load Video | 视频输入 |
| ND Load Audio | 音频输入 |
| ND LoRA Stack、ND LoRA Stack H3 Temporal | LoRA 堆栈（时间设置：Nodes 1.4.0 或更新版本） |
| ND Show Any As Text | Show Any As Text |
| ND Variant Preview Selector | 变体预览 |
| ND Layout Prompt | 布局提示词（Nodes 1.6.0 或更高版本） |
| ND Slider、ND Resolution | 滑块、分辨率（作为虚拟参数） |

如果某个控件需要的节点缺失，它会提示应安装哪个插件。

## 变体预览

**ND Variant Preview Selector** 显示一批图片，让你挑选其中一张，并用按钮启动放大分支。**变体预览**控件把它带入面板：缩略图、多选开关、**Upscale** 按钮、实时画面以及前后对比。它通过一个小型公开接口（`node.ndApi`）与节点通信，因此节点和面板彼此独立。

## 布局提示词

在编辑器中添加 **输入 → 布局提示词**。在 **值** 中，将 **ND Layout Prompt 节点** 插槽绑定到已标记的节点，也可在画布中选择。面板可编辑场景描述、框的位置和顺序、各框的类型及说明、图中文字和调色板。面板和节点图共用 ComfyUI 工作流保存的布局。

为框命名后，该名称会显示在列表中。双击框可直接在画布上编辑说明，文字框还可切换到图中文字。按 **Delete** 删除所选框。**展开画布** 可隐藏周围的控件，同时保留画布内编辑。

锁定框后可在其上绘制，仍可从列表选择该框。拖动列表中的行可调整图层顺序。菜单保持打开并高亮移动后的框。重新打开 ND UI 时会保留手动设置的文本字段高度，文字框的说明和文字共用一个调节手柄。**全部清空** 需确认后才会重置共享布局。

点击 **+** 添加白色色块，点击色块可打开颜色选择器，也可用吸管从屏幕取色。右键点击可删除色块。每个框最多支持五种颜色。

在控件设置中开启 **显示分辨率** 即可显示宽度和高度。没有连线的尺寸可在面板中修改。运行工作流后，控件会采用连线传入的尺寸、显示已连接的背景或导入边界框。开启 **显示背景开关** 后，背景图像到达时会出现眼睛按钮。它可切换此控件画布上的背景显示。节点输出预览图、像素坐标的边界框和结构化的 JSON 布局提示词。

**显示输出格式**（默认开启）会在编辑器上方显示 **MOSS-Image / Ideogram 4.6** 切换。它会修改节点的 `output_mode` 设置，并随工作流保存。**MOSS-Image** 保持原有的 JSON 提示词（以画布中心为原点的像素边界框）。**Ideogram 4.6** 输出 Ideogram caption：边界框为以左上角为原点的 0 到 1000 的整数。编辑器中的边界框在两种模式下相同，只有节点 `prompt` 输出的文本不同。若所绑定的节点没有 `output_mode` 设置（旧版 Neural Dreamer Nodes），切换会隐藏；若该设置由连线驱动，则不可用。
