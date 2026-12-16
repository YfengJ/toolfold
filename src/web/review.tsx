import { createPortal } from 'preact/compat'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { Download, TableProperties, RotateCcw, Check, ChevronLeft, ChevronRight } from 'lucide'
import { asReview, revise, type Review } from '../core/review.ts'
import { bytes, display, limits, type RowEditor } from '../core/contract.ts'
import { I, IconButton, Modal, save, useT } from './common.tsx'

function ReviewEditor({
  review,
  inline,
  close,
  apply,
}: {
  review: Review
  inline: boolean
  close: () => void
  apply: (text: string) => void
}) {
  const t = useT(),
    [query, search] = useState(''),
    [edits, change] = useState(new Map<string, string>()),
    [page, select] = useState(0)
  const [discard, ask] = useState(false),
    [saved, mark] = useState(false),
    [error, warn] = useState('')
  const {
    items,
    editor: { field },
  } = review
  const caption = (key: string) =>
    t(key, key === 'after' ? '修改后' : key === 'before' ? '原值' : key === 'source' ? '原文' : key)
  const matches = useMemo(() => {
    const q = query.toLowerCase().trim()
    return q
      ? items.filter(
          ([key, row]) =>
            key.toLowerCase().includes(q) ||
            Object.values(row).some((text) =>
              String(text ?? '')
                .toLowerCase()
                .includes(q),
            ),
        )
      : items
  }, [query, items])
  const perPage = 6
  const pages = Math.max(1, Math.ceil(matches.length / perPage))
  function update(key: string, value: string, initial: string) {
    const next = new Map(edits)
    if (value === initial) next.delete(key)
    else next.set(key, value)
    change(next)
    mark(false)
    ask(false)
    warn('')
  }
  function result(download: boolean) {
    const value = revise(review, edits)
    const compact = JSON.stringify(value)
    if (bytes(compact) > limits.input) {
      warn(t('Edits exceed 2 MiB. Use a smaller review file.', '修改稿超过 2 MiB，请拆成更小的文件。'))
      return
    }
    const formatted = display(value)
    const text = bytes(formatted) <= limits.input ? formatted : compact
    if (download) {
      save('review.json', text, 'application/json')
      mark(true)
      ask(false)
    } else apply(text)
  }
  useEffect(() => {
    if (!edits.size || saved) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [edits, saved])
  return (
    <Modal
      title={t('Review rows', '逐条校对')}
      close={() => (edits.size && !saved ? ask(true) : close())}
      wide
    >
      <div class="reviewFind">
        <input
          type="search"
          autoFocus
          placeholder={t('Search keys and original text', '搜索键和原文')}
          aria-label={t('Search rows', '搜索条目')}
          value={query}
          onInput={(e) => {
            search(e.currentTarget.value)
            select(0)
          }}
        />
        <span role="status">
          {matches.length} / {items.length} · {edits.size}
          {t(' edited', ' 处已修改')}
        </span>
      </div>
      <div class="reviewRows scroll" key={page + '/' + query}>
        {!matches.length && <p class="soft">{t('No rows match this search.', '没有匹配的条目。')}</p>}
        {matches.slice(page * perPage, page * perPage + perPage).map(([k, row]) => {
          const initial = String(row[field] ?? '')
          return (
            <div key={k} class={'reviewRow' + (edits.has(k) ? ' changed' : '')}>
              <div class="reviewKey">
                <strong>{k}</strong>
                {edits.has(k) && (
                  <IconButton
                    icon={RotateCcw}
                    title={t('Reset ', '还原 ') + k}
                    action={() => update(k, initial, initial)}
                  />
                )}
              </div>
              <dl>
                {Object.entries(row)
                  .filter(([name]) => name !== field)
                  .map(([name, value]) => (
                    <div key={name}>
                      <dt>{caption(name)}</dt>
                      <dd>{value === null ? '—' : String(value)}</dd>
                    </div>
                  ))}
              </dl>
              <label>
                <span>{caption(field)}</span>
                <textarea
                  rows={2}
                  aria-label={caption(field) + ' · ' + k}
                  spellcheck={false}
                  value={edits.get(k) ?? initial}
                  onInput={(e) => update(k, e.currentTarget.value, initial)}
                />
              </label>
            </div>
          )
        })}
      </div>
      {pages > 1 && (
        <div class="pager">
          <IconButton
            title={t('Previous page', '上一页')}
            icon={ChevronLeft}
            disabled={!page}
            action={() => select(page - 1)}
          />
          <span>
            {page + 1} / {pages}
          </span>
          <IconButton
            title={t('Next page', '下一页')}
            icon={ChevronRight}
            disabled={page + 1 >= pages}
            action={() => select(page + 1)}
          />
        </div>
      )}
      {inline && (
        <p class="soft">
          {t(
            'Only have the review file? Download review.json to send your edits back. Applying them requires the original inputs.',
            '只有校对稿时，下载 review.json 发回即可。合并需要原始输入。',
          )}
        </p>
      )}
      {error && (
        <p role="alert" class="warning">
          {error}
        </p>
      )}
      {discard ? (
        <div class="dialogFooter">
          <button class="quiet" onClick={() => ask(false)}>
            {t('Keep editing', '继续编辑')}
          </button>
          <button class="secondary" onClick={close}>
            {t('Discard changes', '放弃修改')}
          </button>
        </div>
      ) : (
        <div class="dialogFooter">
          <button class={inline ? 'primary' : 'quiet'} onClick={() => result(true)}>
            <I icon={Download} size={15} />
            {saved ? t('Saved', '已保存') : 'review.json'}
          </button>
          <button class={inline ? 'quiet' : 'primary'} onClick={() => result(false)}>
            <I icon={Check} size={16} />
            {t('Apply and run', '应用并运行')}
          </button>
        </div>
      )}
    </Modal>
  )
}
export function ReviewAction({
  raw,
  editor,
  apply,
  inline = false,
}: {
  raw: string
  editor: RowEditor
  apply: (text: string) => void
  inline?: boolean
}) {
  const t = useT()
  const [open, show] = useState(false)
  const review = useMemo(() => asReview(raw, editor), [raw, editor])
  if (!review) return null
  const label = t('Review rows', '逐条校对') + ' · ' + review.items.length
  return (
    <>
      <button class={inline ? 'openReview fieldReview' : 'openReview'} onClick={() => show(true)}>
        <I icon={TableProperties} />
        {label}
        <I icon={ChevronRight} />
      </button>
      {open &&
        createPortal(
          <ReviewEditor
            review={review}
            inline={inline}
            close={() => show(false)}
            apply={(v) => {
              show(false)
              apply(v)
            }}
          />,
          document.body,
        )}
    </>
  )
}
