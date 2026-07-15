import { mergeConfig, type UserConfig } from 'vite';

/**
 * Force every admin plugin to resolve CodeMirror to the same module instance.
 * Guards against plugins pulling different @strapi/design-system versions
 * (each nesting its own @codemirror/*), which breaks CodeMirror's instanceof
 * checks ("Unrecognized extension value in extension set").
 *
 * NOTE: this cannot fix design-system 2.2.1's own JSONInput — that dist file
 * INLINES one copy of @codemirror/state while importing @uiw/react-codemirror
 * externally, mixing two instances by construction. For that reason the
 * schemas in this project avoid `json` fields (see shared/seo.json history)
 * until the upstream design-system packaging is fixed.
 */
export default (config: UserConfig) => {
  return mergeConfig(config, {
    resolve: {
      dedupe: [
        '@codemirror/state',
        '@codemirror/view',
        '@codemirror/commands',
        '@codemirror/language',
        '@codemirror/autocomplete',
        '@codemirror/search',
        '@codemirror/lint',
        '@codemirror/lang-json',
        '@codemirror/theme-one-dark',
        'codemirror',
        '@uiw/react-codemirror',
        '@uiw/codemirror-extensions-basic-setup',
      ],
    },
  });
};
