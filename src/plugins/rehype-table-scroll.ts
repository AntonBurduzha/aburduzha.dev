import { visit, SKIP } from 'unist-util-visit';
import type { Plugin } from 'unified';
import type { Root, Element } from 'hast';

// Wraps every table in a focusable region that scrolls horizontally on narrow screens
const plugin: Plugin<[], Root> = () => {
  return function transformer(tree) {
    visit(tree, 'element', (el, index, parent) => {
      if (el.tagName !== 'table' || !parent || index === undefined) return;
      const wrapper: Element = {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['table-scroll'],
          tabIndex: 0,
          role: 'region',
          ariaLabel: 'Table',
        },
        children: [el],
      };
      parent.children[index] = wrapper;
      return [SKIP, index + 1];
    });
  };
};

export default plugin;
