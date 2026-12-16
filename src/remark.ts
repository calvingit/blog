import type { Code, Root } from 'mdast'
import type { MdxJsxFlowElement } from 'mdast-util-mdx-jsx'
import type { AsideType } from './constants'
import { toString } from 'mdast-util-to-string'
import { visit } from 'unist-util-visit'
import { ASIDE_TYPES } from './constants'

export function remarkAsides() {
  return (tree: Root) => {
    visit(tree, (node, nodeIndex, parent) => {
      /**
       * Only accept asides with three ::: (containerDirective).
       * leafDirective and textDirective (: and ::) are not supported.
       */
      if (!parent || nodeIndex === undefined || node.type !== 'containerDirective') {
        return
      }

      /**
       * Check for the correct name, e.g. :::note
       */
      if (!ASIDE_TYPES.includes(node.name as AsideType))
        return

      const asideType = node.name as AsideType
      let title: string = ''

      /**
       * Check if the aside has a custom title.
       * If it does, the children array will have a paragraph element with `directiveLabel` property as first item.
       * Extract the title there and remove the paragraph element from the children array.
       */
      const firstChild = node.children[0]
      if (firstChild?.type === 'paragraph' && firstChild.data && 'directiveLabel' in firstChild.data && firstChild.children.length > 0) {
        title = toString(firstChild.children).trim()

        node.children.splice(0, 1)
      }

      const attributes: MdxJsxFlowElement['attributes'] = [
        {
          type: 'mdxJsxAttribute',
          name: 'type',
          value: asideType,
        },
        {
          type: 'mdxJsxAttribute',
          name: 'title',
          value: title,
        },
      ]

      parent.children.splice(nodeIndex, 1, {
        type: 'mdxJsxFlowElement',
        name: 'Aside',
        attributes,
        children: node.children,
      })
    })
  }
}

/**
 * remark-directive parses `:name` as a textDirective and `::name` as a
 * leafDirective. This site renders only containerDirectives (`:::note`), so
 * those nodes have no output: left in place, a time like `21:42` became a
 * `<div></div>` that split the paragraph around it. Put the source text back.
 */
export function remarkLiteralDirectives() {
  return (tree: Root, file: { value?: unknown }) => {
    const source = typeof file.value === 'string' ? file.value : ''

    visit(tree, (node, nodeIndex, parent) => {
      if (!parent || nodeIndex === undefined)
        return

      const directive = node as { type: string, name?: string, position?: { start: { offset?: number }, end: { offset?: number } } }
      if (directive.type !== 'textDirective' && directive.type !== 'leafDirective')
        return

      const start = directive.position?.start.offset
      const end = directive.position?.end.offset
      const literal = source && typeof start === 'number' && typeof end === 'number'
        ? source.slice(start, end)
        : `${directive.type === 'leafDirective' ? '::' : ':'}${directive.name ?? ''}`

      parent.children.splice(nodeIndex, 1, { type: 'text', value: literal })
    })
  }
}

export function remarkMermaid() {
  return (tree: Root) => {
    visit(tree, (node, nodeIndex, parent) => {
      if (!parent || nodeIndex === undefined || node.type !== 'code' || node.lang !== 'mermaid')
        return

      const codeNode = node as Code

      parent.children.splice(nodeIndex, 1, {
        type: 'mdxJsxFlowElement',
        name: 'Mermaid',
        attributes: [
          {
            type: 'mdxJsxAttribute',
            name: 'chart',
            value: codeNode.value,
          },
        ] satisfies MdxJsxFlowElement['attributes'],
        children: [],
      })
    })
  }
}
