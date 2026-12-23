// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import { rehypeHeadingIds } from '@astrojs/markdown-remark';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import expressiveCode from 'astro-expressive-code';
import siteConfig from './src/site.config';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import remarkDescription from './src/plugins/remark-description'; /* Add description to frontmatter */
import remarkReadingTime from './src/plugins/remark-reading-time'; /* Add reading time to frontmatter */
import rehypeTitleFigure from './src/plugins/rehype-title-figure'; /* Wraps titles in figures */
import rehypeExternalLinks from 'rehype-external-links';
import remarkDirective from 'remark-directive'; /* Handle ::: directives as nodes */
import rehypeUnwrapImages from 'rehype-unwrap-images';
import { remarkAdmonitions } from './src/plugins/remark-admonitions'; /* Add admonitions */
import remarkUnknownDirectives from './src/plugins/remark-unknown-directives'; /* Custom plugin to handle unknown admonitions */
import remarkGemoji from './src/plugins/remark-gemoji'; /* for shortcode emoji support */
import rehypePixelated from './src/plugins/rehype-pixelated'; /* Custom plugin to handle pixelated images */
import rehypeTableScroll from './src/plugins/rehype-table-scroll'; /* Scrolls wide tables on narrow screens */

// https://astro.build/config
export default defineConfig({
  site: siteConfig.site,
  trailingSlash: siteConfig.trailingSlashes ? 'always' : 'never',
  prefetch: true,
  markdown: {
    remarkPlugins: [
      [remarkDescription, { maxChars: 200 }],
      remarkReadingTime,
      remarkDirective,
      remarkAdmonitions,
      remarkUnknownDirectives,
      remarkGemoji,
    ],
    rehypePlugins: [
      [rehypeHeadingIds, { headingIdCompat: true }],
      [rehypeAutolinkHeadings, { behavior: 'wrap' }],
      rehypeTitleFigure,
      [
        rehypeExternalLinks,
        {
          rel: ['noreferrer', 'noopener'],
          target: '_blank',
        },
      ],
      rehypeUnwrapImages,
      rehypePixelated,
      rehypeTableScroll,
    ],
  },
  build: {
    // Inline CSS into each page so it doesn't block first paint (~18 KB gzipped)
    inlineStylesheets: 'always',
  },
  image: {
    // Emit srcset/sizes for content images instead of shipping full-size originals
    layout: 'constrained',
    responsiveStyles: true,
  },
  vite: {
    // @ts-expect-error - Type mismatch due to Vite 6/7 version difference (Astro uses v6, tailwindcss/vite uses v7)
    plugins: [tailwindcss()],
  },
  integrations: [
    sitemap(),
    expressiveCode({
      themes: siteConfig.themes.include,
      useDarkModeMediaQuery: false,
      emitExternalStylesheet: false, // inline code-block styles; no render-blocking ec.css
      defaultProps: {
        showLineNumbers: false,
        wrap: false,
      },
      plugins: [pluginLineNumbers()],
    }), // Must come after expressive-code integration
    mdx(),
  ],
  experimental: {
    contentIntellisense: true,
  },
});
