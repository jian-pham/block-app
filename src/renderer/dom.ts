type Tag = keyof HTMLElementTagNameMap;

/** Creates an element, assigns DOM properties, and appends children. Text is never parsed as HTML. */
export function el<K extends Tag>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
