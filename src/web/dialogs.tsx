import { useState } from 'preact/hooks'
import {
  ArrowRight,
  ArrowUpRight,
  FlaskConical,
  CodeXml,
  Copy,
  Check,
  Download,
  Monitor,
  Terminal,
  Waypoints,
} from 'lucide'
import { prompt, starter } from '../core/author.ts'
import { CopyAction, I, Modal, useLang, useT, repo, save, releaseFile } from './common.tsx'
import { Warning, CodeInput } from './play.tsx'
import { page } from '../core/package.ts'
import { skillName, skillText, skillZip } from '../core/skill.ts'
import { assets } from './common.tsx'
import type { Doc } from './model.ts'

export function CreateDialog({
  busy,
  stop,
  close,
  initial,
  firstGoal = '',
  load,
  fault,
}: {
  close: () => void
  busy: string
  stop: () => void
  initial?: string
  firstGoal?: string
  load: (s: string) => void
  fault: string
}) {
  const t = useT(),
    lang = useLang()
  const [goal, setGoal] = useState(firstGoal),
    [source, setSource] = useState('')
  const [step, go] = useState(0)
  const ask = prompt(goal, lang, initial ?? '')
  return (
    <Modal
      title={
        firstGoal
          ? t('Repair this tool', '修复当前工具')
          : initial
            ? t('Adapt this tool', '改写当前工具')
            : t('Create a tool', '新建工具')
      }
      close={close}
      wide
    >
      <div class="pills steps">
        <button disabled={!!busy} aria-pressed={step === 0} onClick={() => go(0)}>
          1 · {t('Ask your AI', '描述需求')}
        </button>
        <button disabled={!!busy} aria-pressed={step === 1} onClick={() => go(1)}>
          2 · {t('Paste code', '粘贴代码')}
        </button>
      </div>
      {!step ? (
        <div class="createStep">
          <label for="askGoal">{t('What should the tool do?', '这个工具要完成什么？')}</label>
          <textarea
            autoFocus
            rows={4}
            id="askGoal"
            placeholder={t(
              'Example: turn a list of URLs into a deduplicated Markdown link index, grouped by domain.',
              '例如，把一批网址去重，按域名分组，生成 Markdown 链接目录。',
            )}
            value={goal}
            onInput={(e) => setGoal(e.currentTarget.value)}
          />
          <p class="soft">
            {t(
              'Copy the instructions below into an AI chat you already use. Ask for a repeatable calculation or data conversion. The finished tool runs without a model.',
              '把下方制作要求复制到你常用的 AI 对话里。适合规则明确的计算和数据转换，完成后的工具无须调用模型。',
            )}
          </p>
          {initial && (
            <p class="footnote">
              {t(
                'This prompt includes the current tool source. Review it before sharing.',
                '制作要求中包含当前工具的源码，发送前请检查。',
              )}
            </p>
          )}
          <details class="promptPreview">
            <summary>{t('Review prompt', '查看完整制作要求')}</summary>
            <pre tabIndex={0}>{ask}</pre>
          </details>
          {!initial && (
            <details class="agentStart">
              <summary>
                {t('Create directly in Codex or Claude Code', '用 Codex 或 Claude Code 直接制作')}
              </summary>
              <p class="soft">
                {t(
                  'Review the skill ZIP and extract its folder into .agents/skills/ for Codex or .claude/skills/ for Claude Code in your project. With Node.js 22.13+, ask the agent to “use ToolFold to package this task as an offline app”.',
                  '下载并检查技能包，将其中的目录解压到项目的 .agents/skills/（Codex）或 .claude/skills/（Claude Code）。安装 Node.js 22.13+ 后，即可说「用 ToolFold 把这个任务做成离线应用」。',
                )}
              </p>
              <a
                class="quiet"
                href={releaseFile('toolfold-skill.zip')}
                download="toolfold-skill.zip"
                target="_blank"
                rel="noreferrer"
              >
                <I icon={Download} />
                {t('Download authoring skill', '下载创作技能')}
              </a>
            </details>
          )}
          <div class="dialogFooter">
            <button
              class="quiet"
              onClick={() => {
                setSource(initial || starter)
                go(1)
              }}
            >
              <I icon={CodeXml} />
              {t('Write code instead', '直接写代码')}
            </button>
            <CopyAction title={t('Copy prompt', '复制制作要求')} disabled={!goal.trim()} value={ask} />
            <button class="primary" onClick={() => go(1)}>
              {t('Paste response', '粘贴回复')}
              <I icon={ArrowRight} />
            </button>
          </div>
        </div>
      ) : (
        <div class="createStep">
          <label>{t('One JavaScript tool', '一段 JavaScript 工具代码')}</label>
          <CodeInput
            label={t('New tool source', '新工具源码')}
            rows={11}
            value={source}
            onChange={setSource}
            readOnly={!!busy}
            placeholder={'tool({\\n  id: "my-tool",\\n  …\\n})'.replaceAll('\\n', '\n')}
          />
          <Warning text={fault} />
          <p class="soft">
            {t(
              'A single JavaScript block is enough. Use fictional examples and check the source before loading. Tool code runs in QuickJS with no host APIs.',
              '粘贴一段 JavaScript 即可。请使用虚构示例，在载入前检查源码。工具在 QuickJS 中运行，不提供宿主系统接口。',
            )}
          </p>
          {busy ? (
            <div class="dialogFooter">
              <span role="status">{busy}</span>
              <button class="secondary" onClick={stop}>
                {t('Stop', '停止')}
              </button>
            </div>
          ) : (
            <div class="dialogFooter">
              <button class="quiet" onClick={() => go(0)}>
                {t('Back', '返回')}
              </button>
              {!source && (
                <button class="quiet" onClick={() => setSource(initial || starter)}>
                  {t('Use starter', '使用起始模板')}
                </button>
              )}
              <button class="primary" disabled={!source.trim()} onClick={() => load(source)}>
                <I icon={FlaskConical} />
                {t('Load and check', '载入并测试')}
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
export function GuideDialog({ close }: { close: () => void }) {
  const t = useT()
  const tips = [
    {
      i: Monitor,
      title: t('1. Start with a working example', '1. 先试一份现成的工具'),
      s: t(
        'Choose a sample and change its inputs. Use Batch to apply the same tool to a folder of selected UTF-8 files. The first field changes per file.',
        '选择一个示例，修改输入后运行。批处理能对选中的 UTF-8 文件逐个运行，每次替换首个输入项。',
      ),
    },
    {
      i: Copy,
      title: t('2. Bring your own function', '2. 制作自己的工具'),
      s: t(
        'Create a tool with a prompt for your preferred AI or edit the source directly. Include realistic examples and assertions. ToolFold provides the interface and runtime.',
        '将制作要求交给常用 AI 或直接修改源码，附上实际用例和期望结果。ToolFold 负责生成界面并运行。',
      ),
    },
    {
      i: Download,
      title: t('3. Share a standalone app', '3. 分享单文件应用'),
      s: t(
        'Export an HTML file. Open it in a desktop browser, even offline. Anyone with the file can also read its source. Only open HTML from people you trust.',
        '导出 HTML，用电脑浏览器双击打开，断网也能用。收到文件的人也能查看源码。请只打开可信来源的网页文件。',
      ),
    },
    {
      i: Terminal,
      title: t('4. Use it in scripts', '4. 接入脚本'),
      s: t(
        'Use the CLI & MCP tab to run the same HTML in a pipeline with the ToolFold runner. It reads the embedded source without executing the page.',
        '在命令行与 MCP 页签中查看如何把同一份 HTML 用于脚本。运行器只读取工具定义，不执行网页脚本。',
      ),
    },
    {
      i: Waypoints,
      title: t('5. Teach an AI client the tool', '5. 让 AI 客户端调用工具'),
      s: t(
        'You can connect the runner to an MCP client. The app has no model dependency. Your AI client may send a request or result to its provider.',
        '运行器可以连接 MCP 客户端。工具本身不需要模型，AI 客户端可能把请求和结果发送给模型服务商。',
      ),
    },
  ]
  return (
    <Modal title={t('How ToolFold works', '如何使用 ToolFold')} close={close} wide>
      <div class="guideList">
        {tips.map((p) => (
          <div>
            <I icon={p.i} size={21} />
            <div>
              <b>{p.title}</b>
              <p class="soft">{p.s}</p>
            </div>
          </div>
        ))}
      </div>
      <p class="footnote">
        {t(
          'This tab keeps work in memory. Download edits before closing. Each tool accepts up to 2 MiB of input and returns up to 3 MiB.',
          '工作内容保存在当前页面内存中，离开前请下载改动。单次输入上限 2 MiB，返回值上限 3 MiB。',
        )}
      </p>
      <div class="dialogFooter">
        <a class="quiet" href={repo + '/blob/main/docs/authoring.md'} target="_blank" rel="noreferrer">
          {t('Author guide', '创作指南')}
          <I icon={ArrowUpRight} />
        </a>
        <button class="primary" onClick={close}>
          {t('Got it', '知道了')}
        </button>
      </div>
    </Modal>
  )
}

export function ExportDialog({
  doc,
  close,
  saved,
  initialSkill,
}: {
  doc: Doc
  close: () => void
  saved: () => void
  initialSkill: boolean
}) {
  const [skill, choose] = useState(initialSkill)
  const t = useT(),
    lang = useLang()
  const { spec, source } = doc.tool
  return (
    <Modal title={t('Export tool', '导出工具')} close={close}>
      <div class="pills steps">
        <button aria-pressed={!skill} onClick={() => choose(false)}>
          {t('Offline HTML', '离线 HTML')}
        </button>
        <button aria-pressed={skill} onClick={() => choose(true)}>
          Agent Skill
        </button>
      </div>
      <div class="packageTitle">
        <span class="tile blue large">
          <I icon={skill ? Terminal : Monitor} size={25} />
        </span>
        <div>
          <strong>{skill ? skillName(spec.id) + '.zip' : spec.id + '.html'}</strong>
          <span>
            {skill
              ? t(
                  'For Codex or Claude Code · Node.js 22.13+',
                  '适用于 Codex 或 Claude Code · Node.js 22.13+',
                )
              : t('Open in a desktop browser · No install', '用电脑浏览器打开 · 无需安装')}
          </span>
        </div>
      </div>
      <div class="exportFacts">
        <p>
          <I icon={Check} />
          {doc.tested?.length
            ? doc.tested.length + t(' checks passed, example runs', ' 项测试通过，示例可运行')
            : t('Example runs. No tests included.', '示例可以运行。此工具不含测试。')}
        </p>
        <p>
          <I icon={Check} />
          {t(
            'Includes source, examples, tests and the local runtime.',
            '包含源码、示例、测试和本地运行环境。',
          )}
        </p>
        <p>
          <I icon={Check} />
          {t('Excludes your form inputs, files and run results.', '不含本次表单输入、文件和运行结果。')}
        </p>
      </div>
      <p class="soft">
        {t(
          'Leave private information out of the source, defaults and tests. The checksum identifies the source, it does not prove its origin.',
          '源码、默认值和测试请勿写入隐私信息。校验值用于核对源码是否一致，无法证明文件来源。',
        )}
      </p>
      {skill && (
        <>
          <p class="soft">
            {t(
              'Review the skill, then extract its folder into .agents/skills/ (Codex) or .claude/skills/ (Claude Code) in your project. Only install trusted skills.',
              '检查内容后，将压缩包中的整个目录解压到项目的 .agents/skills/（Codex）或 .claude/skills/（Claude Code）。只安装可信的技能。',
            )}
          </p>
          <details>
            <summary>{t('Preview SKILL.md', '预览 SKILL.md')}</summary>
            <pre tabIndex={0}>{skillText(doc.tool, lang)}</pre>
          </details>
        </>
      )}
      <details>
        <summary>{t('Preview included source', '查看将要打包的源码')}</summary>
        <pre tabIndex={0}>{source}</pre>
      </details>
      <div class="dialogFooter">
        <button class="quiet" onClick={() => save(spec.id + '.tool.js', source)}>
          {t('Source only', '仅保存源码')}
        </button>
        <button
          class="primary"
          onClick={() => {
            if (skill) {
              const zip = skillZip(doc.tool, assets(), lang)
              save(zip.name + '.zip', zip.bytes, 'application/zip')
            } else save(spec.id + '.html', page(assets(), doc.tool, lang), 'text/html;charset=utf-8')
            saved()
          }}
        >
          <I icon={Download} />
          {skill ? t('Download skill', '下载技能') : t('Download HTML', '下载 HTML')}
        </button>
      </div>
    </Modal>
  )
}
