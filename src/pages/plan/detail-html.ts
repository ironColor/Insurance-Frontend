const tableCellStyle = 'width:auto!important;white-space:normal!important;overflow-wrap:anywhere;'
const responsiveStyles = new Map([
  ['img', 'max-width:100%!important;min-width:0!important;height:auto!important;'],
  ['table', 'width:100%!important;max-width:100%!important;min-width:0!important;table-layout:fixed!important;box-sizing:border-box;'],
  ['colgroup', 'width:auto!important;'],
  ['col', 'width:auto!important;'],
  ['td', tableCellStyle],
  ['th', tableCellStyle]
])

export function fitPlanDetailHtml(html: string): string {
  // 将尺寸约束写到富文本节点上，随节点交给小程序 RichText。
  const openingTag = /<!--[\s\S]*?-->|<([a-z][\w:-]*)(?=[\s/>])((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi
  const styleAttribute = /(\s+style\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))|"[^"]*"|'[^']*'/gi

  return html.replace(openingTag, (tag, name: string | undefined, attributes: string) => {
    const style = name && responsiveStyles.get(name.toLowerCase())
    if (!style) return tag

    let hasInlineStyle = false
    const fittedAttributes = attributes.replace(styleAttribute, (attribute, key, doubleQuoted, singleQuoted, unquoted) => {
      if (!key) return attribute
      hasInlineStyle = true
      const quote = singleQuoted === undefined ? '"' : "'"
      return key + quote + (doubleQuoted ?? singleQuoted ?? unquoted) + ';' + style + quote
    })

    if (hasInlineStyle) return '<' + name + fittedAttributes + '>'
    return '<' + name + ' style="' + style + '"' + attributes + '>'
  })
}
