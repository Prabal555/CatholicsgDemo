import type { Schema, Struct } from '@strapi/strapi';

export interface BlocksAccordion extends Struct.ComponentSchema {
  collectionName: 'components_blocks_accordions';
  info: {
    description: 'Expandable question-and-answer rows. Use for FAQs, terms, step-by-step disclosures.';
    displayName: 'Accordion / FAQ';
    icon: 'expand';
  };
  attributes: {
    allowMultipleOpen: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    items: Schema.Attribute.Component<'shared.accordion-item', true>;
  };
}

export interface BlocksAlert extends Struct.ComponentSchema {
  collectionName: 'components_blocks_alerts';
  info: {
    description: 'A highlighted notice banner (info, warning or urgent) \u2014 service suspensions, scam alerts, official notices';
    displayName: 'Alert / Notice';
    icon: 'bell';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    link: Schema.Attribute.Component<'shared.link', false>;
    message: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    title: Schema.Attribute.String;
    tone: Schema.Attribute.Enumeration<['info', 'warning', 'urgent']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'info'>;
  };
}

export interface BlocksButtonGroup extends Struct.ComponentSchema {
  collectionName: 'components_blocks_button_groups';
  info: {
    description: 'One or more buttons linking to internal pages or external sites; style each as primary, outline or plain';
    displayName: 'Buttons';
    icon: 'cursor';
  };
  attributes: {
    buttons: Schema.Attribute.Component<'shared.link', true>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
  };
}

export interface BlocksCollectionFeed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_collection_feeds';
  info: {
    description: 'Query-driven feed: pick a content type, optional category and count. Updates itself as entries are published \u2014 never hand-curated.';
    displayName: 'Feed \u2014 from a collection';
    icon: 'bulletList';
  };
  attributes: {
    category: Schema.Attribute.String;
    columns: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 4;
          min: 2;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    contentType: Schema.Attribute.Enumeration<
      ['articles', 'events', 'jobs', 'episodes', 'people']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'articles'>;
    count: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    layout: Schema.Attribute.Enumeration<
      ['grid', 'list', 'showcase', 'profiles']
    > &
      Schema.Attribute.DefaultTo<'grid'>;
    sort: Schema.Attribute.Enumeration<['newest', 'oldest', 'upcoming']> &
      Schema.Attribute.DefaultTo<'newest'>;
    viewAllLink: Schema.Attribute.Component<'shared.link', false>;
  };
}

export interface BlocksCtaBand extends Struct.ComponentSchema {
  collectionName: 'components_blocks_cta_bands';
  info: {
    description: 'Full-width call-to-action band with background image and buttons';
    displayName: 'CTA Band';
    icon: 'cursor';
  };
  attributes: {
    backgroundImage: Schema.Attribute.Component<'shared.image', false>;
    buttons: Schema.Attribute.Component<'shared.link', true>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    headline: Schema.Attribute.Text;
  };
}

export interface BlocksDownloads extends Struct.ComponentSchema {
  collectionName: 'components_blocks_downloads';
  info: {
    description: 'A list of downloadable documents (pastoral letters, guides, forms) with type and size shown automatically';
    displayName: 'Downloads / Documents';
    icon: 'download';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    files: Schema.Attribute.Component<'shared.file-item', true>;
    heading: Schema.Attribute.String;
  };
}

export interface BlocksEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_embeds';
  info: {
    description: 'Safely embed an external page by URL (forms, livestreams, maps, Flickr). URL only \u2014 no raw HTML.';
    displayName: 'Embed (iframe)';
    icon: 'code';
  };
  attributes: {
    aspectRatio: Schema.Attribute.Enumeration<['16-9', '4-3', '1-1', 'auto']> &
      Schema.Attribute.DefaultTo<'16-9'>;
    caption: Schema.Attribute.Text;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    height: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 2000;
          min: 100;
        },
        number
      >;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksForm extends Struct.ComponentSchema {
  collectionName: 'components_blocks_forms';
  info: {
    description: "Embeds a site form (e.g. Enquiries). The form's fields are fixed per form type; editors choose which form and the confirmation text.";
    displayName: 'Form';
    icon: 'paperPlane';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    formType: Schema.Attribute.Enumeration<['enquiry', 'newsletter']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'enquiry'>;
    heading: Schema.Attribute.String;
    submitLabel: Schema.Attribute.String & Schema.Attribute.DefaultTo<'Submit'>;
    successMessage: Schema.Attribute.Text &
      Schema.Attribute.DefaultTo<'Thank you \u2014 we have received your enquiry.'>;
  };
}

export interface BlocksGallery extends Struct.ComponentSchema {
  collectionName: 'components_blocks_galleries';
  info: {
    description: 'Configurable photo grid: choose columns, aspect ratio, and an optional "view full album" button';
    displayName: 'Gallery / Album';
    icon: 'picture';
  };
  attributes: {
    aspectRatio: Schema.Attribute.Enumeration<
      ['landscape', 'square', 'original']
    > &
      Schema.Attribute.DefaultTo<'landscape'>;
    columns: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 5;
          min: 2;
        },
        number
      > &
      Schema.Attribute.DefaultTo<5>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    images: Schema.Attribute.Media<'images', true>;
    layout: Schema.Attribute.Enumeration<['grid', 'carousel']> &
      Schema.Attribute.DefaultTo<'grid'>;
    lightbox: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    viewAllLink: Schema.Attribute.Component<'shared.link', false>;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_blocks_heroes';
  info: {
    description: 'Full-width rotating hero carousel. Add one or more slides (image + optional heading/subheading/button); a single slide renders as a static hero.';
    displayName: 'Hero Banner';
    icon: 'picture';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    slides: Schema.Attribute.Component<'shared.hero-slide', true>;
  };
}

export interface BlocksImageBanner extends Struct.ComponentSchema {
  collectionName: 'components_blocks_image_banners';
  info: {
    description: 'Horizontal media band: an art-directed image (desktop + optional mobile crop) or a video (URL or uploaded file), with an optional link. Design Options \u2192 containerWidth "full" makes it edge-to-edge.';
    displayName: 'Wide Media Banner';
    icon: 'landscape';
  };
  attributes: {
    alt: Schema.Attribute.String;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    image: Schema.Attribute.Component<'shared.image', false>;
    url: Schema.Attribute.String;
    videoFile: Schema.Attribute.Media<'videos'>;
    videoUrl: Schema.Attribute.String;
  };
}

export interface BlocksInfoCards extends Struct.ComponentSchema {
  collectionName: 'components_blocks_info_cards';
  info: {
    description: 'A row of cards (3-column on desktop). Variant "photo" = cover image cards; "icon" = boxed cards with a circular icon above the title.';
    displayName: 'Info Cards';
    icon: 'apps';
  };
  attributes: {
    cards: Schema.Attribute.Component<'shared.card', true>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    variant: Schema.Attribute.Enumeration<['photo', 'icon']> &
      Schema.Attribute.DefaultTo<'photo'>;
  };
}

export interface BlocksLinkList extends Struct.ComponentSchema {
  collectionName: 'components_blocks_link_lists';
  info: {
    description: 'Grouped lists of internal or external links (resources, related reading, services). External links open in a new tab automatically.';
    displayName: 'Link List';
    icon: 'bulletList';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    groups: Schema.Attribute.Component<'shared.link-group', true>;
    heading: Schema.Attribute.String & Schema.Attribute.DefaultTo<'Resources'>;
  };
}

export interface BlocksMediaEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_media_embeds';
  info: {
    description: 'Embedded YouTube video or Spotify player with an optional heading and caption';
    displayName: 'Media Embed';
    icon: 'play';
  };
  attributes: {
    caption: Schema.Attribute.Text;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    mediaUrl: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksQuote extends Struct.ComponentSchema {
  collectionName: 'components_blocks_quotes';
  info: {
    description: 'Attributed pull-quote (scripture, documents, speeches)';
    displayName: 'Quote';
    icon: 'quote';
  };
  attributes: {
    attribution: Schema.Attribute.String;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    text: Schema.Attribute.Text & Schema.Attribute.Required;
  };
}

export interface BlocksRichText extends Struct.ComponentSchema {
  collectionName: 'components_blocks_rich_texts';
  info: {
    description: 'Free-form rich text section';
    displayName: 'Rich Text';
    icon: 'pencil';
  };
  attributes: {
    content: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    design: Schema.Attribute.Component<'shared.design-options', false>;
  };
}

export interface BlocksSectionNav extends Struct.ComponentSchema {
  collectionName: 'components_blocks_section_navs';
  info: {
    description: "Auto-generated jump menu built from this page's Section Breaks. Sort by each break's Nav Order (falls back to page order) or strictly by page order.";
    displayName: 'Section Nav';
    icon: 'link';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    label: Schema.Attribute.String;
    sortBy: Schema.Attribute.Enumeration<['navOrder', 'pageOrder']> &
      Schema.Attribute.DefaultTo<'navOrder'>;
  };
}

export interface BlocksStats extends Struct.ComponentSchema {
  collectionName: 'components_blocks_stats';
  info: {
    description: 'A row of headline numbers (e.g. "395,000 Catholics \u00B7 32 Churches \u00B7 5 Districts")';
    displayName: 'Stats / Key Figures';
    icon: 'grid';
  };
  attributes: {
    columns: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 4;
          min: 2;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    stats: Schema.Attribute.Component<'shared.stat', true>;
  };
}

export interface BlocksSteps extends Struct.ComponentSchema {
  collectionName: 'components_blocks_steps';
  info: {
    description: 'An ordered process shown as a numbered timeline (vertical) or columns (horizontal) \u2014 e.g. the RCIA journey';
    displayName: 'Steps / Journey';
    icon: 'bulletList';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    numbered: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    orientation: Schema.Attribute.Enumeration<['vertical', 'horizontal']> &
      Schema.Attribute.DefaultTo<'vertical'>;
    steps: Schema.Attribute.Component<'shared.step', true>;
  };
}

export interface BlocksTabs extends Struct.ComponentSchema {
  collectionName: 'components_blocks_tabs';
  info: {
    description: 'Tabbed content panels \u2014 put alternative views of the same topic behind horizontal tabs';
    displayName: 'Tabs';
    icon: 'layout';
  };
  attributes: {
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    panels: Schema.Attribute.Component<'shared.tab-panel', true>;
  };
}

export interface LayoutDivider extends Struct.ComponentSchema {
  collectionName: 'components_layout_dividers';
  info: {
    description: 'A horizontal rule between sections, optionally with a centred icon (e.g. the church motif)';
    displayName: 'Divider';
    icon: 'minus';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    style: Schema.Attribute.Enumeration<['solid', 'dashed', 'dotted']> &
      Schema.Attribute.DefaultTo<'solid'>;
    width: Schema.Attribute.Enumeration<['narrow', 'default', 'wide']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface LayoutSection extends Struct.ComponentSchema {
  collectionName: 'components_layout_sections';
  info: {
    description: '1\u20133 column layout. Each column holds a content item: text, image, fact or button.';
    displayName: 'Section \u2014 multi-column';
    icon: 'layout';
  };
  attributes: {
    columns: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 3;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<2>;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    heading: Schema.Attribute.String;
    items: Schema.Attribute.Component<'shared.content-item', true>;
    ratio: Schema.Attribute.Enumeration<
      ['equal', '70-30', '30-70', '60-40', '40-60']
    > &
      Schema.Attribute.DefaultTo<'equal'>;
  };
}

export interface LayoutSectionBreak extends Struct.ComponentSchema {
  collectionName: 'components_layout_section_breaks';
  info: {
    description: 'Starts a named page section. Everything below it (until the next Section Break) belongs to this section. The Section Nav block builds the jump menu from these.';
    displayName: 'Section Break';
    icon: 'expand';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    backgroundColor: Schema.Attribute.String &
      Schema.Attribute.CustomField<'plugin::color-picker.color'>;
    navLabel: Schema.Attribute.String;
    navOrder: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    showInNav: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
    transparent: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface SharedAccordionItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_accordion_items';
  info: {
    description: 'One expandable row: a question/title and its rich-text answer';
    displayName: 'Accordion Item';
    icon: 'expand';
  };
  attributes: {
    content: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    openByDefault: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedAnnouncement extends Struct.ComponentSchema {
  collectionName: 'components_shared_announcements';
  info: {
    description: 'Site-wide banner shown above the header (service notices, urgent messages)';
    displayName: 'Announcement Bar';
    icon: 'bell';
  };
  attributes: {
    active: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    backgroundColor: Schema.Attribute.String &
      Schema.Attribute.CustomField<'plugin::color-picker.color'>;
    dismissible: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    link: Schema.Attribute.Component<'shared.link', false>;
    message: Schema.Attribute.String;
  };
}

export interface SharedCard extends Struct.ComponentSchema {
  collectionName: 'components_shared_cards';
  info: {
    description: 'A card with title, text, optional image and link';
    displayName: 'Card';
    icon: 'grid';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    image: Schema.Attribute.Media<'images'>;
    link: Schema.Attribute.Component<'shared.link', false>;
    text: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedContentItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_content_items';
  info: {
    description: 'One cell inside a multi-column Section: text, image, fact or button';
    displayName: 'Content Item';
    icon: 'apps';
  };
  attributes: {
    heading: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    kind: Schema.Attribute.Enumeration<['text', 'image', 'fact', 'button']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'text'>;
    link: Schema.Attribute.Component<'shared.link', false>;
    text: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
  };
}

export interface SharedDesignOptions extends Struct.ComponentSchema {
  collectionName: 'components_shared_design_options';
  info: {
    description: "Appearance settings shared by every block: background colour, spacing, width, alignment. Set a Nav Label to list this block in the page's Section Nav \u2014 Section Breaks are only needed to group several blocks under one shared title/background.";
    displayName: 'Design Options';
    icon: 'brush';
  };
  attributes: {
    alignment: Schema.Attribute.Enumeration<['left', 'center']> &
      Schema.Attribute.DefaultTo<'left'>;
    anchorId: Schema.Attribute.String;
    backgroundColor: Schema.Attribute.String &
      Schema.Attribute.CustomField<'plugin::color-picker.color'>;
    backgroundText: Schema.Attribute.Enumeration<['auto', 'light', 'dark']> &
      Schema.Attribute.DefaultTo<'auto'>;
    border: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    columnWidth: Schema.Attribute.Enumeration<
      ['full', 'half', 'third', 'twoThirds']
    > &
      Schema.Attribute.DefaultTo<'full'>;
    containerWidth: Schema.Attribute.Enumeration<
      ['narrow', 'default', 'wide', 'full']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    navLabel: Schema.Attribute.String;
    navOrder: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    spacing: Schema.Attribute.Enumeration<['compact', 'normal', 'spacious']> &
      Schema.Attribute.DefaultTo<'normal'>;
    title: Schema.Attribute.String;
    transparent: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface SharedDetailItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_detail_items';
  info: {
    description: 'A free-form label + value row (e.g. "Registration closing date" / "31 Dec 2025")';
    displayName: 'Detail Item';
    icon: 'bulletList';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedFileItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_file_items';
  info: {
    description: 'One downloadable document: title, the file itself, and an optional description';
    displayName: 'File Item';
    icon: 'file';
  };
  attributes: {
    description: Schema.Attribute.Text;
    file: Schema.Attribute.Media<'files' | 'images'> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedHeroSlide extends Struct.ComponentSchema {
  collectionName: 'components_shared_hero_slides';
  info: {
    description: 'One slide of the hero carousel: image + optional heading, subheading and button';
    displayName: 'Hero Slide';
    icon: 'picture';
  };
  attributes: {
    cta: Schema.Attribute.Component<'shared.link', false>;
    heading: Schema.Attribute.String;
    image: Schema.Attribute.Component<'shared.image', false>;
    subheading: Schema.Attribute.Text;
  };
}

export interface SharedImage extends Struct.ComponentSchema {
  collectionName: 'components_shared_images';
  info: {
    description: 'Art-directed image: the desktop file plus an optional differently-cropped mobile variant, alt text and caption';
    displayName: 'Image';
    icon: 'picture';
  };
  attributes: {
    alt: Schema.Attribute.String;
    caption: Schema.Attribute.String;
    desktop: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    mobile: Schema.Attribute.Media<'images'>;
  };
}

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_links';
  info: {
    description: 'A label + URL pair used for buttons and navigation. Alternatively pick a Saved Link \u2014 it supplies the URL (and the label, unless overridden here) from the central registry.';
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    label: Schema.Attribute.String;
    savedLink: Schema.Attribute.Relation<'oneToOne', 'api::link.link'>;
    style: Schema.Attribute.Enumeration<['primary', 'outline', 'plain']> &
      Schema.Attribute.DefaultTo<'primary'>;
    url: Schema.Attribute.String;
  };
}

export interface SharedLinkGroup extends Struct.ComponentSchema {
  collectionName: 'components_shared_link_groups';
  info: {
    description: 'A titled group of links with optional lead-in text (e.g. Articles, Support Services)';
    displayName: 'Link Group';
    icon: 'bulletList';
  };
  attributes: {
    leadText: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    links: Schema.Attribute.Component<'shared.link', true>;
    title: Schema.Attribute.String;
  };
}

export interface SharedNavChild extends Struct.ComponentSchema {
  collectionName: 'components_shared_nav_children';
  info: {
    description: 'A second-level dropdown link under a top-level nav item';
    displayName: 'Nav Child';
    icon: 'link';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedNavItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_nav_items';
  info: {
    description: 'A top-level navigation item with an optional dropdown of child links';
    displayName: 'Nav Item';
    icon: 'bulletList';
  };
  attributes: {
    children: Schema.Attribute.Component<'shared.nav-child', true>;
    highlight: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: "Search-engine and social-sharing metadata. Leave blank to fall back to the entry's title and the site defaults.";
    displayName: 'SEO';
    icon: 'search';
  };
  attributes: {
    canonicalURL: Schema.Attribute.String;
    keywords: Schema.Attribute.Text;
    metaDescription: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 320;
      }>;
    metaTitle: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 70;
      }>;
    noFollow: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    noIndex: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    ogImage: Schema.Attribute.Media<'images'>;
  };
}

export interface SharedStat extends Struct.ComponentSchema {
  collectionName: 'components_shared_stats';
  info: {
    description: 'One key figure: a value (e.g. "395,000+") and its label';
    displayName: 'Stat';
    icon: 'grid';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedStep extends Struct.ComponentSchema {
  collectionName: 'components_shared_steps';
  info: {
    description: 'One step of a journey or process: title, rich-text detail, optional icon and link';
    displayName: 'Step';
    icon: 'bulletList';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    link: Schema.Attribute.Component<'shared.link', false>;
    text: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedTabPanel extends Struct.ComponentSchema {
  collectionName: 'components_shared_tab_panels';
  info: {
    description: 'One tab: its label and rich-text panel content';
    displayName: 'Tab Panel';
    icon: 'layout';
  };
  attributes: {
    content: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    label: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.accordion': BlocksAccordion;
      'blocks.alert': BlocksAlert;
      'blocks.button-group': BlocksButtonGroup;
      'blocks.collection-feed': BlocksCollectionFeed;
      'blocks.cta-band': BlocksCtaBand;
      'blocks.downloads': BlocksDownloads;
      'blocks.embed': BlocksEmbed;
      'blocks.form': BlocksForm;
      'blocks.gallery': BlocksGallery;
      'blocks.hero': BlocksHero;
      'blocks.image-banner': BlocksImageBanner;
      'blocks.info-cards': BlocksInfoCards;
      'blocks.link-list': BlocksLinkList;
      'blocks.media-embed': BlocksMediaEmbed;
      'blocks.quote': BlocksQuote;
      'blocks.rich-text': BlocksRichText;
      'blocks.section-nav': BlocksSectionNav;
      'blocks.stats': BlocksStats;
      'blocks.steps': BlocksSteps;
      'blocks.tabs': BlocksTabs;
      'layout.divider': LayoutDivider;
      'layout.section': LayoutSection;
      'layout.section-break': LayoutSectionBreak;
      'shared.accordion-item': SharedAccordionItem;
      'shared.announcement': SharedAnnouncement;
      'shared.card': SharedCard;
      'shared.content-item': SharedContentItem;
      'shared.design-options': SharedDesignOptions;
      'shared.detail-item': SharedDetailItem;
      'shared.file-item': SharedFileItem;
      'shared.hero-slide': SharedHeroSlide;
      'shared.image': SharedImage;
      'shared.link': SharedLink;
      'shared.link-group': SharedLinkGroup;
      'shared.nav-child': SharedNavChild;
      'shared.nav-item': SharedNavItem;
      'shared.seo': SharedSeo;
      'shared.stat': SharedStat;
      'shared.step': SharedStep;
      'shared.tab-panel': SharedTabPanel;
    }
  }
}
