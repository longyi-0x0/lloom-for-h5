# lloom-for-h5

在浏览器里对照 lloom 设计稿与真实 React 组件。使用已发布的 `@lonyi/lloom-ui@0.2.0`，可以单独检出运行。

## 启动

需要 Node.js 22.13 或更高版本和 pnpm 10。

```sh
pnpm install --frozen-lockfile
pnpm dev --project examples/react
```

打开终端显示的本地地址，默认是 [127.0.0.1:5173](http://127.0.0.1:5173/)。在「按钮 → 默认 → 实现」中点击「确定」，再切到「禁用」。在「城市选择器 → 展开 → 对照」中选择城市，左侧保留原设计，右侧可操作。窄窗口中两栏上下排列。可复制当前链接以保留所选状态和视图。

打开其他项目时可以指定绝对路径或相对当前目录的路径。

```sh
pnpm dev --project ../my-app --port 5180
```

开发服务器只监听本机。只打开可信项目。扫描范围是指定项目目录中的 `.lloom` 文件，跳过符号链接、版本库、依赖和常见构建目录。相对导入需要在同一项目内。只有带 `@gallery` 的 Region 进入组件目录。

保存、添加或删除设计稿会自动刷新目录，保留仍然有效的组件和状态选择。修改的文件会重新读取，整个目录会重新解析，以更新引用它的设计。点击「重新扫描」可清除源码缓存。文件解析问题显示在「扫描诊断」。

## 接入 React

在 [Button.lloom](examples/react/Button.lloom) 的 Region 上写 `@implementation("react:./Button.tsx#Button")`。冒号后的路径以 `--project` 目录为基准，`#Button` 指模块的命名导出，默认导出写作 `#default`。

在 State 前写 `@args({"children":"确定","disabled":false})`。H5 将对象直接作为 props 传入。没有参数时使用空对象。需要转换参数、提供回调或 Provider 时，可在项目里导出一个预览组件，并用同样的语法引用它。

「实现」和「对照」按需加载指定模块。切换状态会重新挂载组件。iframe 用于隔离样式，项目代码与画廊同源。只运行可信项目。修改 TSX 或 CSS 会重建预览。文件或导出不存在、构建或渲染失败时，仍可查看设计和源码。

当前使用 esbuild、宿主提供的 React 19 和 React DOM，支持 TSX、普通 CSS 及常见图片和字体。其他依赖应在项目中安装。不会加载项目的 Vite 插件或应用入口。

[应用设计稿](docs/gallery.lloom) 复用 UI 包的组件，依赖安装后可用 lloom CLI 检查和渲染。稿中的目录和图表用于演示布局，实际内容由所选项目决定。

## 验证

- `pnpm test` 检查文件扫描、导入、异常隔离、示例绑定和 Vite 目录接口。
- `pnpm exec playwright-core install chromium` 安装测试浏览器，随后用 `pnpm test:browser` 验证交互、热更新、浮层、窄屏和错误恢复。
- `pnpm build` 运行类型检查并构建画廊与预览页。生成的 `dist` 仍需目录和运行时接口，本地浏览使用 `pnpm dev`。
