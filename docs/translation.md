# Send 37 strings for review

[Open the demo](https://yfengj.github.io/toolfold/#en/locale-slice) · [中文步骤](#中文步骤) · [Tool source](../examples/locale-slice.tool.js)

Suppose your application keeps every language in one JSON file. A translator needs only the editor module in Chinese, with English for reference. ToolFold can extract that subset into a small file and merge the returned changes into a fresh copy of the catalog.

## Follow the full demo

[Open the 37-message example](https://yfengj.github.io/toolfold/start/locale-slice.html#en) or [download the kit](https://yfengj.github.io/toolfold/start/toolfold-starter.zip) and open **START.html** after extraction. The page generates the same 1,823-key fictional catalog used by the command-line demo. Choose **Review rows · 37**, search for `0012` and replace `偏好设置` with `编辑器设置`. Leave the number and `{{name}}` as they are. Choose **Apply and run** and download the result. Compare it with `samples/catalog.json` in the kit. Only the Chinese value of `editor.label_0012` changes.

The [guide](https://yfengj.github.io/toolfold/start/index.html) includes a second walkthrough for matching AI evaluation results by case ID. Check the [site manifest](https://yfengj.github.io/toolfold/start/SHA256SUMS) for the ZIP digest. A second manifest inside the ZIP covers the extracted files.

## Try the small example in the studio

1. Open [Translate one module](https://yfengj.github.io/toolfold/#en/locale-slice). The sample is already running. Its key prefix is `settings.`.
2. Click **Review rows**. Change the translation of `settings.title` and press **Apply and run**. The output is now the full catalog with one edited value. Use the download button beside the output filename.
3. To share a small review file, choose **review.json** inside the editor. That file includes the selected keys, source text, existing translations and edits. You can open the same app elsewhere, load the file into **Edited review**, click **Review rows** below that input and save edits. The translator can use the editor with the review file alone. The final merge requires the original catalog.
4. For another round, clear the last input back to `null`, load the latest catalog, choose a target and prefix, then run again. A blank prefix selects all keys.

The supported input is a flat object keyed by message ID. Each record maps language codes to strings. A file per language is better handled by [Translation check](https://yfengj.github.io/toolfold/#en/locale-audit).

```json
{
  "editor.save": { "en": "Save", "zh-CN": "保存", "ja": "保存" },
  "editor.greet": { "en": "Hi {{name}}", "zh-CN": "你好，{{name}}" },
  "home.title": { "en": "Home", "zh-CN": "首页" }
}
```

## Run the same steps in a pipeline

Save the example above as `catalog.json` alongside [the runner](https://github.com/YfengJ/toolfold/releases/latest/download/toolfold.mjs) and [locale-slice.html](https://github.com/YfengJ/toolfold/releases/latest/download/locale-slice.html). The default languages are `en` and `zh-CN`.

```sh
node toolfold.mjs run locale-slice.html --input catalog.json --set prefix=editor. --out review.json
```

Copy `review.json` to `edited.json`. Update only the `after` values. For example, the following is a complete edit for a single entry. You can omit entries that you wish to leave alone.

```json
{
  "reference": "en",
  "target": "zh-CN",
  "prefix": "editor.",
  "entries": {
    "editor.save": {
      "source": "Save",
      "before": "保存",
      "after": "保存更改"
    }
  }
}
```

```sh
node toolfold.mjs run locale-slice.html --input catalog.json --set prefix=editor. --file review=edited.json --out merged.json
```

The output is a new JSON file. Compare it with the original before adopting it. The tool checks the source and prior translation for each submitted entry. A changed baseline, missing key, unexpected language or entry outside the prefix stops the merge. This workflow assumes a trusted reviewer. A person who can edit the review file can also edit its reference values.

**Scope.** The merge preserves other JSON values. Indentation and formatting may change. It checks simple variables like `{{name}}`, `{id}` and `%s` against the prior translation or the source for new entries. ICU MessageFormat, arbitrary templates and translation quality require separate review. Keep inputs within the combined size budget.

## Reproduce the larger example

Run `npm ci`, `npm run build` and `npm run demo` from the repository. The [demo script](../scripts/roundtrip.mjs) creates fictional data, so anyone can reproduce the result offline once the dependencies are installed.

| Step | Verified result |
| --- | --- |
| Start | 1,823 keys in 15 languages, 27,345 values |
| Extract | 37 keys under `editor.`, English and simplified Chinese |
| Edit | 1 value |
| Merge | 27,344 other values remain unchanged |
| Compare | Identical output from the CLI and exported skill |
| Reapply the old review | A conflict identifies the changed key |

## 中文步骤

[打开 37 条完整示例](https://yfengj.github.io/toolfold/start/locale-slice.html#zh)，或[下载离线包](https://yfengj.github.io/toolfold/start/toolfold-starter.zip)，解压后打开 **zh.html**。点击 **逐条校对 · 37**，搜索 `0012`，把“偏好设置”改成“编辑器设置”，保留编号和 `{{name}}`。点击 **应用并运行**，下载结果。跟包中的 `samples/catalog.json` 比较，只有 `editor.label_0012` 的中文值会变化。

[中文图解](https://yfengj.github.io/toolfold/start/zh.html)还提供 AI 评测对比的例子。离线包可用[网页上的校验值](https://yfengj.github.io/toolfold/start/SHA256SUMS)核对，解压后的文件可用包内的 `SHA256SUMS` 核对。

### 在工作台试用小样例

1. 打开[按模块交接翻译](https://yfengj.github.io/toolfold/#zh/locale-slice)，示例已经运行。点击输出区的 **逐条校对**，改一条译文，按 **应用并运行**，再下载合并后的总表。
2. 换成自己的文件时，把总表拖进第一个输入框，填好目标语言、键前缀和源语言。最后一栏保持 `null`，点击 **运行工具**。清空键前缀即可选择所有文案。
3. 如果要交给别人校对，把小稿和导出的 HTML 一起发给对方。小稿包含所选键、原文、旧译文和修改值，发送前请检查。对方把小稿载入末栏，点击下方的 **逐条校对** 直接改字，下载 `review.json` 发回即可。校对时不必拿到完整总表。
4. 合并时，载入最新总表，使用相同的语言和前缀，再把修改稿拖到末栏。若某条原文或旧译文已经变化，工具会指出冲突的键。请重新提取，核对后再合并。

总表结构需为「文案键 → 语言代码 → 字符串」。每种语言各有一份 JSON 时，可用[翻译文件校对](https://yfengj.github.io/toolfold/#zh/locale-audit)。合并会重新格式化 JSON，请在替换原文件前核对。简单占位符有检查，复杂的 ICU 消息和翻译质量仍需人工复核。
