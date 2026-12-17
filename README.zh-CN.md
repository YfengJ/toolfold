# <img src="src/web/logo.svg" width="36" alt=""> ToolFold

**把 AI 写的一次性脚本，变成下次还能用的工具。** 一份 JavaScript 可以生成双击就能用的离线网页，也能在终端批处理，或交给 Codex 和 Claude Code 调用。

[打开中文工作台](https://yfengj.github.io/toolfold/#zh) · [下载离线版](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.html) · [下载创作技能](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold-skill.zip) · [English](README.md)

[![用 ToolFold 提取一个模块的翻译，离线改字，再用同一个工具合并。](docs/demo-zh.gif)](https://yfengj.github.io/toolfold/start/zh.html)

[跟着动图试一次](https://yfengj.github.io/toolfold/start/zh.html) · [下载离线示例包](https://yfengj.github.io/toolfold/start/toolfold-starter.zip) · [校验值](https://yfengj.github.io/toolfold/start/SHA256SUMS)

解压后双击 **zh.html**，可以断网试翻译交接和 AI 评测对比。包里有完整的虚构样例、工具箱、工作台和运行器。只在终端和 AI 客户端里使用时需要 Node.js。

## 先试一次翻译交接

项目有 15 种语言，所有文案都在一份 JSON 总表里。这次只想请同事校对编辑器模块的 37 条中文，需要把原文和旧译文一并给他。下个版本，还要重复这件事。

1. 打开[完整示例](https://yfengj.github.io/toolfold/start/locale-slice.html#zh)，点击 **逐条校对 · 37**，搜索 `0012`，改一句译文并保留 `{{name}}`。点击 **应用并运行**，输出就是更新后的总表。
2. 要请别人帮忙，点击 **导出工具 → 离线 HTML**。把 HTML 和提取出的校对稿一起发给同事。他可以断网改字，下载 `review.json` 交回，无须拿到完整总表。
3. 用配套运行器在终端调用同一份 HTML，或导出 **Agent Skill** 放进项目。以后再做同样的事，沿用已经核对过的规则和测试。

[查看完整步骤](docs/translation.md#中文步骤)。仓库内有一个可复现实验，使用虚构的 27,345 个译文值，改动一条后核对另外 27,344 条，并验证过期修改稿会被拒绝。下载源码后运行 `npm ci && npm run build && npm run demo` 即可复现。

## 做一个你自己的工具

**在浏览器里做**　点击[新建工具](https://yfengj.github.io/toolfold/#zh)，写下明确的处理规则。把页面生成的制作要求复制到自己常用的 AI 对话，再把返回的 JavaScript 粘回来。可以检查源码、运行测试、修改示例，最后导出一个 HTML。日常运行不需要账号或模型 API。

**直接交给编程助手**　下载并检查[创作技能包](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold-skill.zip)，把里面的 `toolfold` 文件夹解压到项目的 `.agents/skills/`（Codex）或 `.claude/skills/`（Claude Code）。使用 Node.js 22.13 或更新版本，在新会话中试试这句话。

> 用 ToolFold 把这件事做成可重复用的离线应用。输入一组 JSON 构建记录，按项目列出最慢的一次构建，提供最低耗时筛选。写好边界测试，运行通过后给我 HTML 和源码。

创作技能用于制作新工具。工作台里 **导出工具 → Agent Skill** 生成的则是当前这个工具的专用技能，附带固定规则、测试和运行器。

**直接写代码**　选择 **新建工具 → 直接写代码**，或参考[完整工具示例](docs/authoring.md)。定义输入、示例、预期结果和同步函数，界面、文件选择、批处理和客户端参数说明由 ToolFold 生成。

**给人看报告，给程序留数据**　[AI 评测对比](https://yfengj.github.io/toolfold/#zh/eval-diff)会按用例列出进步和退步，[JSONL 日志筛选](https://yfengj.github.io/toolfold/#zh/jsonl-query)支持按列排序和搜索。自制工具也能用 `output.view` 选择 `report` 或 `table`。展示方式不影响复制、下载、命令行或 AI 拿到的完整 JSON。[查看字段说明](docs/authoring.md#give-a-person-a-readable-result)。

## 在命令行复用

下载 [toolfold.mjs](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs)，把它和导出的 HTML 保存在同一目录。以下命令使用 Node.js 22.13 或更新版本，运行器已经打包了依赖。

```sh
node toolfold.mjs build json-types --lang zh --out types.html
node toolfold.mjs test types.html
echo '[{"id":1},{"id":2,"note":null}]' | node toolfold.mjs run types.html --set root=Issues
```

第一条记录缺少 `note`，第二条明确给出了空值。生成的类型能区分这两种情况。

```ts
export type Issues = Array<{
  id: number
  note?: null
}>
```

项目里的多份翻译文件也可以共用一份中文参照。每个结果有单独的文件名，损坏的输入会在报告里标明。

```sh
node toolfold.mjs batch locale-audit ja.json fr.json en.json --file original=zh.json --out reports
```

如果已有 npm，可以直接从本项目的发布包试用。

```sh
npx --yes https://yfengj.github.io/toolfold/toolfold-0.1.0.tgz run json-types --example
```

## 留一份项目工具箱

[试用开发工具箱](https://yfengj.github.io/toolfold/toolbox.html#zh) · [下载这份工具箱](https://github.com/YfengJ/toolfold/releases/latest/download/toolbox.html)

一个项目经常会用到好几个小脚本。在工作台点 **保存工具箱**，勾选自制工具或示例，再点 **校验并下载**。收到的人双击 `toolbox.html` 就能切换工具。你的命令行和 AI 客户端也能读这一份文件。

```sh
node toolfold.mjs box eval-diff locale-slice json-types --lang zh --out toolbox.html
node toolfold.mjs list toolbox.html
node toolfold.mjs run "toolbox.html#eval-diff" --example
```

用 `node toolfold.mjs mcp toolbox.html` 接入整箱工具，或指定 `"toolbox.html#eval-diff"` 只接入其中一个。工具箱最多放 20 个不同 ID，工具清单上限为 2 MiB。可以把文件拖回工作台继续改。保存时，测试会重新运行，本次输入和输出不会写入工具箱。[更多用法](docs/cli.md#project-toolboxes)。

## 接入 AI 客户端

在 **命令行与 MCP** 页签可复制适合当前工具的命令。以下示例会向所选客户端添加本地 MCP 服务。只添加你已经检查过的工具，按需选一条运行。

```sh
codex mcp add toolfold -- node "$PWD/toolfold.mjs" mcp "$PWD/types.html"
claude mcp add --transport stdio toolfold -- node "$PWD/toolfold.mjs" mcp "$PWD/types.html"
```

如果项目使用 Agent Skills，也可以执行 `node toolfold.mjs skill types.html --lang zh` 生成专用技能包。[更多用法、PowerShell 和 MCP 配置](docs/cli.md)。

## 还能做什么

| 在线试用 | 适用场景 |
| --- | --- |
| [比较 AI 评测](https://yfengj.github.io/toolfold/#zh/eval-diff) | 拖入两份 JSON 或 JSONL，按用例 ID 对比两次已有评分，找出总通过率没变时被掩盖的进步与退步，比较耗时和用量。 |
| [按模块交接翻译](https://yfengj.github.io/toolfold/#zh/locale-slice) | 给译者一份小稿，逐条校对，回填时识别版本冲突。 |
| [JSON 转 TypeScript](https://yfengj.github.io/toolfold/#zh/json-types) | 从多条响应样本推断可选字段、混合数组和空值。 |
| [翻译文件校对](https://yfengj.github.io/toolfold/#zh/locale-audit) | 比较两份语言文件的键和简单占位符。 |
| [生成更新日志](https://yfengj.github.io/toolfold/#zh/release-notes) | 把 `git log --oneline` 中的约定式提交分组，生成 Markdown。 |
| [JSONL 筛选](https://yfengj.github.io/toolfold/#zh/jsonl-query) | 按字段筛选日志，提取所需列，保留原始行号。 |
| [逐行去重](https://yfengj.github.io/toolfold/#zh/unique-lines) | 清理列表，保留第一种拼写。 |

## 适用范围和隐私

工具在独立的 QuickJS / WebAssembly 环境中执行同步 JavaScript，适合规则明确的 UTF-8 文本或 JSON 处理。工具函数不能导入依赖、联网或调用宿主系统接口。语义判断仍需人或模型参与。单次参数合计上限为 2 MiB，输出上限为 3 MiB。每批最多 200 个文件，输入合计不超过 48 MiB。

工作台把当前数据保存在页面内存里。**导出前请检查源码、默认值、示例和测试**，它们会随应用或技能分享。表单里的临时输入、载入的文件和运行结果不会自动打包。校对稿和结果文件包含实际数据，请另外核对。

只打开来源可信的 HTML，只安装检查过的技能。校验值用于核对源码是否一致，不能证明文件来源。工具运行本身不需要模型，外部 AI 客户端可能会把内容传给服务商。详见[数据与信任边界](SECURITY.md)。

[源码与贡献指南](CONTRIBUTING.md) · [下载与校验值](https://github.com/YfengJ/toolfold/releases/latest) · [反馈需求](https://github.com/YfengJ/toolfold/issues/new/choose) · [MIT 许可](LICENSE)
