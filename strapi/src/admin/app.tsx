import type { StrapiApp } from '@strapi/strapi/admin';
import { setPluginConfig, defaultHtmlPreset } from '@_sh/strapi-plugin-ckeditor';
import MediaAlign from './media-align';

/**
 * CKEditor 5 customisation for the "defaultHtml" preset (used by the article
 * body and event/job description fields):
 *
 *  - mediaEmbed.previewsInData = true  → YouTube/Vimeo embeds are stored as the
 *    real <iframe> HTML (a "full embed"), so they render directly on the public
 *    site (which renders raw, unsanitised HTML).
 *  - The toolbar keeps Source editing + Insert HTML (htmlEmbed) so editors can
 *    paste/write arbitrary HTML. We normalise a mis-cased "SourceEditing"
 *    toolbar entry to the correct "sourceEditing" id and make sure both the
 *    source-editing and html-embed buttons are present.
 *  - General HTML Support already allows every tag/attribute in this preset, so
 *    arbitrary HTML (iframes, embeds, custom markup) is preserved as authored.
 */

const editor = defaultHtmlPreset.editorConfig as any;

// Normalise + ensure the raw-HTML tools are in the toolbar.
const normaliseItem = (item: unknown) => (item === 'SourceEditing' ? 'sourceEditing' : item);
const ensureItems = (items: any[]) => {
  const mapped = items.map(normaliseItem);
  for (const id of ['sourceEditing', 'htmlEmbed']) {
    if (!mapped.includes(id)) mapped.push(id);
  }
  return mapped;
};

let toolbar = editor.toolbar;
if (Array.isArray(toolbar)) {
  toolbar = ensureItems(toolbar);
} else if (toolbar && Array.isArray(toolbar.items)) {
  toolbar = { ...toolbar, items: ensureItems(toolbar.items) };
}

// Responsive 16:9 preview HTML used both for the in-editor preview and the
// stored data (previewsInData). Explicit providers guarantee YouTube/Vimeo URLs
// render a live preview inside the editor instead of an empty placeholder.
const responsive = (src: string) =>
  '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;max-width:100%;">' +
  `<iframe src="${src}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" ` +
  'frameborder="0" title="Embedded video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' +
  '</div>';

const mediaProviders = [
  {
    name: 'youtube',
    url: [
      /^(?:m\.)?youtube\.com\/watch\?v=([\w-]+)/,
      /^(?:m\.)?youtube\.com\/v\/([\w-]+)/,
      /^youtube\.com\/embed\/([\w-]+)/,
      /^youtu\.be\/([\w-]+)/,
    ],
    html: (match: RegExpMatchArray) => responsive(`https://www.youtube.com/embed/${match[1]}`),
  },
  {
    name: 'vimeo',
    url: [
      /^vimeo\.com\/(\d+)/,
      /^vimeo\.com\/[^/]+\/[^/]+\/video\/(\d+)/,
      /^player\.vimeo\.com\/video\/(\d+)/,
    ],
    html: (match: RegExpMatchArray) => responsive(`https://player.vimeo.com/video/${match[1]}`),
  },
];

const htmlPreset = {
  ...defaultHtmlPreset,
  editorConfig: {
    ...editor,
    toolbar,
    // Register the custom video-alignment widget toolbar plugin.
    extraPlugins: [...(editor.extraPlugins || []), MediaAlign],
    mediaEmbed: {
      ...(editor.mediaEmbed || {}),
      previewsInData: true,
      providers: mediaProviders,
    },
  },
};

export default {
  config: {
    locales: [],
  },
  register() {
    setPluginConfig({ presets: [htmlPreset] });
  },
  bootstrap(_app: StrapiApp) {
    // Strapi's admin index.html ships <meta name="referrer" content="same-origin">,
    // which overrides the server's Referrer-Policy header and strips the Referer
    // from cross-origin requests. YouTube now REQUIRES a referer on embeds and
    // shows "Error 153 — Video player configuration error" without one, which
    // breaks the video preview inside CKEditor. Relax it so embeds send the
    // origin (and nothing more) cross-origin.
    document
      .querySelector('meta[name="referrer"]')
      ?.setAttribute('content', 'strict-origin-when-cross-origin');
  },
};
