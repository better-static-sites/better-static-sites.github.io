/**
 * Sätteri hast plugin: mark every image inside a link with data-lightbox="false", so LightboxImage
 * renders a plain image. A lightbox puts a <div> and a <button> inside the link, which isn't valid
 * HTML, so browsers close the link early and leave it empty.
 */
export function skipLinkedImages() {
  return () => ({
    name: 'astro-better-lightbox:skip-linked-images',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        const mark = (parent) => {
          for (const child of parent.children ?? []) {
            if (child.type === 'element' && child.tagName === 'img') ctx.setProperty(child, 'dataLightbox', 'false');
            else mark(child);
          }
        };
        mark(node);
      },
    },
  });
}
