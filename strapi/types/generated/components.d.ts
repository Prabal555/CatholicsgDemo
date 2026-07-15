import type { Schema, Struct } from '@strapi/strapi';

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
    contentType: Schema.Attribute.Enumeration<
      ['articles', 'events', 'jobs', 'episodes']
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
    layout: Schema.Attribute.Enumeration<['grid', 'list', 'showcase']> &
      Schema.Attribute.DefaultTo<'grid'>;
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
    backgroundImage: Schema.Attribute.Media<'images'>;
    buttons: Schema.Attribute.Component<'shared.link', true>;
    headline: Schema.Attribute.Text;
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
    formType: Schema.Attribute.Enumeration<['enquiry']> &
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
    viewAllLink: Schema.Attribute.Component<'shared.link', false>;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_blocks_heroes';
  info: {
    description: 'Full-width rotating hero carousel. Add one or more slides (image + optional heading/subheading/button). The single heading/subheading/backgroundImage fields below are a fallback for a one-image hero.';
    displayName: 'Hero Banner';
    icon: 'picture';
  };
  attributes: {
    backgroundImage: Schema.Attribute.Media<'images'>;
    cta: Schema.Attribute.Component<'shared.link', false>;
    heading: Schema.Attribute.String;
    slides: Schema.Attribute.Component<'shared.hero-slide', true>;
    subheading: Schema.Attribute.Text;
  };
}

export interface BlocksImageBanner extends Struct.ComponentSchema {
  collectionName: 'components_blocks_image_banners';
  info: {
    description: 'Horizontal image with optional link. Set Design Options \u2192 containerWidth to "full" for a true edge-to-edge image, or keep "default"/"wide" for a contained banner.';
    displayName: 'Wide Image / Banner';
    icon: 'landscape';
  };
  attributes: {
    alt: Schema.Attribute.String;
    design: Schema.Attribute.Component<'shared.design-options', false>;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    url: Schema.Attribute.String;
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

export interface BlocksLatestArticles extends Struct.ComponentSchema {
  collectionName: 'components_blocks_latest_articles';
  info: {
    description: 'Deprecated \u2014 use "Feed \u2014 from a collection" instead. Kept so existing pages keep rendering.';
    displayName: 'Latest Articles Feed (legacy)';
    icon: 'bulletList';
  };
  attributes: {
    category: Schema.Attribute.Enumeration<
      ['All', 'Reflection', 'News', 'Notice']
    > &
      Schema.Attribute.DefaultTo<'All'>;
    count: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    heading: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Latest Articles'>;
  };
}

export interface BlocksLatestEvents extends Struct.ComponentSchema {
  collectionName: 'components_blocks_latest_events';
  info: {
    description: 'Deprecated \u2014 use "Feed \u2014 from a collection" instead. Kept so existing pages keep rendering.';
    displayName: 'Upcoming Events Feed (legacy)';
    icon: 'calendar';
  };
  attributes: {
    count: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    heading: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Upcoming Events'>;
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
    background: Schema.Attribute.Enumeration<
      ['none', 'cream', 'brand', 'dark']
    > &
      Schema.Attribute.DefaultTo<'none'>;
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
    description: 'Appearance settings shared by every block: background, spacing, width, alignment';
    displayName: 'Design Options';
    icon: 'brush';
  };
  attributes: {
    alignment: Schema.Attribute.Enumeration<['left', 'center']> &
      Schema.Attribute.DefaultTo<'left'>;
    background: Schema.Attribute.Enumeration<
      ['none', 'cream', 'brand', 'dark']
    > &
      Schema.Attribute.DefaultTo<'none'>;
    border: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    containerWidth: Schema.Attribute.Enumeration<
      ['narrow', 'default', 'wide', 'full']
    > &
      Schema.Attribute.DefaultTo<'default'>;
    spacing: Schema.Attribute.Enumeration<['compact', 'normal', 'spacious']> &
      Schema.Attribute.DefaultTo<'normal'>;
    width: Schema.Attribute.Enumeration<
      ['full', 'half', 'third', 'twoThirds']
    > &
      Schema.Attribute.DefaultTo<'full'>;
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
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    subheading: Schema.Attribute.Text;
  };
}

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_links';
  info: {
    description: 'A label + URL pair used for buttons and navigation';
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    style: Schema.Attribute.Enumeration<['primary', 'outline', 'plain']> &
      Schema.Attribute.DefaultTo<'primary'>;
    url: Schema.Attribute.String & Schema.Attribute.Required;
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
    leadText: Schema.Attribute.Text;
    links: Schema.Attribute.Component<'shared.link', true>;
    title: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.button-group': BlocksButtonGroup;
      'blocks.collection-feed': BlocksCollectionFeed;
      'blocks.cta-band': BlocksCtaBand;
      'blocks.form': BlocksForm;
      'blocks.gallery': BlocksGallery;
      'blocks.hero': BlocksHero;
      'blocks.image-banner': BlocksImageBanner;
      'blocks.info-cards': BlocksInfoCards;
      'blocks.latest-articles': BlocksLatestArticles;
      'blocks.latest-events': BlocksLatestEvents;
      'blocks.link-list': BlocksLinkList;
      'blocks.media-embed': BlocksMediaEmbed;
      'blocks.quote': BlocksQuote;
      'blocks.rich-text': BlocksRichText;
      'blocks.section-nav': BlocksSectionNav;
      'layout.section': LayoutSection;
      'layout.section-break': LayoutSectionBreak;
      'shared.card': SharedCard;
      'shared.content-item': SharedContentItem;
      'shared.design-options': SharedDesignOptions;
      'shared.detail-item': SharedDetailItem;
      'shared.hero-slide': SharedHeroSlide;
      'shared.link': SharedLink;
      'shared.link-group': SharedLinkGroup;
    }
  }
}
