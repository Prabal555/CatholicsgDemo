import type { Schema, Struct } from '@strapi/strapi';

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
    description: 'Full-width linked image';
    displayName: 'Image Banner';
    icon: 'landscape';
  };
  attributes: {
    alt: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface BlocksInfoCards extends Struct.ComponentSchema {
  collectionName: 'components_blocks_info_cards';
  info: {
    description: 'A row of cards (3-column on desktop)';
    displayName: 'Info Cards';
    icon: 'apps';
  };
  attributes: {
    cards: Schema.Attribute.Component<'shared.card', true>;
    heading: Schema.Attribute.String;
  };
}

export interface BlocksLatestArticles extends Struct.ComponentSchema {
  collectionName: 'components_blocks_latest_articles';
  info: {
    description: 'Automatically shows the newest published articles';
    displayName: 'Latest Articles Feed';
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
    description: 'Automatically shows upcoming published events';
    displayName: 'Upcoming Events Feed';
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
    image: Schema.Attribute.Media<'images'>;
    link: Schema.Attribute.Component<'shared.link', false>;
    text: Schema.Attribute.Text;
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

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.cta-band': BlocksCtaBand;
      'blocks.hero': BlocksHero;
      'blocks.image-banner': BlocksImageBanner;
      'blocks.info-cards': BlocksInfoCards;
      'blocks.latest-articles': BlocksLatestArticles;
      'blocks.latest-events': BlocksLatestEvents;
      'blocks.rich-text': BlocksRichText;
      'shared.card': SharedCard;
      'shared.hero-slide': SharedHeroSlide;
      'shared.link': SharedLink;
    }
  }
}
