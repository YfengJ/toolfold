import { render } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Check, FileUp, LoaderCircle, TriangleAlert, X } from 'lucide'
import {
  limits,
  own,
  problem,
  renderResult,
  need,
  ToolError,
  type Lang,
  type Tool,
} from '../core/contract.ts'
import { repairGoal } from '../core/author.ts'
import { batchOptions, planBatch, type Entry } from '../core/batch.ts'
import { unpack, readSource, readArtifact, page, matchTool, type BoxItem } from '../core/package.ts'
import { examples } from '../catalog.ts'
import { request, stop } from './bridge.ts'
import { fieldChange, formArguments, fresh, type Mode, type Doc } from './model.ts'
import { Language, IconButton, I, fileText, assets, save } from './common.tsx'
import { BoxDialog, type Choice } from './toolbox.tsx'
import { Header, Hero, Library, WorkspaceTitle, Footer } from './shell.tsx'
import { SourceView, TestsView, ConnectView } from './detail.tsx'
import { GuideDialog, CreateDialog, ExportDialog } from './dialogs.tsx'
import { BatchView } from './batch.tsx'
import { PlayView } from './play.tsx'

const record = document.getElementById('toolfold-data')!
const inBox = record.dataset.v === 'box1'
const solo = !inBox && !!record.textContent
const hashBits = location.hash.slice(1).split('/')
const initialTool = hashBits.find((id) => own(examples, id)) ?? 'json-types'
const language = hashBits.includes('zh')
  ? 'zh'
  : hashBits.includes('en')
    ? 'en'
    : document.documentElement.lang === 'zh-CN' || navigator.language.startsWith('zh')
      ? 'zh'
      : 'en'
type Dialog = 'help' | 'create' | 'adapt' | 'repair' | 'export' | 'skill' | 'box' | null
function App() {
  const [lang, localize] = useState<Lang>(language)
  const t = (a: string, b: string) => (lang === 'zh' ? b : a)
  const [tabs, setTabs] = useState<Doc[]>([])
  const [active, setActive] = useState('')
  const [busy, progress] = useState('')
  const [error, fail] = useState('')
  const [message, say] = useState('')
  const [modal, show] = useState<Dialog>(null)
  const [drop, dropping] = useState('')
  const [formFault, formFail] = useState('')
  const loading = useRef(false),
    cancelled = useRef(false)
  const file = useRef<HTMLInputElement>(null)
  const counter = useRef(0)
  const doc = tabs.find((w) => w.key === active)
  const editing = doc && doc.source !== doc.tool.source
  function add(d: Doc) {
    setTabs((all) =>
      all.some((x) => x.key === d.key) ? all.map((x) => (x.key === d.key ? d : x)) : [...all, d],
    )
    setActive(d.key)
  }
  function patch(part: Partial<Doc>, key = active) {
    setTabs((all) => all.map((x) => (x.key === key ? { ...x, ...part } : x)))
  }
  function dialog(which: Dialog) {
    formFail('')
    show(which)
  }
  async function work(
    label: string,
    task: () => Promise<void>,
    onError: (message: string) => void = fail,
  ) {
    if (loading.current) return
    loading.current = true
    cancelled.current = false
    progress(label)
    fail('')
    formFail('')
    say('')
    try {
      await task()
    } catch (e) {
      if (cancelled.current) say(t('Stopped', '已停止'))
      else onError(problem(e)[lang])
    } finally {
      loading.current = false
      progress('')
    }
  }
  function cancel() {
    cancelled.current = true
    stop()
  }
  async function preview(tool: Tool, key: string, unsaved = false) {
    const next = fresh(key, tool)
    next.unsaved = unsaved
    next.tested = await request({ action: 'test', source: tool.source })
    try {
      const value = await request({ action: 'run', source: tool.source, values: tool.spec.example })
      next.result = renderResult(tool.spec, value)
      next.stamp = JSON.stringify(next.values)
    } catch (e) {
      if (cancelled.current) throw e
      next.error = problem(e)[lang]
    }
    if (next.tested.some((c) => !c.pass)) next.mode = 'tests'
    return next
  }
  function select(id: string) {
    if (loading.current) return
    fail('')
    say('')
    const found = tabs.find((x) => x.key === id)
    if (found) {
      if (found.tested === undefined) {
        void work(t('Loading tool…', '正在载入工具…'), async () =>
          add(await preview(found.tool, found.key)),
        )
      } else setActive(id)
      return
    }
    if (!inBox && own(examples, id))
      void work(t('Loading example…', '正在载入示例…'), async () => {
        const tool = await request({ action: 'inspect', source: examples[id] })
        add(await preview(tool, id))
      })
  }
  async function openBox(items: BoxItem[], initial = false) {
    const docs: Doc[] = []
    for (const { id, source } of items) {
      const tool = matchTool(id, await request({ action: 'inspect', source }))
      docs.push(fresh(initial ? 'box:' + id : 'user:' + ++counter.current, tool))
    }
    // Register the set together only after every definition is valid.
    // Check and run the example of each tool when first selected.
    docs[0] = await preview(docs[0].tool, docs[0].key)
    setTabs((all) => [...all, ...docs])
    setActive(docs[0].key)
    if (!initial) say(t('Toolbox opened · ', '工具箱已载入 · ') + docs.length)
  }
  function buildBox(choices: Choice[]) {
    void work(
      t('Checking toolbox…', '正在校验工具箱…'),
      async () => {
        const tools: Tool[] = []
        for (const { id, source } of choices) {
          progress(tools.length + 1 + ' / ' + choices.length + ' · ' + id)
          try {
            const tool = matchTool(id, await request({ action: 'inspect', source }))
            await request({ action: 'verify', source })
            tools.push(tool)
          } catch (e) {
            const p = problem(e)
            throw new ToolError(p.code, id + ' · ' + p.en, id + ' · ' + p.zh)
          }
        }
        save('toolbox.html', page(assets(), tools, lang), 'text/html;charset=utf-8')
        setTabs((all) =>
          all.map((d) =>
            choices.some((x) => x.key === d.key && x.source === d.source) ? { ...d, unsaved: false } : d,
          ),
        )
        dialog(null)
        say(t('Toolbox download started · ', '工具箱下载已开始 · ') + tools.length)
      },
      formFail,
    )
  }
  async function importSource(source: string, origin: 'created' | 'opened' | 'app' = 'created') {
    const raw =
      origin === 'opened' ? readArtifact(source) : origin === 'app' ? source : readSource(source)
    if (Array.isArray(raw)) return openBox(raw)
    const tool = await request({ action: 'inspect', source: raw })
    const d = await preview(tool, 'user:' + ++counter.current, origin === 'created')
    add(d)
    dialog(null)
    if (origin !== 'app')
      say(t('Tool loaded. Review the checks before exporting.', '工具已载入，导出前请查看测试结果。'))
  }
  function create(source: string) {
    void work(t('Checking your tool…', '正在检查工具…'), () => importSource(source), formFail)
  }
  function openFile(f: File) {
    void work(t('Opening tool…', '正在打开工具…'), async () => {
      const raw = await fileText(f, limits.html)
      if (!cancelled.current) await importSource(raw, 'opened')
    })
  }
  function apply() {
    if (!doc) return
    if (!editing) {
      check()
      return
    }
    void work(
      t('Checking edits…', '正在核对修改…'),
      async () => {
        const tool = await request({ action: 'inspect', source: readSource(doc.source) })
        const sourceTab = doc.key.startsWith('user:') ? doc.key : 'user:' + ++counter.current
        const next = await preview(tool, sourceTab, true)
        if (sourceTab !== doc.key) patch({ source: doc.tool.source, error: undefined })
        add(next)
        if (!next.error && next.mode === 'run')
          say(t('Applied. Example and checks passed.', '已应用，示例和测试均通过。'))
      },
      (e) => patch({ error: e }),
    )
  }
  function edited() {
    if (!editing) return false
    patch({ mode: 'source' })
    fail(t('Apply or discard your source edits first.', '请先应用或撤销源码修改。'))
    return true
  }
  function go(mode: Mode) {
    if (mode !== 'source' && edited()) return
    fail('')
    patch({ mode, preview: undefined })
  }
  function run(next?: Doc['values']) {
    if (!doc || edited()) return
    void work(
      t('Running locally…', '正在本机运行…'),
      async () => {
        const values = formArguments(doc.tool.spec, next ?? doc.values)
        const result = await request({ action: 'run', source: doc.tool.source, values })
        patch({
          result: renderResult(doc.tool.spec, result),
          stamp: JSON.stringify(next ?? doc.values),
          error: undefined,
        })
        if (window.innerWidth <= 760)
          requestAnimationFrame(() =>
            document.querySelector('.outPane')?.scrollIntoView({ block: 'nearest' }),
          )
      },
      (error) => patch({ error, stamp: undefined }),
    )
  }
  function check() {
    if (!doc || edited()) return
    void work(t('Testing…', '正在测试…'), async () => {
      const tested = await request({ action: 'test', source: doc.tool.source })
      patch({ tested, mode: 'tests', error: undefined })
    })
  }
  function exportApp(asSkill = false) {
    if (!doc || edited()) return
    void work(t('Checking before export…', '正在核对导出内容…'), async () => {
      const tested = await request({ action: 'test', source: doc.tool.source })
      patch({ tested })
      if (tested.some((r) => !r.pass)) {
        patch({ mode: 'tests' })
        throw new ToolError(
          'TEST_FAILED',
          'Fix failing tests before export.',
          '请修复未通过的测试再导出。',
        )
      }
      await request({ action: 'run', source: doc.tool.source, values: doc.tool.spec.example })
      dialog(asSkill ? 'skill' : 'export')
    })
  }
  function addFiles(fs: File[]) {
    if (!doc || edited()) return
    try {
      const files = [...doc.files, ...fs]
      planBatch(files.map((f) => f.size))
      patch({
        mode: 'batch',
        files,
        entries: [],
        preview: undefined,
        batchFault: undefined,
        error: undefined,
      })
      fail('')
    } catch (e) {
      fail(problem(e)[lang])
    }
  }
  function batch(failedOnly = false) {
    if (!doc || edited()) return
    void work(
      t('Starting batch…', '准备批处理…'),
      async () => {
        const params = batchOptions(doc.tool.spec, formArguments(doc.tool.spec, doc.values, true))
        const entries: Entry[] = []
        let total = failedOnly ? doc.entries.reduce((sum, entry) => sum + entry.size, 0) : 0
        const { files } = doc
        planBatch(files.map((f) => f.size))
        patch({ error: undefined, batchFault: undefined })
        for (const [i, f] of files.entries()) {
          if (cancelled.current) break
          progress(t('Running locally · ', '本机运行 · ') + (i + 1) + ' / ' + files.length)
          let entry = doc.entries[i]
          if (!failedOnly || !entry || entry.error) {
            try {
              need(f.size <= limits.input, 'File exceeds 2 MiB.', '文件超过 2 MiB。')
              const item = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }
              if (cancelled.current) break
              entry = await request({
                action: 'file',
                source: doc.tool.source,
                params,
                index: i,
                item,
                lang,
              })
              need(
                total + entry.size <= limits.total,
                'Batch outputs reached 48 MiB.',
                '批量输出已到 48 MiB 上限。',
              )
              total += entry.size
            } catch (e) {
              if (cancelled.current) break
              entry = { name: f.name, error: problem(e)[lang], size: 0, result: '', file: '' }
            }
          }
          entries.push(entry)
        }
        if (cancelled.current) {
          for (let i = entries.length; i < files.length; i++)
            entries.push(
              (failedOnly && doc.entries[i]) || {
                name: files[i].name,
                error: t('Not run', '未运行'),
                size: 0,
                result: '',
                file: '',
              },
            )
        }
        patch({ entries, preview: undefined })
      },
      (e) => patch({ batchFault: e }),
    )
  }
  useEffect(() => {
    if (solo || inBox || record.dataset.v !== '1')
      void work(t('Opening app…', '打开应用…'), async () => {
        const source = unpack(
          record.textContent!,
          record.getAttribute('data-sha256')!,
          record.dataset.v ?? '',
        )
        if (Array.isArray(source)) await openBox(source, true)
        else await importSource(source, 'app')
      })
    else select(initialTool)
    return () => stop()
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])
  useEffect(() => {
    if (solo || inBox || !active || !/^https?:$/.test(location.protocol)) return
    // Keep direct links to built-ins bookmarkable. Custom tool IDs and inputs stay out of URLs.
    const next = '#' + lang + (own(examples, active) ? '/' + active : '')
    if (location.hash !== next) history.replaceState(null, '', next)
  }, [lang, active])
  useEffect(() => {
    if (solo || inBox) return
    // Follow a second studio link pasted into this tab without throwing away
    // open tools or their in-memory edits. Fragments can only name built-ins.
    const follow = () => {
      if (loading.current || document.querySelector('dialog[open]')) return
      const [language, id] = location.hash.slice(1).split('/')
      if (language !== 'zh' && language !== 'en') return
      localize(language)
      if (id && own(examples, id)) select(id)
    }
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [lang, tabs])
  useEffect(() => {
    if (!message) return
    const clock = setTimeout(() => say(''), 3400)
    return () => clearTimeout(clock)
  }, [message])
  useLayoutEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (tabs.some((d) => d.source !== d.tool.source || d.unsaved)) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const keys = (e: KeyboardEvent) => {
      if (
        modal ||
        document.querySelector('dialog[open]') ||
        loading.current ||
        !doc ||
        e.key !== 'Enter' ||
        !(e.ctrlKey || e.metaKey)
      )
        return
      e.preventDefault()
      if (doc.mode === 'run') run()
      if (doc.mode === 'source') apply()
      if (doc.mode === 'tests') check()
    }
    const destination = (e: DragEvent) => {
      if (!(e.target instanceof Element)) return
      return e.target.closest<HTMLElement>('[data-input]')?.dataset.input
    }
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        if (!modal && !document.querySelector('dialog[open]') && !loading.current) {
          const k = destination(e)
          const field =
            k && doc && e.dataTransfer.items.length === 1 ? doc.tool.spec.inputs[k] : undefined
          const label = field && (lang === 'zh' ? (field.labelZh ?? field.label) : field.label)
          dropping(
            label ? t('Drop into ', '松开以载入 · ') + label : t('Drop files here', '松开以载入文件'),
          )
        }
      }
    }
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) dropping('')
    }
    const dropped = (e: DragEvent) => {
      e.preventDefault()
      dropping('')
      if (loading.current || modal || document.querySelector('dialog[open]') || !e.dataTransfer) return
      const fs = Array.from(e.dataTransfer.files)
      if (!fs.length) return
      if (!solo && fs.length === 1 && /\.(tool\.js|html)$/i.test(fs[0].name)) {
        openFile(fs[0])
        return
      }
      const target = destination(e)
      if (doc && (doc.mode === 'run' || (doc.mode === 'batch' && target)) && fs.length === 1) {
        const primary = Object.keys(doc.tool.spec.inputs)[0]
        void work(t('Reading input…', '正在读取输入…'), async () => {
          const text = await fileText(fs[0])
          if (!cancelled.current) patch(fieldChange(doc, target ?? primary, text))
        })
      } else addFiles(fs)
    }
    window.addEventListener('beforeunload', before)
    window.addEventListener('keydown', keys)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', dropped)
    return () => {
      window.removeEventListener('beforeunload', before)
      window.removeEventListener('keydown', keys)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', dropped)
    }
  }, [doc, lang, tabs, modal])
  const open = () => file.current?.click()
  return (
    <Language.Provider value={lang}>
      <div id="top" class={solo ? 'solo' : 'studio'}>
        <Header
          solo={solo}
          toggle={() => localize(lang === 'zh' ? 'en' : 'zh')}
          help={() => dialog('help')}
          open={open}
        />
        <main class="wrap">
          {!solo &&
            (inBox ? (
              <section class="boxHero">
                <h1>{t('Project toolbox', '项目工具箱')}</h1>
                <span>
                  {tabs.filter((d) => d.key.startsWith('box:')).length}{' '}
                  {t('tools in this file', '个随附工具')}
                </span>
              </section>
            ) : (
              <Hero />
            ))}
          <div class="layout">
            {!solo && (
              <Library
                active={active}
                tabs={tabs}
                select={select}
                create={() => dialog('create')}
                inBox={inBox}
                bundle={() => dialog('box')}
                open={open}
              />
            )}
            <div class="board" aria-busy={!!busy}>
              {error && (
                <div class="appError" role="alert">
                  <I icon={TriangleAlert} />
                  <span>{error}</span>
                  {doc && (
                    <IconButton icon={X} title={t('Dismiss', '关闭提示')} action={() => fail('')} />
                  )}
                </div>
              )}
              {doc && (
                <>
                  <WorkspaceTitle doc={doc} go={go} pack={() => exportApp()} solo={solo} />
                  <div class="surface" key={doc.key}>
                    {doc.mode === 'run' ? (
                      <PlayView doc={doc} patch={patch} run={run} receive={addFiles} />
                    ) : doc.mode === 'source' ? (
                      <SourceView doc={doc} patch={patch} apply={apply} create={() => dialog('adapt')} />
                    ) : doc.mode === 'tests' ? (
                      <TestsView
                        doc={doc}
                        test={check}
                        source={() => go('source')}
                        repair={() => dialog('repair')}
                      />
                    ) : doc.mode === 'connect' ? (
                      <ConnectView doc={doc} exportApp={exportApp} />
                    ) : (
                      <BatchView doc={doc} patch={patch} add={addFiles} start={batch} />
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
        <Footer solo={solo} />
        <input
          ref={file}
          type="file"
          hidden
          aria-label={t('Tool file', '工具文件')}
          accept=".js,.html,.txt"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (f) openFile(f)
          }}
        />
        {modal === 'box' && (
          <BoxDialog
            tabs={tabs}
            active={active}
            inBox={inBox}
            busy={busy}
            fault={formFault}
            close={() => {
              if (loading.current) cancel()
              dialog(null)
            }}
            stop={cancel}
            build={buildBox}
          />
        )}
        {modal === 'help' && <GuideDialog close={() => dialog(null)} />}
        {(modal === 'create' || modal === 'adapt' || modal === 'repair') && (
          <CreateDialog
            busy={busy}
            stop={cancel}
            close={() => {
              if (loading.current) cancel()
              dialog(null)
            }}
            initial={modal !== 'create' ? doc?.source : undefined}
            firstGoal={modal === 'repair' ? repairGoal(doc?.tested ?? [], lang) : undefined}
            fault={formFault}
            load={create}
          />
        )}
        {(modal === 'export' || modal === 'skill') && doc && (
          <ExportDialog
            initialSkill={modal === 'skill'}
            doc={doc}
            close={() => dialog(null)}
            saved={() => {
              dialog(null)
              patch({ unsaved: false })
              say(t('Download started. Keep a copy of the file.', '下载已开始，请保留好文件。'))
            }}
          />
        )}
        {message && (
          <div class="toast" role="status">
            <I icon={Check} />
            {message}
          </div>
        )}
        {drop && (
          <div class="drop">
            <I icon={FileUp} size={42} />
            {drop}
          </div>
        )}
        {busy && !modal && (
          <div class="busy">
            <div role="status">
              <I icon={LoaderCircle} />
              {busy}
              <button class="quiet" onClick={cancel}>
                {t('Stop', '停止')}
              </button>
            </div>
          </div>
        )}
      </div>
    </Language.Provider>
  )
}
render(<App />, document.getElementById('root')!)
