import { useRef } from 'preact/hooks'
import {
  AlignLeft,
  ArrowDownToLine,
  FileUp,
  Play,
  RotateCcw,
  TriangleAlert,
  Check,
  WrapText,
} from 'lucide'
import { bytes, convert, display, primary, problem, type Field } from '../core/contract.ts'
import { I, CopyAction, IconButton, fileText, save, sizeLabel, useLang, useT } from './common.tsx'
import { ReviewAction } from './review.tsx'
import { ResultView } from './results.tsx'
import { fieldChange, fields, type Doc, type Change } from './model.ts'

function highlight(text: string) {
  if (text.length > 45000) return text
  const rx =
    /("(?:[^"\\]|\\.)*")|(\b(?:string|number|boolean|unknown|object|Array|ReadonlyArray|never)\b)|(\b(?:true|false|null|readonly|type|export)\b)|(\b\d+(?:\.\d+)?\b)/g
  const result = []
  let n = 0
  for (const m of text.matchAll(rx)) {
    const next = m.index
    if (next > n) result.push(text.slice(n, next))
    result.push(
      <span class={m[1] ? 'syntaxString' : m[2] ? 'syntaxType' : m[3] ? 'syntaxWord' : 'syntaxNumber'}>
        {m[0]}
      </span>,
    )
    n = next + m[0].length
  }
  result.push(text.slice(n))
  return result
}
export function CodeView({ text, label, language }: { text: string; label: string; language?: string }) {
  return (
    <pre class="codeView scroll" tabIndex={0} role="region" aria-label={label}>
      <code>
        {language && ['js', 'ts', 'json', 'tsx', 'jsx'].includes(language) ? highlight(text) : text}
      </code>
    </pre>
  )
}
export function CodeInput({
  value,
  label,
  onChange,
  rows = 12,
  readOnly = false,
  placeholder,
}: {
  value: string
  label: string
  onChange: (s: string) => void
  rows?: number
  readOnly?: boolean
  placeholder?: string
}) {
  const lineCount = value.split('\n', 6000).length
  const side = useRef<HTMLDivElement>(null)
  return (
    <div class="codeInput">
      {lineCount < 6000 && (
        <div class="lineNumbers" ref={side} aria-hidden="true">
          {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
        </div>
      )}
      <textarea
        class="scroll editor"
        readOnly={readOnly}
        rows={rows}
        wrap="off"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellcheck={false}
        value={value}
        aria-label={label}
        placeholder={placeholder}
        onScroll={(e) => {
          if (side.current) side.current.scrollTop = e.currentTarget.scrollTop
        }}
        onInput={(e) => onChange(e.currentTarget.value)}
      />
    </div>
  )
}
function FileButton({
  name,
  small = false,
  receive,
  multiple = false,
}: {
  name: string
  small?: boolean
  receive: (f: File[]) => void
  multiple?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        type="file"
        aria-label={name}
        hidden
        ref={input}
        multiple={multiple}
        onChange={(e) => {
          const fs = Array.from(e.currentTarget.files ?? [])
          e.currentTarget.value = ''
          if (fs.length) receive(fs)
        }}
      />
      <button
        type="button"
        class={small ? 'icon' : 'quiet'}
        aria-label={name}
        title={name}
        onClick={() => input.current?.click()}
      >
        <I icon={FileUp} size={16} />
        {!small && name}
      </button>
    </>
  )
}
function singleLabel(f: Field, l: string) {
  return l === 'zh' && f.labelZh ? f.labelZh : f.label
}
export function Fields({
  doc,
  patch,
  omitFirst = false,
  receive,
  review,
}: {
  doc: Doc
  patch: Change
  review?: (key: string, value: string) => void
  omitFirst?: boolean
  receive?: (fs: File[]) => void
}) {
  const { tool, values } = doc,
    { spec } = tool
  const t = useT(),
    lang = useLang()
  const main = primary(spec)
  function set(k: string, value: string) {
    patch(fieldChange(doc, k, value))
  }
  const load = async (k: string, f: File) => {
    try {
      set(k, await fileText(f))
    } catch (e) {
      patch({ error: problem(e)[lang] })
    }
  }
  function format(k: string) {
    try {
      set(k, display(convert(spec.inputs[k], values[k], k)))
    } catch (e) {
      patch({ error: problem(e)[lang] })
    }
  }
  const entries = Object.entries(spec.inputs).filter(([k]) => !(omitFirst && k === main))
  if (!entries.length) return null
  return (
    <div class={'fields' + (omitFirst ? ' params' : '')}>
      {entries.map(([k, f]) => {
        const name = singleLabel(f, lang)
        const large = f.type === 'json' || f.type === 'text'
        const v = values[k] ?? ''
        const id = 'field-' + k
        return (
          <div
            key={k}
            data-input={large ? k : undefined}
            class={'field ' + (large ? 'long' : f.type) + (k === main ? ' mainField' : '')}
          >
            {large ? (
              <div class="fieldTitle">
                <span>{name}</span>
                <div class="rowActions">
                  {f.editor && v !== 'null' && f.default === null && (
                    <IconButton
                      title={t('Clear review', '清空修改稿')}
                      icon={RotateCcw}
                      action={() => set(k, 'null')}
                    />
                  )}
                  {f.type === 'json' && (
                    <IconButton
                      title={t('Format JSON', '格式化 JSON') + ' · ' + name}
                      icon={AlignLeft}
                      action={() => format(k)}
                    />
                  )}
                  <FileButton
                    name={k === main ? t('Load file', '载入文件') : t('Load ', '载入') + name}
                    small={k !== main}
                    multiple={k === main}
                    receive={(fs) => {
                      if (k === main && receive && fs.length > 1) receive(fs)
                      else void load(k, fs[0])
                    }}
                  />
                </div>
              </div>
            ) : (
              <label class={f.type === 'boolean' ? 'bool' : ''} for={id}>
                {f.type === 'boolean' && (
                  <input
                    type="checkbox"
                    id={id}
                    checked={v === 'true'}
                    onChange={(e) => set(k, String(e.currentTarget.checked))}
                  />
                )}
                {name}
              </label>
            )}
            {large ? (
              <CodeInput
                value={v}
                label={name}
                onChange={(s) => set(k, s)}
                rows={entries.filter(([, f]) => ['text', 'json'].includes(f.type)).length > 1 ? 6 : 12}
                placeholder={
                  f.type === 'json'
                    ? t('Paste JSON or drop a file', '粘贴 JSON 或拖入文件')
                    : t('Paste text or drop a file', '粘贴文本或拖入文件')
                }
              />
            ) : f.type === 'select' ? (
              <select id={id} value={v} onChange={(e) => set(k, e.currentTarget.value)}>
                {v === '' && (
                  <option value="" disabled>
                    {t('Choose…', '请选择')}
                  </option>
                )}
                {f.options?.map((o) => (
                  <option value={o}>{o}</option>
                ))}
              </select>
            ) : f.type === 'number' ? (
              <input
                id={id}
                type="number"
                value={v}
                min={f.min}
                max={f.max}
                step={f.integer ? 1 : 'any'}
                onInput={(e) => set(k, e.currentTarget.value)}
              />
            ) : f.type === 'string' ? (
              <input
                id={id}
                type="text"
                value={v}
                spellcheck={false}
                onInput={(e) => set(k, e.currentTarget.value)}
              />
            ) : null}
            {f.editor && review && (
              <ReviewAction raw={v} editor={f.editor} inline apply={(text) => review(k, text)} />
            )}
            {(f.description || (lang === 'zh' && f.descriptionZh)) && (
              <small>{lang === 'zh' ? (f.descriptionZh ?? f.description) : f.description}</small>
            )}
          </div>
        )
      })}
    </div>
  )
}
export function Warning({ text }: { text?: string }) {
  return text ? (
    <div class="warning" role="alert">
      <I icon={TriangleAlert} />
      <span>{text}</span>
    </div>
  ) : null
}
export function PlayView({
  doc,
  patch,
  run,
  receive,
}: {
  doc: Doc
  patch: Change
  run: (next?: Doc['values']) => void
  receive: (fs: File[]) => void
}) {
  const t = useT(),
    spec = doc.tool.spec
  const has = doc.result !== undefined
  const stale = has && JSON.stringify(doc.values) !== doc.stamp
  const current = has && !stale
  const review = (k: string, text: string) => {
    const next = fieldChange(doc, k, text)
    patch(next)
    run(next.values)
  }
  const target = Object.entries(spec.inputs).find(([, f]) => f.editor)
  const filename = spec.output.filename
  const lang = filename.split('.').at(-1)
  return (
    <div class="playGrid">
      <div class="inPane">
        <Fields doc={doc} patch={patch} receive={receive} review={review} />
        <Warning text={doc.error} />
        <div class="playFooter">
          <button
            type="button"
            class="quiet"
            onClick={() =>
              patch({
                values: fields(spec),
                error: undefined,
                changed: false,
                entries: [],
                batchFault: undefined,
                preview: undefined,
              })
            }
          >
            <I icon={RotateCcw} size={15} />
            {t('Reset example', '恢复示例')}
          </button>
          <button
            class="primary runButton"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            onClick={() => run()}
          >
            <I icon={Play} size={16} />
            {t('Run tool', '运行工具')}
            <kbd aria-hidden="true">{/Mac|iPhone|iPad/i.test(navigator.platform) ? '⌘' : 'Ctrl'} ↵</kbd>
          </button>
        </div>
      </div>
      <section class="outPane" aria-label={t('Result', '输出结果')}>
        <div class="outHeader">
          <div class="fileLabel">
            <i />
            {filename}
          </div>
          <div class="rowActions">
            <CopyAction
              value={doc.result ?? ''}
              title={t('Copy result', '复制结果')}
              disabled={!current}
            />
            <IconButton
              title={t('Download result', '下载结果')}
              action={() => save(filename, doc.result!)}
              icon={ArrowDownToLine}
              disabled={!current}
            />
          </div>
        </div>
        {current && spec.output.type === 'json' && target && (
          <ReviewAction
            raw={doc.result!}
            editor={target[1].editor!}
            apply={(text) => review(target[0], text)}
          />
        )}
        {has ? (
          <ResultView text={doc.result!} spec={spec.output}>
            <CodeView text={doc.result!} label={t('Output', '输出')} language={lang} />
          </ResultView>
        ) : (
          <div class="emptyResult">
            <I icon={WrapText} size={28} />
            <span>{t('Run your tool to see the result.', '运行工具后结果将显示在这里。')}</span>
          </div>
        )}
        <div class="outFooter" role="status">
          {stale ? (
            <span class="stale">
              {t('Input changed. Run again to update.', '已修改输入，请重新运行。')}
            </span>
          ) : has ? (
            <>
              <span class="ok">
                <I icon={Check} size={14} />
                {t('Completed', '已完成')}
              </span>
              <span>{sizeLabel(bytes(doc.result!))}</span>
            </>
          ) : (
            <span>{t('Waiting for input', '等待输入')}</span>
          )}
        </div>
      </section>
    </div>
  )
}
