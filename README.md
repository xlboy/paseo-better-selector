<div align="center">
  <img src="assets/icon.png" width="96" height="96" alt="Better Selector Icon" />
  <h1>Better Selector for Paseo</h1>
  <p><strong>Hover over any Markdown block or select chat content to copy, quote directly into the composer, or capture 1:1 high-fidelity theme-aware PNG screenshots.</strong></p>
  <p>为 Paseo 打造的智能块级悬停与跨块划词选择器：一键复制、直填引用框、1:1 高保真卡片/代码截图。</p>
</div>

---

## ✨ 预览与特性 (Preview)

### 1. 500ms 块级柔和悬停 & 分舱毛玻璃工具栏 (Block Hover)
鼠标在段落、标题、列表、表格、引用块、代码块或 **GenUI 卡片**上停留满 `500ms`，自动渲染无刺眼边框的柔和块底色，并在右上角浮现分舱胶囊工具栏（左侧 **复制/引用区** `|` 右侧 **截图区**），操作后上方弹出独立状态提示胶囊并在 `1.6s` 后自动淡出：

![Block Hover Preview](assets/preview-hover.png)

### 2. 跨组件大跨度划词悬浮条 (Cross-Block Selection Popup)
支持在同一对话流内跨段落、列表、引用块、代码块自由拖选文字（自动忽略代码块内部附属按钮），松开鼠标即刻弹出居中气泡菜单：

![Selection Popup Preview](assets/preview-selection.png)

### 3. 1:1 高保真 DOM 视觉克隆截图 & 智能展开内部滚动条 (High-Fidelity PNG Screenshot)
采用**离屏 DOM 视觉克隆 + 全量计算样式内联 + SVG `<foreignObject>` 2x 高清光栅化**，无论是普通 Markdown 块还是复杂的 GenUI 卡片（含圆角外框、Tabs、绿色 Callout、彩色 SVG 图标、左右 Flex 同行并排的代码行号），都能 1:1 原样拍入系统剪贴板，并默认自动展开内部纵向滚动条拍全隐藏代码：

![High-Fidelity Screenshot Output](assets/preview-screenshot.png)

---

## 🚀 核心功能一览 (Features)

| 功能模块 | 详细说明 |
| :--- | :--- |
| **🖱️ 500ms 防误触块级悬停** | 鼠标快速划过页面不乱闪；停留满 `500ms` 才浮现柔和块级底色与右上角工具栏，移入工具栏保持激活。 |
| **✂️ 跨块自由划词** | 划词一旦开始立即收起 Hover 浮层；支持跨段落、列表、引用块、代码块选区，提取时自动跳过内部工具按钮。 |
| **💬 一键直填对话框 (Quote)** | 点击「引用」自动定位消息所属面板的 Composer 输入框，将内容转为 `> ` 引用格式追加到草稿末尾并自动将光标移至文末。 |
| **📸 1:1 高保真截图 & 智能滚动展开** | 一键生成 `2x` 高清 PNG 写入剪贴板（可直接 `Cmd + V` 粘贴到飞书、微信、GitHub 或聊天框）。支持**智能展开内部纵向滚动条**（`<= 2400px` 完整展开，超长自动优雅渐隐）或切换为**所见即所得视口模式**。 |
| **🎨 全自动多主题适配** | 实时接入 Paseo `:root` 主题 CSS 变量（`--colors-surface2`、`--colors-foreground`、`--colors-accent` 等），完美适配 **Light**、**Dark** 及 **Catppuccin** 等第三方自定义主题。 |
| **🤝 插件生态 100% 兼容** | 采用轻量 Web DOM 增强架构，不抢占 `TimelineTransformer` / `TimelineRenderer`，与 **Better Paseo**、**GenUI**、**Follow-up** 完美共存。 |

---

## 📦 命令行安装指南 (CLI Installation)

确保你的 Paseo 版本为 `>= 0.19.0`，并且已在配置中开启插件支持（**Settings → Plugins → Enable plugins**）。

### 方式一：通过 GitHub 仓库直接安装（推荐）

在终端运行以下 Paseo CLI 命令即可一键拉取并启用：

```bash
paseo plugin install github:xlboy/paseo-better-selector
```

> 如果你的 `paseo` 命令未加入系统 `PATH`（macOS 桌面端内置路径），可执行：
> ```bash
> /Applications/Paseo.app/Contents/Resources/bin/paseo plugin install github:xlboy/paseo-better-selector
> ```

### 方式二：克隆到本地目录安装（适合二次开发与实时热更新）

```bash
# 1. 克隆仓库到本地
git clone https://github.com/xlboy/paseo-better-selector.git
cd paseo-better-selector

# 2. 安装开发依赖并执行类型检查
npm install --legacy-peer-deps
npm run typecheck

# 3. 以本地目录方式安装到 Paseo
paseo plugin install "$(pwd)" --id better-selector

# 4. 查看运行状态（确认状态为 running）
paseo plugin ls
```

修改源码后，只需运行以下命令即可秒级热重载生效，无需重启 Paseo：

```bash
paseo plugin reload better-selector
```

### 常用插件管理命令

```bash
paseo plugin ls                        # 查看已安装插件列表与运行状态
paseo plugin logs better-selector      # 查看插件运行日志
paseo plugin update better-selector    # 更新通过 GitHub 安装的插件
paseo plugin disable better-selector   # 临时禁用插件
paseo plugin enable better-selector    # 重新启用插件
paseo plugin remove better-selector    # 卸载插件
```

---

## ⚙️ 个性化设置 (Settings)

安装并在 Paseo 弹窗中点击 **「允许」** 后，前往 **Settings → Plugins → Better Selector**：

- **块级悬停 (Block Hover)**：独立开启/关闭 500ms 悬停工具栏，自由勾选 `文本`、`Markdown`、`复制代码`、`引用`、`复制截图` 按钮。
- **划词气泡 (Selection Popup)**：独立开启/关闭划词悬浮条，自由勾选 `文本`、`Markdown`、`引用`、`复制截图` 按钮。
- **截图展开内部纵向滚动区域**：
  - **开启（默认）**：遇到带纵向滚动条的代码块或表格时，自动解开高度限制拍出完整代码（超长内容自动截取前部并做底部渐隐提示）。
  - **关闭**：严格按当前屏幕滚动停留的行、列和视口高度 1:1 原样截取。

---

## 🛠️ 开发与测试 (Development)

```bash
npm run typecheck   # TypeScript 严格类型检查
npm test            # 运行 Markdown 格式化、Composer 定位、Canvas 布局与滚动计划单元测试
```

## 📄 License

MIT

In Settings → Plugins → Better Selector, choose Follow Paseo (Auto), 简体中文, or English. Auto uses Simplified Chinese for Chinese app locales and English otherwise. Changes take effect immediately.
在设置 → 插件 → Better Selector 中，可选择跟随 Paseo（自动）、简体中文或 English。默认跟随应用语言，中文环境显示简体中文，其余环境显示英文，切换即时生效。
