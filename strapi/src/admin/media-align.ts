// Custom CKEditor 5 plugin: gives embedded media (YouTube/Vimeo videos) an
// alignment widget toolbar — Align left / Center / Align right / Full width —
// just like images have. Each option toggles a class on the <figure class="media">
// element; the public site styles those classes (see globals.css .cms-content).
//
// Registered via editorConfig.extraPlugins in src/admin/app.tsx. Uses the same
// shared `ckeditor5` instance the Strapi CKEditor plugin externalises, so there
// is no duplicate-module issue and no custom build required.
import { Plugin, ButtonView, WidgetToolbarRepository } from "ckeditor5";

const icon = (bars: string) =>
  `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">${bars}</svg>`;

type Align = { name: string; title: string; className: string; icon: string };

const ALIGNMENTS: Align[] = [
  {
    name: "left",
    title: "Align left",
    className: "media-align-left",
    icon: icon('<rect x="2" y="3" width="10" height="3" rx="1"/><rect x="2" y="8.5" width="16" height="3" rx="1"/><rect x="2" y="14" width="10" height="3" rx="1"/>'),
  },
  {
    name: "center",
    title: "Align center",
    className: "media-align-center",
    icon: icon('<rect x="5" y="3" width="10" height="3" rx="1"/><rect x="2" y="8.5" width="16" height="3" rx="1"/><rect x="5" y="14" width="10" height="3" rx="1"/>'),
  },
  {
    name: "right",
    title: "Align right",
    className: "media-align-right",
    icon: icon('<rect x="8" y="3" width="10" height="3" rx="1"/><rect x="2" y="8.5" width="16" height="3" rx="1"/><rect x="8" y="14" width="10" height="3" rx="1"/>'),
  },
  {
    name: "full",
    title: "Full width",
    className: "media-align-full",
    icon: icon('<rect x="2" y="4" width="16" height="12" rx="1.5"/>'),
  },
];
const CLASSES = ALIGNMENTS.map((a) => a.className);

// Inline styles applied in the EDITING view so alignment is visible inside the
// Strapi editor (the editor has no access to the public-site CSS).
const ALIGN_STYLE: Record<string, Record<string, string>> = {
  left: { float: "left", width: "55%", margin: "0.25rem 1.25rem 0.75rem 0" },
  right: { float: "right", width: "55%", margin: "0.25rem 0 0.75rem 1.25rem" },
  center: { float: "none", width: "75%", margin: "0.75rem auto", display: "block" },
  full: { float: "none", width: "100%", margin: "0.75rem 0", display: "block" },
};
const STYLE_PROPS = ["float", "width", "margin", "display"];

export default class MediaAlign extends Plugin {
  static get requires() {
    return [WidgetToolbarRepository];
  }
  static get pluginName() {
    return "MediaAlign";
  }

  init() {
    const editor = this.editor as any;
    const schema = editor.model.schema;

    if (!schema.isRegistered("media")) return; // MediaEmbed not enabled — nothing to do

    schema.extend("media", { allowAttributes: "mediaAlignment" });

    // DATA downcast: attribute -> class on <figure class="media"> (public site styles it)
    editor.conversion.for("dataDowncast").add((dispatcher: any) => {
      dispatcher.on("attribute:mediaAlignment:media", (_evt: any, data: any, api: any) => {
        const figure = api.mapper.toViewElement(data.item);
        if (!figure) return;
        const writer = api.writer;
        CLASSES.forEach((c) => writer.removeClass(c, figure));
        const match = ALIGNMENTS.find((a) => a.name === data.attributeNewValue);
        if (match) writer.addClass(match.className, figure);
      });
    });

    // EDITING downcast: inline styles so the alignment is visible in the editor,
    // plus the class (so custom editor CSS could hook it too).
    editor.conversion.for("editingDowncast").add((dispatcher: any) => {
      dispatcher.on("attribute:mediaAlignment:media", (_evt: any, data: any, api: any) => {
        const figure = api.mapper.toViewElement(data.item);
        if (!figure) return;
        const writer = api.writer;
        CLASSES.forEach((c) => writer.removeClass(c, figure));
        writer.removeStyle(STYLE_PROPS, figure);
        const style = ALIGN_STYLE[data.attributeNewValue];
        if (style) {
          writer.setStyle(style, figure);
          const match = ALIGNMENTS.find((a) => a.name === data.attributeNewValue);
          if (match) writer.addClass(match.className, figure);
        }
      });
    });

    // class on <figure class="media"> -> model attribute (round-trips in data)
    editor.conversion.for("upcast").add((dispatcher: any) => {
      dispatcher.on(
        "element:figure",
        (_evt: any, data: any, api: any) => {
          const viewFigure = data.viewItem;
          if (!viewFigure.hasClass || !viewFigure.hasClass("media")) return;
          const match = ALIGNMENTS.find((a) => viewFigure.hasClass(a.className));
          if (!match) return;
          const modelEl = data.modelRange && data.modelRange.start.nodeAfter;
          if (modelEl && modelEl.is("element", "media")) {
            api.writer.setAttribute("mediaAlignment", match.name, modelEl);
          }
        },
        { priority: "low" }
      );
    });

    // toolbar buttons
    ALIGNMENTS.forEach((a) => {
      editor.ui.componentFactory.add(`mediaAlign:${a.name}`, (locale: any) => {
        const button = new ButtonView(locale);
        button.set({ label: a.title, icon: a.icon, tooltip: true });

        const refresh = () => {
          const el = editor.model.document.selection.getSelectedElement();
          const on = !!el && el.is("element", "media") && el.getAttribute("mediaAlignment") === a.name;
          button.isOn = on;
          button.isEnabled = !!el && el.is("element", "media");
        };
        refresh();
        this.listenTo(editor.model.document, "change", refresh);

        button.on("execute", () => {
          editor.model.change((writer: any) => {
            const el = editor.model.document.selection.getSelectedElement();
            if (!el || !el.is("element", "media")) return;
            if (el.getAttribute("mediaAlignment") === a.name) {
              writer.removeAttribute("mediaAlignment", el);
            } else {
              writer.setAttribute("mediaAlignment", a.name, el);
            }
          });
          editor.editing.view.focus();
        });

        return button;
      });
    });
  }

  afterInit() {
    const editor = this.editor as any;
    if (!editor.model.schema.isRegistered("media")) return;

    const repo = editor.plugins.get(WidgetToolbarRepository);
    repo.register("mediaAlign", {
      items: ALIGNMENTS.map((a) => `mediaAlign:${a.name}`),
      getRelatedElement: (selection: any) => {
        const el = selection.getSelectedElement();
        if (!el) return null;
        if (el.getCustomProperty && el.getCustomProperty("media")) return el;
        if (el.name === "figure" && el.hasClass && el.hasClass("media")) return el;
        return null;
      },
    });
  }
}
