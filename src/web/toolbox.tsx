import { useState } from 'preact/hooks'
import { Download, LoaderCircle, SquareLibrary } from 'lucide'
import { examples } from '../catalog.ts'
import { hash, limits } from '../core/contract.ts'
import { catalog, I, label, Modal, Tile, useLang, useT } from './common.tsx'
import type { Doc } from './model.ts'
import { Warning } from './play.tsx'

export type Choice = { key: string; id: string; source: string }
export function BoxDialog({
  tabs,
  active,
  inBox,
  busy,
  fault,
  close,
  build,
  stop,
}: {
  tabs: Doc[]
  active: string
  inBox: boolean
  busy: string
  fault: string
  close: () => void
  build: (choices: Choice[]) => void
  stop: () => void
}) {
  const t = useT(),
    lang = useLang()
  const custom = tabs
    .filter((d) => d.key.includes(':'))
    .map((d) => ({
      key: d.key,
      id: d.tool.spec.id,
      source: d.tool.source,
      name: label(d.tool.spec, lang),
      dirty: d.tool.source !== d.source,
    }))
  const builtins = inBox
    ? []
    : catalog.map(({ id, ...titles }) => ({
        key: id,
        id,
        source: examples[id],
        name: titles[lang],
        dirty: tabs.some((d) => d.key === id && d.source !== d.tool.source),
      }))
  const items = [...custom, ...builtins]
  const [selected, choose] = useState(
    () =>
      new Set(
        items
          .filter(
            (x) =>
              !x.dirty &&
              (inBox && active.startsWith('box:') ? x.key.startsWith('box:') : x.key === active),
          )
          .map((x) => x.key),
      ),
  )
  const chosen = items.filter((item) => selected.has(item.key))
  const duplicate = chosen.find((x, i) => chosen.findIndex((y) => x.id === y.id) !== i)
  const error = duplicate ? t('Choose one version of ', '请只选择一个版本 · ') + duplicate.id : ''
  const [changed, changedSelection] = useState(false)
  return (
    <Modal title={t('Project toolbox', '项目工具箱')} close={close}>
      <p class="boxLead">
        {t(
          'Share several tools in one offline HTML file. Open it in a browser or serve the selected tools together over MCP.',
          '把常用工具放进同一份离线 HTML。双击文件即可打开，也能通过 MCP 一次接入所选工具。',
        )}
      </p>
      <div class="boxChoices scroll">
        {items.map((item) => {
          const checked = selected.has(item.key)
          return (
            <div key={item.key} class={checked ? 'choice picked' : 'choice'}>
              <label>
                <input
                  type="checkbox"
                  aria-label={item.name + ' · ' + item.id}
                  checked={checked}
                  disabled={!!busy || item.dirty || (!checked && chosen.length >= limits.toolbox)}
                  onChange={() => {
                    const next = new Set(selected)
                    if (checked) next.delete(item.key)
                    else next.add(item.key)
                    choose(next)
                    changedSelection(true)
                  }}
                />
                <Tile id={item.id} />
                <span class="choiceTitle">
                  <strong>{item.name}</strong>
                  <small>
                    {item.dirty
                      ? t('Apply your edits first', '请先应用源码修改')
                      : item.id + ' · ' + hash(item.source).slice(0, 8)}
                  </small>
                </span>
              </label>
              <details>
                <summary>{t('Source', '源码')}</summary>
                <pre tabIndex={0}>{item.source}</pre>
              </details>
            </div>
          )
        })}
      </div>
      <p class="soft">
        {t(
          'Includes source, defaults, examples and tests. Check them before sharing. Your session inputs, files and results stay out.',
          '包含源码、默认值、示例和测试，分享前请检查。不会带上本次输入、文件和结果。',
        )}
      </p>
      <Warning text={error || (!changed ? fault : '')} />
      {busy && (
        <p class="boxStatus" role="status">
          <I icon={LoaderCircle} />
          {busy}
        </p>
      )}
      <div class="dialogFooter">
        <strong class="boxCounter" role="status" title={t('Up to 20 tools', '最多 20 个工具')}>
          <I icon={SquareLibrary} />
          {chosen.length} / {items.length} {t('selected', '已选')}
        </strong>
        {busy ? (
          <button class="quiet" onClick={stop}>
            {t('Stop', '停止')}
          </button>
        ) : (
          <button
            class="primary"
            disabled={!chosen.length || !!error}
            onClick={() => {
              changedSelection(false)
              build(chosen)
            }}
          >
            <I icon={Download} />
            {t('Check and download', '校验并下载')}
          </button>
        )}
      </div>
    </Modal>
  )
}
