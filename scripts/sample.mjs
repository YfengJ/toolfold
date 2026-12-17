// Keep this function self-contained. The offline starter uses its source verbatim.
export function demoInput() {
  const labels = {
    en: 'Preferences',
    es: 'Preferencias',
    fr: 'Préférences',
    de: 'Einstellungen',
    it: 'Preferenze',
    pt: 'Preferências',
    ja: '環境設定',
    ko: '환경설정',
    'zh-CN': '偏好设置',
    'zh-TW': '偏好設定',
    nl: 'Voorkeuren',
    pl: 'Preferencje',
    sv: 'Inställningar',
    tr: 'Tercihler',
    id: 'Preferensi',
  }
  const prefix = 'editor.'
  const format = (n) => String(n).padStart(4, '0')
  const catalog = Object.fromEntries(
    Array.from({ length: 1823 }, (_, i) => [
      (i < 37 ? prefix : 'application.') + 'label_' + format(i),
      Object.fromEntries(
        Object.entries(labels).map(([lang, label]) => [lang, label + ' · ' + format(i) + ' · {{name}}']),
      ),
    ]),
  )
  return { catalog, prefix }
}
