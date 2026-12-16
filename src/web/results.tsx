import { useMemo, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChartNoAxesCombined,
  Table2,
} from 'lucide'
import { asText, cell, resultView, tableRows, type Pair, type Report, type Table } from '../core/view.ts'
import { own, type Json, type Lang, type Output } from '../core/contract.ts'
import { I, IconButton, useLang, useT } from './common.tsx'

function caption(spec: Output, lang: Lang, key: string) {
  const field = spec.fields && own(spec.fields, key) ? spec.fields[key] : undefined
  return (lang === 'zh' && field?.labelZh) || field?.label || key || '""'
}

function FilterBar({
  query,
  filter,
  total,
  count,
  page,
  perPage,
  go,
}: {
  query: string
  filter: (s: string) => void
  total: number
  count: number
  page: number
  perPage: number
  go: (n: number) => void
}) {
  const t = useT()
  const pages = Math.max(1, Math.ceil(count / perPage))
  return (
    <div class="viewFilter">
      <input
        type="search"
        aria-label={t('Filter results', '筛选结果')}
        placeholder={t('Filter results', '筛选结果')}
        value={query}
        onInput={(e) => {
          filter(e.currentTarget.value)
          go(0)
        }}
      />
      <span role="status">
        {count} / {total}
      </span>
      {pages > 1 && (
        <div class="viewPager">
          <IconButton
            icon={ChevronLeft}
            title={t('Previous results', '上一页结果')}
            disabled={!page}
            action={() => go(page - 1)}
          />
          {page + 1} / {pages}
          <IconButton
            icon={ChevronRight}
            title={t('Next results', '下一页结果')}
            disabled={page >= pages - 1}
            action={() => go(page + 1)}
          />
        </div>
      )}
    </div>
  )
}
const displayCell = (v: Json | undefined) => (v === undefined ? '—' : v === '' ? '""' : asText(v))
function TableView({ view, spec }: { view: Table; spec: Output }) {
  const t = useT(),
    lang = useLang()
  const [query, filter] = useState(''),
    [page, go] = useState(0)
  const [sort, order] = useState<{ index: number; asc: boolean }>()
  const perPage = 20
  const rows = useMemo(() => tableRows(view, query, sort), [query, sort, view])
  return (
    <div class="tableResult">
      <FilterBar
        query={query}
        filter={filter}
        total={view.rows.length}
        count={rows.length}
        page={page}
        perPage={perPage}
        go={go}
      />
      {rows.length ? (
        <div
          class="tableWrap scroll"
          tabIndex={0}
          role="region"
          aria-label={t('Result rows', '结果行')}
          key={page}
        >
          <table aria-label={t('Output table', '输出表格')}>
            <thead>
              <tr>
                {view.columns.map(({ root, child }, index) => {
                  const text =
                    caption(spec, lang, root) + (child === undefined ? '' : ' › ' + (child || '""'))
                  const active = sort?.index === index
                  return (
                    <th
                      scope="col"
                      aria-sort={active ? (sort.asc ? 'ascending' : 'descending') : 'none'}
                    >
                      <button
                        onClick={() => {
                          go(0)
                          order(
                            !active
                              ? { index, asc: true }
                              : sort.asc
                                ? { index, asc: false }
                                : undefined,
                          )
                        }}
                      >
                        {text}
                        <I size={14} icon={active ? (sort.asc ? ArrowUp : ArrowDown) : ArrowUpDown} />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * perPage, (page + 1) * perPage).map((row) => (
                <tr>
                  {view.columns.map((c) => (
                    <td>{displayCell(cell(row, c))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p class="noMatches">{t('No matching rows.', '没有匹配行。')}</p>
      )}
    </div>
  )
}

function Comparison({ data }: { data: Pair }) {
  const t = useT()
  const { before, after, pairs, delta } = data
  const largest = Math.max(before, after)
  return (
    <>
      <div class="comparePair">
        <b>
          <span class="visuallyHidden">{t('Before', '之前')}</span>
          {before}
        </b>
        <I icon={ArrowRight} size={14} />
        <b>
          <span class="visuallyHidden">{t('After', '之后')}</span>
          {after}
        </b>
      </div>
      {before >= 0 && after >= 0 && largest > 0 && (
        <div aria-hidden="true" class="pairBars">
          <i style={{ width: 100 * (before / largest) + '%' }} />
          <i style={{ width: 100 * (after / largest) + '%' }} />
        </div>
      )}
      {(delta !== undefined || pairs !== undefined) && (
        <small>
          {delta !== undefined && (
            <span>
              Δ {delta > 0 ? '+' : ''}
              {delta}
            </span>
          )}
          {pairs !== undefined && (
            <span>
              {pairs}
              {t(' pairs', ' 对')}
            </span>
          )}
        </small>
      )}
    </>
  )
}
function ReportView({ view, spec }: { view: Report; spec: Output }) {
  const t = useT(),
    lang = useLang()
  const [query, filter] = useState(''),
    [page, go] = useState(0)
  const total = view.groups.reduce((n, g) => n + g.values.length, 0)
  const perPage = 30
  const rows = useMemo(() => {
    const term = query.toLowerCase().trim()
    return view.groups.map((group) => ({
      ...group,
      values: term ? group.values.filter((v) => asText(v).toLowerCase().includes(term)) : group.values,
    }))
  }, [view, query])
  const count = rows.reduce((n, g) => n + g.values.length, 0)
  const start = page * perPage,
    end = start + perPage
  let n = 0
  return (
    <div class="reportResult">
      {total > perPage && (
        <FilterBar
          query={query}
          filter={filter}
          total={total}
          count={count}
          page={page}
          perPage={perPage}
          go={go}
        />
      )}
      <div
        tabIndex={0}
        role="region"
        aria-label={t('Report details', '报告明细')}
        class="reportContent scroll"
        key={page}
      >
        {view.metrics.length > 0 && (
          <dl class="reportMetrics">
            {view.metrics.map(({ key, value }) => (
              <div>
                <dt>{caption(spec, lang, key)}</dt>
                <dd>
                  {typeof value === 'object' && value !== null ? (
                    <Comparison data={value} />
                  ) : (
                    <b>{displayCell(value)}</b>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {rows.length > 0 && (
          <dl class="reportLists">
            {rows.map(({ key, values }) => {
              const lo = n
              n += values.length
              const slice = values.slice(Math.max(0, start - lo), Math.max(0, end - lo))
              if (!slice.length && (values.length || page > 0 || query)) return null
              const tone = spec.fields && own(spec.fields, key) ? spec.fields[key].tone : undefined
              return (
                <div class={tone ?? ''}>
                  <dt>
                    {caption(spec, lang, key)}
                    <b>{values.length}</b>
                  </dt>
                  <dd>
                    {slice.map((v) => (
                      <code>{displayCell(v)}</code>
                    ))}
                  </dd>
                </div>
              )
            })}
          </dl>
        )}
        {!!query && !count && <p class="noMatches">{t('No matching entries.', '没有匹配的条目。')}</p>}
      </div>
    </div>
  )
}

export function ResultView({
  text,
  spec,
  children,
}: {
  text: string
  spec: Output
  children: ComponentChildren
}) {
  const view = useMemo(() => resultView(text, spec), [text, spec])
  const [raw, toggle] = useState(false)
  const t = useT()
  if (!view) return <>{children}</>
  const report = view.type === 'report'
  return (
    <>
      <div class="viewSelector">
        <button aria-pressed={!raw} onClick={() => toggle(false)}>
          <I size={15} icon={report ? ChartNoAxesCombined : Table2} />
          {report ? t('Report', '报告') : t('Table', '表格')}
        </button>
        <button aria-pressed={raw} onClick={() => toggle(true)}>
          JSON
        </button>
        {!raw && report && view.metrics.some((v) => v.value !== null && typeof v.value === 'object') && (
          <span>{t('Before → After', '之前 → 之后')}</span>
        )}
      </div>
      {raw ? (
        children
      ) : report ? (
        <ReportView view={view} spec={spec} key={text} />
      ) : (
        <TableView view={view} spec={spec} key={text} />
      )}
    </>
  )
}
