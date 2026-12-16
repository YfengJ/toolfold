import { useRef } from 'preact/hooks'
import { zipSync } from 'fflate'
import { FileUp, Download, X, Play, Trash2, CloudOff, ChevronRight } from 'lucide'
import { I, IconButton, Modal, save, sizeLabel, useLang, useT } from './common.tsx'
import { Fields, CodeView, Warning } from './play.tsx'
import { primary, utf8 } from '../core/contract.ts'
import { summary } from '../core/batch.ts'
import type { Doc, Change } from './model.ts'

function download(doc: Doc) {
  const files: Record<string, Uint8Array> = Object.create(null)
  for (const e of doc.entries) if (!e.error) files[e.file] = utf8.encode(e.result)
  files['toolfold-report.json'] = utf8.encode(
    JSON.stringify(summary(doc.entries, doc.tool.hash), null, 2) + '\n',
  )
  save(doc.tool.spec.id + '-batch.zip', zipSync(files, { level: 0 }), 'application/zip')
}
export function BatchView({
  doc,
  patch,
  add,
  start,
}: {
  doc: Doc
  patch: Change
  add: (fs: File[]) => void
  start: (failedOnly: boolean) => void
}) {
  const t = useT(),
    lang = useLang()
  const { tool, files, entries, preview } = doc
  const upload = useRef<HTMLInputElement>(null)
  const field = tool.spec.inputs[primary(tool.spec)]
  const done = !!entries.length
  const failed = entries.filter((e) => e.error).length
  const item = preview == null ? undefined : entries[preview]
  return (
    <div class="batchGrid">
      <div>
        <h3>{t('One file per run', '逐个文件运行')}</h3>
        <p class="soft">
          {t('Each file replaces “', '每个文件都会替换「')}
          {lang === 'zh' && field.labelZh ? field.labelZh : field.label}
          {t('”. Other inputs stay fixed.', '」，其余输入保持不变。')}
        </p>
        <Fields doc={doc} patch={patch} omitFirst />
        <Warning text={doc.error || doc.batchFault} />
        <button class="primary full" onClick={() => start(false)} disabled={!files.length}>
          <I icon={Play} />
          {t('Run batch', '批量运行')}
          {files.length ? ' · ' + files.length : ''}
        </button>
        {done && (
          <>
            <button class="secondary full" onClick={() => download(doc)}>
              <I icon={Download} />
              {t('Results and report', '结果与报告')} .zip
            </button>
            {failed > 0 && (
              <button class="quiet full" onClick={() => start(true)}>
                {t('Retry failures', '重试失败项')} · {failed}
              </button>
            )}
          </>
        )}
      </div>
      <div>
        <input
          type="file"
          multiple
          hidden
          ref={upload}
          aria-label={t('Batch files', '批量文件')}
          onChange={(e) => {
            const f = Array.from(e.currentTarget.files ?? [])
            e.currentTarget.value = ''
            if (f.length) add(f)
          }}
        />
        <button
          class={'fileDrop' + (files.length ? ' short' : '')}
          onClick={() => upload.current?.click()}
        >
          <I icon={FileUp} size={26} />
          <strong>{t('Drop files here or browse', '将文件拖到这里或点击选择')}</strong>
          <small>
            {t(
              'Up to 200 UTF-8 files · 2 MiB each · 48 MiB total',
              '最多 200 个 UTF-8 文件 · 每个 2 MiB · 合计 48 MiB',
            )}
          </small>
        </button>
        {files.length > 0 ? (
          <div class="queue">
            <div class="rowTitle">
              <strong>
                {done
                  ? entries.length -
                    failed +
                    t(' succeeded · ', ' 成功 · ') +
                    failed +
                    t(' failed', ' 失败')
                  : files.length + t(' selected', ' 个待运行')}
              </strong>
              <button
                class="quiet"
                onClick={() => patch({ files: [], entries: [], batchFault: undefined })}
              >
                <I icon={Trash2} size={15} />
                {t('Clear', '清空')}
              </button>
            </div>
            <ol class="scroll">
              {files.map((f, i) => {
                const e = entries[i]
                return (
                  <li>
                    <span class="num">{String(i + 1).padStart(2, '0')}</span>
                    <span class="fileName" title={f.name}>
                      {f.name}
                    </span>
                    {e ? (
                      <button
                        class={'resultLink ' + (e.error ? 'fault' : '')}
                        onClick={() => patch({ preview: i })}
                      >
                        {e.error ? t('Failed', '失败') : t('Result', '结果')}{' '}
                        <I icon={ChevronRight} size={14} />
                      </button>
                    ) : (
                      <span class="soft">{sizeLabel(f.size)}</span>
                    )}
                    <IconButton
                      icon={X}
                      title={t('Remove ', '移除 ') + f.name}
                      action={() =>
                        patch({
                          files: files.filter((_, j) => j !== i),
                          entries: [],
                          batchFault: undefined,
                        })
                      }
                    />
                  </li>
                )
              })}
            </ol>
          </div>
        ) : (
          <div class="batchNote">
            <I icon={CloudOff} />
            {t(
              'Files stay on this device. Originals are never modified.',
              '文件在此设备处理，保留所有原文件。',
            )}
          </div>
        )}
      </div>
      {item && (
        <Modal title={item.name} close={() => patch({ preview: undefined })} wide>
          {item.error ? (
            <Warning text={item.error} />
          ) : (
            <>
              <CodeView text={item.result} label={item.file} language={item.file.split('.').at(-1)} />
              <button class="secondary" onClick={() => save(item.file, item.result)}>
                <I icon={Download} />
                {t('Save result', '保存结果')}
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
