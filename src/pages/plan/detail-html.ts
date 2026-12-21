import { fitRichTextHtml } from '../../services/rich-text-html'

export function fitPlanDetailHtml(html: string): string {
  return fitRichTextHtml(html, { fitTables: true })
}
