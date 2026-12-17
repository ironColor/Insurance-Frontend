import { RichText as TaroRichText } from '@tarojs/components'
import type { ComponentProps } from 'react'
import { useMemo } from 'react'

import { inlineQuillStyles } from '../../services/rich-text-html'

type RichTextProps = ComponentProps<typeof TaroRichText>

/** 统一处理后台富文本的 Quill 格式，避免各页面重复转换。 */
export default function RichText({ nodes, ...props }: RichTextProps) {
  const content = useMemo(() => (typeof nodes === 'string' ? inlineQuillStyles(nodes) : nodes), [nodes])
  return <TaroRichText {...props} nodes={content} />
}
