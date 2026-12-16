import {
  ArrowUpRight,
  FolderOpen,
  Languages,
  BookOpen,
  Download,
  Plus,
  Play,
  FileCode,
  Layers,
  Terminal,
  FlaskConical,
  CloudOff,
  PackageOpen,
  SquareLibrary,
  Check,
  TriangleAlert,
} from 'lucide'
import { version } from '../catalog.ts'
import {
  I,
  catalog,
  repo,
  releaseFile,
  site,
  useT,
  useLang,
  label,
  description,
  Tile,
  downloadStudio,
} from './common.tsx'
import { Fold } from './fold.tsx'
import type { Mode, Doc } from './model.ts'
export function Header({
  solo,
  open,
  toggle,
  help,
}: {
  solo: boolean
  open: () => void
  toggle: () => void
  help: () => void
}) {
  const lang = useLang(),
    t = useT()
  return (
    <header>
      <div class="wrap nav">
        <a
          class="brand"
          href={solo ? site : '#top'}
          onClick={
            solo
              ? undefined
              : (e) => {
                  e.preventDefault()
                  window.scrollTo(0, 0)
                }
          }
          target={solo ? '_blank' : undefined}
          rel="noreferrer"
        >
          <img
            alt=""
            width="36"
            height="36"
            src={document.getElementById('tf-icon')!.getAttribute('href')!}
          />
          ToolFold
        </a>
        {solo ? (
          <span class="localHint">
            <CloudMark />
            {t('Offline app', '离线应用')}
          </span>
        ) : (
          <span class="version">v{version}</span>
        )}
        <div class="navlinks">
          {!solo && (
            <button class="navBtn" onClick={open} aria-label={t('Open tool', '打开工具')}>
              <I icon={FolderOpen} />
              <span>{t('Open tool', '打开工具')}</span>
            </button>
          )}
          <button class="navBtn" onClick={help} aria-label={t('How it works', '使用说明')}>
            <I icon={BookOpen} />
            <span>{t('How it works', '使用说明')}</span>
          </button>
          <div class="navDivider" />
          <button class="navBtn locale" onClick={toggle} aria-label={t('切换中文', 'Switch to English')}>
            <I icon={Languages} />
            {lang === 'en' ? '中' : 'EN'}
          </button>
          <a class="gitBtn" href={repo} target="_blank" rel="noreferrer" aria-label="GitHub">
            GitHub
            <I icon={ArrowUpRight} size={15} />
          </a>
        </div>
      </div>
    </header>
  )
}
function CloudMark() {
  return <I icon={CloudOff} size={15} />
}
export function Hero() {
  const t = useT()
  return (
    <section class="hero">
      <div>
        <h1>
          {t('One function. ', '写一次，')}
          <span>{t('Three ways to run it.', '三种用法。')}</span>
        </h1>
        <p>
          {t(
            'Turn a JavaScript function into an offline app. Reuse it in the terminal or give it to an AI as a skill or MCP tool.',
            '把你或 AI 写的 JavaScript 变成离线应用。双击打开，命令行批量运行，或做成 Skill 和 MCP 工具交给 AI。',
          )}
        </p>
      </div>
      <Fold />
    </section>
  )
}
export function Library({
  active,
  tabs,
  select,
  create,
  open,
  inBox,
  bundle,
}: {
  active?: string
  tabs: Doc[]
  select: (id: string) => void
  inBox: boolean
  bundle: () => void
  create: () => void
  open: () => void
}) {
  const t = useT(),
    l = useLang()
  const custom = tabs.filter((tab) => tab.key.startsWith('user:'))
  const boxed = tabs.filter((tab) => tab.key.startsWith('box:'))
  return (
    <aside>
      <button class="newTool" onClick={create}>
        <I icon={Plus} size={18} />
        {t('Create a tool', '新建工具')}
      </button>
      <nav aria-label={t('Tool library', '工具库')} class="toolNav">
        {custom.length > 0 && (
          <>
            <h2>{t('This session', '当前会话')}</h2>
            {custom.map((x) => (
              <button aria-pressed={x.key === active} onClick={() => select(x.key)}>
                <Tile id="custom" />
                <span>
                  {label(x.tool.spec, l)}
                  {x.unsaved ? ' *' : ''}
                </span>
              </button>
            ))}
          </>
        )}
        {inBox && (
          <>
            <h2>{t('In this toolbox', '随附工具')}</h2>
            {boxed.map((x) => (
              <button key={x.key} aria-pressed={x.key === active} onClick={() => select(x.key)}>
                <Tile id={x.tool.spec.id} />
                <span>{label(x.tool.spec, l)}</span>
              </button>
            ))}
          </>
        )}
        {!inBox && (
          <>
            <h2>{t('Example tools', '示例工具')}</h2>
            {catalog.map((x) => (
              <button class={x.id} aria-pressed={x.id === active} onClick={() => select(x.id)}>
                <Tile id={x.id} />
                <span>{x[l]}</span>
              </button>
            ))}
          </>
        )}
      </nav>
      <button
        class="quiet boxTrigger"
        onClick={bundle}
        title={t('Save a toolbox', '保存工具箱')}
        aria-label={t('Save a toolbox', '保存工具箱')}
      >
        <I icon={SquareLibrary} />
        <span>{t('Save a toolbox', '保存工具箱')}</span>
      </button>
      <div class="sideEnd">
        <button class="sideOpen" onClick={open}>
          <I icon={PackageOpen} />
          {t('Open .js or .html', '打开 .js 或 .html')}
        </button>
        <div class="sideInfo">
          <strong>
            <CloudMark />
            {t('Runs locally', '在本机运行')}
          </strong>
          <p>
            {t(
              'No account. No API key. Files stay on this device.',
              '无需账号或 API 密钥，文件留在本机。',
            )}
          </p>
          <button class="textLink" onClick={() => downloadStudio(l)}>
            {t('Save offline studio', '下载离线工作台')}
            <I icon={Download} size={14} />
          </button>
        </div>
      </div>
    </aside>
  )
}
export function WorkspaceTitle({
  doc,
  go,
  pack,
  solo,
}: {
  doc: Doc
  go: (m: Mode) => void
  pack: () => void
  solo: boolean
}) {
  const t = useT(),
    l = useLang(),
    spec = doc.tool.spec
  const tabs = [
    ['run', Play, t('Playground', '运行')],
    ['batch', Layers, t('Batch', '批处理')],
    ['source', FileCode, t('Source', '源码')],
    ['tests', FlaskConical, t('Tests', '测试')],
    ['connect', Terminal, t('CLI & MCP', '命令行与 MCP')],
  ] as const
  const pending = doc.source !== doc.tool.source,
    checks = doc.tested?.length || 0
  const errors = doc.tested?.filter((r) => !r.pass).length ?? 0
  const H = solo ? 'h1' : 'h2'
  return (
    <>
      <div class="toolHead">
        <div class="titleText">
          <H>
            {label(spec, l)}
            {doc.unsaved || pending ? <span class="edited">{t('Edited', '已编辑')}</span> : null}
          </H>
          <p>{description(spec, l)}</p>
        </div>
        <button class="primary export" onClick={pack}>
          <I icon={Download} />
          {t('Export tool', '导出工具')}
        </button>
      </div>
      <div class="views" role="group" aria-label={t('Tool views', '工具视图')}>
        {tabs.map(([id, icon, name]) => (
          <button aria-pressed={id === doc.mode} onClick={() => go(id)}>
            <I icon={icon} size={16} />
            {name}
            {id === 'tests' && checks > 0 && !pending && (
              <span class={errors ? 'fail' : 'pass'}>
                <I icon={errors ? TriangleAlert : Check} size={12} />
                {errors || checks}
              </span>
            )}
            {id === 'source' && pending ? ' *' : ''}
          </button>
        ))}
      </div>
    </>
  )
}
export function Footer({ solo }: { solo: boolean }) {
  const t = useT(),
    lang = useLang()
  return (
    <footer class="wrap">
      <span>
        <CloudMark />
        {t('Local execution', '本机运行')}
        <span class="dot">·</span> QuickJS / WebAssembly
      </span>
      <div>
        {solo ? (
          <a href={site + '#' + lang} target="_blank" rel="noreferrer">
            {t('Build with ToolFold', '用 ToolFold 制作工具')}
            <I icon={ArrowUpRight} size={14} />
          </a>
        ) : (
          <a
            href={releaseFile('toolfold-skill.zip')}
            download="toolfold-skill.zip"
            target="_blank"
            rel="noreferrer"
          >
            {t('Download authoring skill', '下载创作技能')}
            <I icon={ArrowUpRight} size={14} />
          </a>
        )}
        <a href={repo + '/blob/main/LICENSE'} target="_blank" rel="noreferrer">
          MIT
        </a>
      </div>
    </footer>
  )
}
