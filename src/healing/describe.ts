import type { Candidate, ControlKind } from './types.js';

export const CANDIDATE_SELECTOR =
  'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=link], label[for]';

/**
 * Runs inside the browser, so it must not use anything from outside its own body.
 * Used both to record fingerprints and to read candidates, so the two always compare like with like.
 */
export function describeElements(elements: Element[]): Candidate[] {
  // Generated values such as quantity_6b30848d61e68 change on every load.
  const isGenerated = (value: string) => /\d{5,}|[0-9a-f]{10,}/i.test(value);
  const stable = (value: string | null) => (value && !isGenerated(value) ? value : '');
  const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const isUnique = (selector: string) => document.querySelectorAll(selector).length === 1;

  const cssPath = (element: Element): string => {
    const parts: string[] = [];
    let node: Element | null = element;
    while (node && node !== document.documentElement) {
      const tag = node.tagName;
      const twins: Element[] = [...(node.parentElement?.children ?? [])].filter((child) => child.tagName === tag);
      parts.unshift(`${tag.toLowerCase()}:nth-of-type(${twins.indexOf(node) + 1})`);
      node = node.parentElement;
    }
    return parts.join(' > ');
  };

  return elements.map((element) => {
    const tag = element.tagName.toLowerCase();
    const type = (element.getAttribute('type') ?? '').toLowerCase();
    const isButtonInput = tag === 'input' && ['submit', 'button', 'image', 'reset'].includes(type);

    let kind: ControlKind = 'click';
    if (tag === 'select') kind = 'select';
    else if (tag === 'textarea') kind = 'text';
    else if (tag === 'input' && !isButtonInput) kind = type === 'checkbox' || type === 'radio' ? type : 'text';

    const labels = (element as HTMLInputElement).labels;
    const label = element.getAttribute('aria-label') ?? labels?.[0]?.textContent;
    const form = element.closest('form');
    const id = stable(element.id);
    const name = stable(element.getAttribute('name'));
    const classes = [...element.classList].filter((value) => !isGenerated(value));

    const options = [
      id && `#${CSS.escape(id)}`,
      name && `${tag}[name="${CSS.escape(name)}"]`,
      classes.length > 0 && `${tag}.${classes.map((value) => CSS.escape(value)).join('.')}`,
    ].filter((selector): selector is string => !!selector);

    const box = element.getBoundingClientRect();
    return {
      kind,
      tag,
      id,
      name,
      text: kind === 'click' ? clean(isButtonInput ? element.getAttribute('value') : element.textContent) : '',
      label: clean(label),
      placeholder: clean(element.getAttribute('placeholder')),
      classes,
      context: clean(form ? form.getAttribute('id') || form.getAttribute('name') || form.className : ''),
      visible: box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== 'hidden',
      selector: options.find(isUnique) ?? cssPath(element),
    };
  });
}
