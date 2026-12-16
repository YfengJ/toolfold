import { useState } from 'preact/hooks'
import {
  CloudOff,
  Download,
  FileCode,
  Play,
  RotateCcw,
  ChevronsUpDown,
  Check,
  TriangleAlert,
  ArrowUpRight,
  FlaskConical,
} from 'lucide'
import { I, CopyAction, useT, save, repo, releaseFile } from './common.tsx'
import type { Doc, Change } from './model.ts'
import { display } from '../core/contract.ts'
import { CodeInput, Warning } from './play.tsx'

export function SourceView({
  doc,
  patch,
  apply,
  create,
}: {
  doc: Doc
  patch: Change
  apply: () => void
  create: () => void
}) {
  const t = useT(),
    dirty = doc.source !== doc.tool.source
  return (
    <div class="sourceView">
      <div class="rowTitle">
        <span class="fileLabel">
          <I icon={FileCode} />
          {doc.tool.spec.id}.tool.js
        </span>
        <div class="rowActions">
          <CopyAction title={t('Copy code', '复制源码')} value={doc.source} />
          <button
            class="quiet"
            disabled={!doc.source}
            onClick={() => save(doc.tool.spec.id + '.tool.js', doc.source)}
          >
            <I icon={Download} size={15} />
            .js
          </button>
        </div>
      </div>
      <CodeInput
        value={doc.source}
        label={t('Tool source', '工具源码')}
        onChange={(s) => patch({ source: s, error: undefined })}
        rows={18}
      />
      <Warning text={doc.error} />
      <div class="rowTitle sourceFooter">
        <div class="rowActions">
          {dirty ? (
            <button class="quiet" onClick={() => patch({ source: doc.tool.source, error: undefined })}>
              <I icon={RotateCcw} />
              {t('Discard edits', '撤销编辑')}
            </button>
          ) : (
            <button class="quiet" onClick={create}>
              {t('Adapt with AI', '用 AI 改写')}
              <I icon={ArrowUpRight} size={15} />
            </button>
          )}
        </div>
        <button class="primary" onClick={apply}>
          <I icon={Play} size={15} />
          {dirty ? t('Apply and check', '应用并检查') : t('Run checks', '执行测试')}
        </button>
      </div>
      <p class="footnote">
        {t(
          'The entire source, including examples and tests, travels with the app. Use fictional data. Applying edits reloads the example.',
          '导出的应用包含源码、示例和测试，请使用虚构数据。应用编辑后会重新载入示例。',
        )}
      </p>
    </div>
  )
}
export function TestsView({
  doc,
  test,
  source,
  repair,
}: {
  doc: Doc
  test: () => void
  source: () => void
  repair: () => void
}) {
  const t = useT(),
    tests = doc.tool.spec.tests
  const all = doc.tested
  return (
    <div class="testsView">
      <div class="rowTitle">
        <div>
          <h3>{t('Checks included in this tool', '工具自带的测试')}</h3>
          <p class="soft">
            {t(
              'Each case runs in a fresh JavaScript context. Expand a test to inspect its inputs.',
              '每个用例使用新的 JavaScript 环境。点开查看输入和预期结果。',
            )}
          </p>
        </div>
        <button class="secondary" onClick={test}>
          <I icon={Play} size={15} />
          {t('Run checks', '执行测试')}
        </button>
      </div>
      <Warning text={doc.error} />
      {all?.some((result) => !result.pass) && (
        <div class="rowTitle repair">
          <p class="soft">
            {t(
              'Prepare a prompt with the source and failed checks. Review it before sending it to your AI.',
              '可将源码和失败用例整理成修复请求，检查后发给你常用的 AI。',
            )}
          </p>
          <button class="secondary" onClick={repair}>
            {t('Prepare a fix', '生成修复请求')}
            <I icon={ArrowUpRight} size={14} />
          </button>
        </div>
      )}
      {!tests.length ? (
        <p class="soft">
          {t(
            'No test cases yet. Add tests to the source to check this tool before sharing.',
            '尚无用例。可在源码中添加测试，分享前核对结果。',
          )}
        </p>
      ) : (
        tests.map((item, i) => {
          const result = all?.[i]
          return (
            <details class="test" key={i} open={result ? !result.pass : false}>
              <summary>
                <span class={'status ' + (result ? (result.pass ? 'pass' : 'fail') : '')}>
                  <I icon={!result ? FlaskConical : result.pass ? Check : TriangleAlert} size={15} />
                  {!result
                    ? t('Ready', '待测试')
                    : result.pass
                      ? t('Pass', '通过')
                      : t('Failed', '失败')}
                </span>
                <b>{item.name}</b>
                <I icon={ChevronsUpDown} size={15} />
              </summary>
              {result && !result.pass && <Warning text={result.message} />}
              <div class="testData">
                <div>
                  <small>{t('INPUT', '输入')}</small>
                  <pre tabIndex={0}>{display(item.input)}</pre>
                </div>
                <div>
                  <small>{item.throws ? t('ERROR INCLUDES', '错误包含') : t('EXPECTED', '预期')}</small>
                  <pre tabIndex={0}>{item.throws ?? display(item.expect!)}</pre>
                </div>
                {result?.actual !== undefined && (
                  <div>
                    <small>{t('ACTUAL', '实际')}</small>
                    <pre tabIndex={0}>{String(result.actual)}</pre>
                  </div>
                )}
              </div>
            </details>
          )
        })
      )}
      <button class="quiet" onClick={source}>
        <I icon={FileCode} />
        {t('Edit source and tests', '修改源码和测试')}
      </button>
    </div>
  )
}
function Snippet({ label, value }: { label: string; value: string }) {
  return (
    <div class="command">
      <div class="rowTitle">
        <b>{label}</b>
        <CopyAction title={label} value={value} compact />
      </div>
      <pre class="scroll">
        <code>{value}</code>
      </pre>
    </div>
  )
}
export function ConnectView({ doc, exportApp }: { doc: Doc; exportApp: (skill?: boolean) => void }) {
  const t = useT(),
    [client, set] = useState<'Codex' | 'Claude Code' | 'JSON'>('Codex'),
    [windows, select] = useState(false)
  const { spec, hash } = doc.tool
  const [shareAll, share] = useState(false)
  const inBox = doc.key.startsWith('box:')
  const name = inBox ? '"toolbox.html#' + spec.id + '"' : spec.id + '.html'
  const serverFile = inBox ? 'toolbox.html' : name
  const suffix = inBox && !shareAll ? '#' + spec.id : ''
  const serverName = inBox && shareAll ? 'toolfold-box' : spec.id
  const command = client === 'Codex' ? 'codex mcp add ' : 'claude mcp add --transport stdio '
  const prefix = 'node toolfold.mjs '
  const runner = releaseFile('toolfold.mjs')
  const path = (s: string) => (windows ? '(Resolve-Path .\\' + s + ').Path' : '"$PWD/' + s + '"')
  const mcpPath =
    windows && suffix ? '(' + path(serverFile) + " + '" + suffix + "')" : path(serverFile + suffix)
  const ext = spec.inputs[Object.keys(spec.inputs)[0]].type === 'json' ? 'json' : 'txt'
  const config = JSON.stringify(
    {
      mcpServers: {
        [serverName]: {
          command: 'node',
          args: ['/absolute/path/toolfold.mjs', 'mcp', '/absolute/path/' + serverFile + suffix],
        },
      },
    },
    null,
    2,
  )
  const required = Object.entries(spec.inputs)
    .slice(1)
    .filter(([, f]) => f.default === undefined)
  const hasRequired = required.length > 0
  const otherFiles = required
    .map(([k, f]) => ' --file ' + k + '=' + k + '.' + (f.type === 'json' ? 'json' : 'txt'))
    .join('')
  const fullCmd = hasRequired
    ? 'run ' + name + " --args '@inputs.json'"
    : 'run ' + name + ' --input sample.' + ext
  const batchCmd = 'batch ' + name + ' first.' + ext + ' second.' + ext + otherFiles + ' --out results'
  return (
    <div class="connectView">
      <div class="rowTitle">
        <h3>{t('Use this same file outside the browser', '在浏览器以外使用同一份文件')}</h3>
        <a class="quiet" href={repo + '/blob/main/docs/cli.md'} target="_blank" rel="noreferrer">
          {t('CLI guide', '命令行指南')}
          <I icon={ArrowUpRight} size={14} />
        </a>
      </div>
      <p class="soft">
        {t(
          'Save both files in one folder and open a terminal there. The runner needs Node.js 22.13 or later. It reads only the embedded source record from the HTML.',
          '把以下两个文件保存到同一文件夹，在此处打开终端。运行器使用 Node.js 22.13 或更高版本，只读取 HTML 里内嵌的工具源码记录。',
        )}
      </p>
      <div class="downloads">
        {inBox ? (
          <strong class="fileLabel">toolbox.html</strong>
        ) : (
          <button class="secondary" onClick={() => exportApp()}>
            <I icon={Download} />
            {name}
          </button>
        )}
        <a class="secondary" download="toolfold.mjs" href={runner} target="_blank" rel="noreferrer">
          <I icon={Download} />
          toolfold.mjs
        </a>
      </div>
      {inBox && (
        <p class="footnote">
          {t(
            'These commands refer to the original toolbox. Replace toolbox.html if you renamed it.',
            '以下命令针对原始工具箱。如果已改名，请把 toolbox.html 换成实际文件名。',
          )}
        </p>
      )}
      {location.protocol === 'file:' && (
        <p class="footnote">
          {t(
            'The runner link goes online. Save the page as toolfold.mjs if your browser displays its source.',
            '运行器链接需要联网。如果浏览器显示源码，请另存为 toolfold.mjs。',
          )}
        </p>
      )}
      <Snippet label={t('Run the example', '运行示例')} value={prefix + 'run ' + name + ' --example'} />
      <Snippet
        label={
          hasRequired
            ? t('Pass all fields as a JSON object', '用 JSON 文件传入全部参数')
            : t('Run your own file', '处理自己的文件')
        }
        value={prefix + fullCmd}
      />
      {hasRequired && (
        <details>
          <summary>{t('Example inputs.json', '查看 inputs.json 示例')}</summary>
          <pre tabIndex={0}>{display(spec.example)}</pre>
        </details>
      )}
      <Snippet
        label={t('Process two files into a new folder', '批量处理两个文件，保存到新目录')}
        value={prefix + batchCmd}
      />
      <div class="rowTitle">
        <h3>{t('Use an Agent Skill', '下载 Agent Skill')}</h3>
        <button class="secondary" onClick={() => exportApp(true)}>
          <I icon={Download} />
          Skill .zip
        </button>
      </div>
      <p class="soft">
        {t(
          'Give Codex or Claude Code a local script with instructions, tests and the runner included. No server setup is required.',
          '把说明、测试和运行器打包给 Codex 或 Claude Code。解压就能使用，无须配置服务器。',
        )}
      </p>
      <div class="rowTitle">
        <h3>{t('Connect via MCP', '通过 MCP 接入')}</h3>
        {client !== 'JSON' && (
          <label class="bool">
            <input type="checkbox" checked={windows} onChange={(e) => select(e.currentTarget.checked)} />
            PowerShell
          </label>
        )}
      </div>
      {inBox && (
        <label class="bool boxScope">
          <input type="checkbox" checked={shareAll} onChange={(e) => share(e.currentTarget.checked)} />
          {t('Expose every tool in this toolbox', '接入工具箱内的全部工具')}
        </label>
      )}
      <div class="pills">
        {(['Codex', 'Claude Code', 'JSON'] as const).map((x) => (
          <button aria-pressed={x === client} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      <Snippet
        label={
          client === 'JSON'
            ? t('Replace the two paths', '请替换两个绝对路径')
            : t('Add an MCP server', '添加 MCP 服务')
        }
        value={
          client === 'JSON'
            ? config
            : command + serverName + ' -- node ' + path('toolfold.mjs') + ' mcp ' + mcpPath
        }
      />
      <p class="soft">
        {t(
          'Restart the client after connecting. Only add tools you trust. A client may send inputs and results to its model provider.',
          '接入后重启客户端。仅添加可信工具。AI 客户端可能会把输入和结果发给模型提供方。',
        )}
      </p>
      <p class="footnote">
        <I icon={CloudOff} size={15} /> SHA-256 <code>{hash}</code>
      </p>
    </div>
  )
}
