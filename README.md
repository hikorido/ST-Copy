# ST-Copy · 快捷去标签复制

在每条非系统消息下方添加复制按钮。点击「复制」会去掉配置的标签及其中的内容（默认 `thinking`、`think`、`choice`）。点击齿轮，在设置里勾选或取消「复制时去掉草稿注释」，然后保存。该选项默认开启，升级时沿用已有标签和空行设置，无需手动添加 `draft`。开启时，普通点击「复制」会去掉以 `draft:` 开头的完整 HTML 注释；关闭时，普通点击会保留草稿注释，同时仍按设置过滤标签和处理空行。刷新后保留开关状态。点击齿轮可调整过滤标签、空行处理和独立的「原文」按钮。

## 从旧版切换

在酒馆助手的脚本库中编辑已有的「快捷去标签复制」，把脚本内容全部替换为下面一行，保存后刷新酒馆页面。这样可沿用当前脚本条目和启用范围。

```js
import 'https://cdn.jsdelivr.net/gh/hikorido/ST-Copy@main/index.js';
```

在同一浏览器、同一酒馆地址使用时，原有设置会继续从 `th_clean_floor_copy_v1` 读取。只启用一份脚本，以免重复运行。

## 首次安装

1. 下载 [ST-Copy.json](https://github.com/hikorido/ST-Copy/raw/refs/heads/main/ST-Copy.json)。
2. 在酒馆助手的脚本库中导入该文件。如果希望所有聊天都能使用，请选择全局脚本库。
3. 启用「快捷去标签复制」，刷新酒馆页面，在普通消息下方点击「复制」。

导入文件保留了原脚本名称和 ID。不同版本的酒馆助手可能会以不同方式处理已有条目，已安装用户请优先使用上面的编辑方式。

## 发布更新

将修改提交到 `main` 分支的 [index.js](./index.js)。用户下次刷新酒馆时，脚本会从 jsDelivr 加载该分支的版本，无需重新导入 JSON。分支链接有 CDN 缓存，提交后可能要过一段时间才会看到更新。加载脚本需要能访问 jsDelivr。

[酒馆助手脚本库文档](https://n0vi028.github.io/JS-Slash-Runner-Doc/guide/基本用法/脚本库.html) · [jsDelivr 缓存说明](https://www.jsdelivr.com/documentation#id-caching)
