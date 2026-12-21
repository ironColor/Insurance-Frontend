const quillStyleAdditions: Record<string, string[]> = {
  'ql-size-small': ['font-size:0.75em'],
  'ql-size-large': ['font-size:1.5em'],
  'ql-size-huge': ['font-size:2.5em'],
  'ql-align-center': ['text-align:center'],
  'ql-align-right': ['text-align:right'],
  'ql-align-justify': ['text-align:justify'],
  'ql-pasted-table': ['margin:12px 0', 'overflow-x:auto'],
  'ql-cursor': ['display:none']
}

const openingTag = /<!--[\s\S]*?-->|<([a-z][\w:-]*)(?=[\s/>])((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi
const classAttribute = /(\s+class\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/i
const styleAttribute = /(\s+style\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/i
const inlineStyleAttribute = /(\s+style\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))|"[^"]*"|'[^']*'/gi
const responsiveImageStyle = 'max-width:100%!important;min-width:0!important;height:auto!important;'
const tableCellStyle = 'width:auto!important;white-space:normal!important;overflow-wrap:anywhere;'
const responsiveTableStyles = new Map([
  ['table', 'width:100%!important;max-width:100%!important;min-width:0!important;table-layout:fixed!important;box-sizing:border-box;'],
  ['colgroup', 'width:auto!important;'],
  ['col', 'width:auto!important;'],
  ['td', tableCellStyle],
  ['th', tableCellStyle]
])

/** 把尺寸约束写到小程序 RichText 的节点上。 */
export function fitRichTextHtml(html: string, { fitTables = false } = {}): string {
  return html.replace(openingTag, (tag, name: string | undefined, attributes: string) => {
    if (!name) return tag
    const tagName = name.toLowerCase()
    const tableStyle = fitTables ? responsiveTableStyles.get(tagName) : undefined
    const style = tagName === 'img' ? responsiveImageStyle : tableStyle
    if (!style) return tag

    let hasInlineStyle = false
    const fittedAttributes = attributes.replace(inlineStyleAttribute, (attribute, key, doubleQuoted, singleQuoted, unquoted) => {
      if (!key) return attribute
      hasInlineStyle = true
      const quote = singleQuoted === undefined ? '"' : "'"
      const existing = (doubleQuoted ?? singleQuoted ?? unquoted).trim()
      const separator = existing && !existing.endsWith(';') ? ';' : ''
      return key + quote + existing + separator + style + quote
    })

    if (hasInlineStyle) return '<' + name + fittedAttributes + '>'
    return '<' + name + ' style="' + style + '"' + attributes + '>'
  })
}

function mergeStyle(existing: string, additions: string[]): string {
  const declarations = existing.split(';').map((declaration) => declaration.trim()).filter(Boolean)
  const properties = new Set(declarations.map((declaration) => declaration.split(':')[0].trim().toLowerCase()))
  return [...declarations, ...additions.filter((addition) => !properties.has(addition.split(':')[0].trim().toLowerCase()))].join('; ')
}

/** 将后台 Quill 富文本的 class 样式转为内联样式，避免小程序 RichText 不应用 class 时配置字号/对齐丢失。 */
export function inlineQuillStyles(html: string): string {
  if (!html || !html.includes('ql-')) return html
  return html.replace(openingTag, (tag, name: string | undefined, attributes: string) => {
    if (!name) return tag
    const classMatch = attributes.match(classAttribute)
    if (!classMatch) return tag
    const classNames = (classMatch[2] ?? classMatch[3] ?? classMatch[4] ?? '').split(/\s+/).filter(Boolean)
    const additions = classNames.flatMap((className) => quillStyleAdditions[className] ?? [])
    if (!additions.length) return tag

    const styleMatch = attributes.match(styleAttribute)
    if (styleMatch) {
      const existing = styleMatch[2] ?? styleMatch[3] ?? styleMatch[4] ?? ''
      const quote = styleMatch[3] !== undefined ? "'" : '"'
      const styleReplacement = `${styleMatch[1]}${quote}${mergeStyle(existing, additions)}${quote}`
      return `<${name}${attributes.replace(styleMatch[0], styleReplacement)}>`
    }

    const selfClosing = /\/\s*$/.test(attributes)
    const cleanAttributes = selfClosing ? attributes.replace(/\/\s*$/, '') : attributes
    return `<${name}${cleanAttributes} style="${additions.join('; ')}"${selfClosing ? ' /' : ''}>`
  })
}
