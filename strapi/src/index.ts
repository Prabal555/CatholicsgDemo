import fs from 'fs';
import path from 'path';
import { setupReviewWorkflow, registerStageSync, applyStageForStatus } from './services/review-workflow';

/**
 * Seeds demo content on first startup:
 *  - role permissions (public read, authenticated submit)
 *  - a demo public user (parishioner@demo.sg / Demo1234!)
 *  - Global nav/footer, the block-composed Home page,
 *    articles, events and jobs (including one pending submission each)
 */

const uploadImage = async (strapi: any, fileName: string, alt: string) => {
  const filePath = path.join(process.cwd(), 'seed-assets', fileName);
  const stats = fs.statSync(filePath);
  const uploaded = await strapi
    .plugin('upload')
    .service('upload')
    .upload({
      files: {
        filepath: filePath,
        originalFilename: fileName,
        mimetype: 'image/svg+xml',
        size: stats.size,
        // v4-style keys kept as fallback
        path: filePath,
        name: fileName,
        type: 'image/svg+xml',
      },
      data: { fileInfo: { name: alt, alternativeText: alt, caption: alt } },
    });
  return Array.isArray(uploaded) ? uploaded[0] : uploaded;
};

// Upload only if a file with this alt/name isn't already in the media library.
// Lets the home-page upgrade run repeatedly without duplicating images.
const uploadImageOnce = async (strapi: any, fileName: string, alt: string) => {
  const existing = await strapi.db
    .query('plugin::upload.file')
    .findOne({ where: { name: alt } });
  if (existing) return existing;
  return uploadImage(strapi, fileName, alt);
};

const grantPermissions = async (strapi: any, roleType: string, actions: string[]) => {
  const role = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: roleType } });
  if (!role) return;
  for (const action of actions) {
    const exists = await strapi.db
      .query('plugin::users-permissions.permission')
      .findOne({ where: { action, role: role.id } });
    if (!exists) {
      await strapi.db
        .query('plugin::users-permissions.permission')
        .create({ data: { action, role: role.id, enabled: true } });
    }
  }
  return role;
};

const READ_ACTIONS = [
  'api::page.page.find',
  'api::page.page.findOne',
  'api::episode.episode.find',
  'api::episode.episode.findOne',
  'api::article.article.find',
  'api::article.article.findOne',
  'api::event.event.find',
  'api::event.event.findOne',
  'api::job.job.find',
  'api::job.job.findOne',
  'api::global.global.find',
  'api::person.person.find',
  'api::link.link.find',
  'api::person.person.findOne',
  'api::event-category.event-category.find',
  'api::event-tag.event-tag.find',
  'api::venue.venue.find',
];

const SUBMIT_ACTIONS = [
  'api::event.event.create',
  'api::event.event.mine',
  'api::event.event.resubmit',
  'api::event.event.saveDraft',
  'api::event.event.requestEdit',
  'api::event.event.requestArchive',
  'api::job.job.create',
  'api::job.job.mine',
  'api::job.job.resubmit',
  'api::job.job.saveDraft',
  'api::job.job.requestEdit',
  'api::job.job.requestArchive',
  'plugin::upload.content-api.upload',
];

// CKEditor 5 (defaultHtml preset) stores rich text as an HTML string.
const richText = (paragraphs: string[]) =>
  paragraphs.map((text) => `<p>${text}</p>`).join('');

const daysFromNow = (days: number, hour = 19) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

// The Home page's block layout. Kept as a function so it can be (re)built both
// on first-run seed and by the idempotent hero upgrade below.
const buildHomeSections = (imgs: any) => [
  {
    __component: 'blocks.hero',
    slides: imgs.heroSlides,
  },
  {
    __component: 'blocks.info-cards',
    heading: null,
    cards: [
      {
        title: 'Online Mass & other faith resources',
        text: 'List of online Mass in different churches and languages, and other online faith resources.',
        link: { label: 'Learn more', url: '/articles', style: 'plain' },
      },
      {
        title: "I've been away. I want to come home.",
        text: 'You have been away from Church for a little while or for quite some time. And you feel a tug at your heart calling you back. Listen to it.',
        link: { label: 'Learn more', url: '/articles', style: 'plain' },
      },
      {
        title: "I'm curious about the Catholic faith.",
        text: 'Heard about the Catholic faith and want to learn more? Come discover the truth, wonder and mystery of the Catholic faith.',
        link: { label: 'Learn more', url: '/articles', style: 'plain' },
      },
    ],
  },
  {
    __component: 'blocks.cta-band',
    headline:
      'Encounter God through the spirit of prayer and the scripture by reflecting and praying the Word of God daily.',
    backgroundImage: { desktop: imgs.cta.id, alt: 'Prayer candle background' },
    buttons: [
      { label: 'Scripture Reflection', url: '/articles', style: 'primary' },
      { label: 'Upcoming Events', url: '/events', style: 'primary' },
    ],
  },
  {
    __component: 'blocks.collection-feed',
    heading: 'Latest Notices & Messages',
    contentType: 'articles',
    category: 'Notice',
    count: 3,
    layout: 'grid',
    viewAllLink: { label: 'Read more notices and messages', url: '/articles', style: 'plain' },
  },
  {
    __component: 'blocks.collection-feed',
    heading: 'Latest Articles',
    contentType: 'articles',
    category: 'Reflection',
    count: 3,
    layout: 'grid',
    viewAllLink: { label: 'Read more articles', url: '/articles', style: 'plain' },
    design: { backgroundColor: 'cream' },
  },
  {
    __component: 'blocks.collection-feed',
    heading: 'Upcoming Events',
    contentType: 'events',
    count: 3,
    layout: 'list',
    viewAllLink: { label: 'See all events', url: '/events', style: 'plain' },
  },
  {
    __component: 'blocks.image-banner',
    image: { desktop: imgs.community.id, alt: 'Get involved in our community' },
    url: '/account',
    alt: 'Get involved in our community',
  },
];

// Names of the real catholic.sg hero banners in the media library. These are
// the actual homepage slider images (text baked in), uploaded from the live
// site. If present we use them as image-only slides (no text overlay, so no
// double text); otherwise we fall back to the bundled SVG banners + overlay.
const REAL_HERO = ['Ordinary Time hero', 'Heart to Heart hero', 'Pastoral Plan hero'];

// Creates the Home page, or rebuilds its hero when the images change. Only ever
// touches the Home page — admin user, review workflow, articles, events and
// jobs are left intact.
const seedOrUpgradeHome = async (strapi: any) => {
  const findFile = (name: string) =>
    strapi.db.query('plugin::upload.file').findOne({ where: { name } });

  const realFiles = await Promise.all(REAL_HERO.map(findFile));
  const haveReal = realFiles.every(Boolean);

  let heroSlides: any[];
  let heroTag: string;
  if (haveReal) {
    heroTag = 'real';
    // Image-only: the banners already contain their headings/subtitles.
    heroSlides = realFiles.map((f: any) => ({ image: { desktop: f.id, alt: f.name } }));
  } else {
    heroTag = 'svg-fallback';
    const heroOrdinary = await uploadImageOnce(strapi, 'hero-ordinary-time.svg', 'Ordinary Time banner');
    const heroAdvent = await uploadImageOnce(strapi, 'hero-advent.svg', 'Advent banner');
    const heroEaster = await uploadImageOnce(strapi, 'hero-easter.svg', 'Easter banner');
    heroSlides = [
      { image: { desktop: heroOrdinary.id, alt: 'Ordinary Time banner' }, heading: 'Ordinary Time', subheading: 'How great is your name, O Lord our God, through all the earth!', cta: { label: 'Upcoming Events', url: '/events', style: 'primary' } },
      { image: { desktop: heroAdvent.id, alt: 'Advent banner' }, heading: 'Come, Lord Jesus', subheading: 'Prepare the way of the Lord in your heart this season of grace.', cta: { label: 'Scripture Reflection', url: '/articles', style: 'primary' } },
      { image: { desktop: heroEaster.id, alt: 'Easter banner' }, heading: 'He is Risen', subheading: 'Rejoice, for Christ has conquered death. Alleluia!', cta: { label: 'Read Reflections', url: '/articles', style: 'primary' } },
    ];
  }

  const imgs = {
    heroSlides,
    cta: await uploadImageOnce(strapi, 'cta-prayer.svg', 'Prayer candle background'),
    community: await uploadImageOnce(strapi, 'banner-community.svg', 'Community banner'),
  };

  const home = await strapi.documents('api::page.page').findFirst({
    filters: { slug: 'home' },
    status: 'draft',
    populate: {
      sections: {
        on: {
          'blocks.hero': { populate: { slides: { populate: { image: { populate: '*' } } } } },
          'blocks.collection-feed': { populate: '*' },
        },
      },
    },
  });
  const hero = home?.sections?.find((s: any) => s.__component === 'blocks.hero');
  // shared.image shape; pages built before the switch have no nested desktop
  // and therefore rebuild automatically.
  const firstImg = hero?.slides?.[0]?.image?.desktop?.name;
  // Home must also be on the V2 layout (query-driven feeds, not legacy blocks).
  const hasFeeds = !!home?.sections?.some(
    (s: any) => s.__component === 'blocks.collection-feed'
  );
  // Design freshness: the background->backgroundColor rename dropped the old
  // column, so pages built before it lost their cream banding — rebuild when
  // no feed block carries its backgroundColor any more (the Latest Articles
  // feed is seeded with cream).
  const hasDesignColors = !!home?.sections?.some(
    (s: any) => s.__component === 'blocks.collection-feed' && s.design?.backgroundColor
  );
  // Up to date when the hero already uses the intended image set.
  const upToDate =
    !!home &&
    hasFeeds &&
    hasDesignColors &&
    !!hero?.slides?.length &&
    (haveReal ? firstImg === REAL_HERO[0] : !REAL_HERO.includes(firstImg));
  if (upToDate) return;

  if (home) {
    await strapi.documents('api::page.page').delete({ documentId: home.documentId });
    strapi.log.info(`Seed: rebuilding Home hero (${heroTag}).`);
  }
  await strapi.documents('api::page.page').create({
    data: { title: 'Home', slug: 'home', sections: buildHomeSections(imgs) },
    status: 'published',
  });
};

// Idempotently creates a demo article showcasing an embedded, centre-aligned
// video. Open it in Strapi to see the in-editor video preview and the alignment
// toolbar; it renders the video on the public site too. Uses the semantic
// <figure class="media"><oembed> format so CKEditor round-trips it as a media
// widget (with the alignment class fed to the MediaAlign plugin).
const ensureVideoDemoArticle = async (strapi: any) => {
  const existing = await strapi
    .documents('api::article.article')
    .findFirst({ filters: { slug: 'video-embedding-demo' } });
  if (existing) return;

  const body =
    '<h2>Embedding &amp; aligning a video</h2>' +
    '<p>This article demonstrates a video embedded through the rich-text editor. ' +
    'Open it in Strapi (Content Manager &rarr; Article) to see the video preview ' +
    'directly in the editor, then select the video to reveal the alignment toolbar ' +
    '&mdash; Align left, Center, Align right and Full width &mdash; just like images.</p>' +
    '<figure class="media media-align-center">' +
    '<oembed url="https://www.youtube.com/watch?v=aqz-KE-bpKQ"></oembed>' +
    '</figure>' +
    '<p>The alignment you choose is saved with the content and is reflected here on ' +
    'the public site. Try switching it to <em>Align left</em> and watch the text wrap ' +
    'around the video.</p>';

  await strapi.documents('api::article.article').create({
    data: {
      title: 'Video Embedding Demo',
      slug: 'video-embedding-demo',
      category: 'News',
      excerpt:
        'How to embed a video in the rich-text editor and align it left, centre, right or full-width — no HTML required.',
      body,
    },
    status: 'published',
  });
  strapi.log.info('Seed: created "Video Embedding Demo" article.');
};

// Heart-to-Heart sessions as data records (real titles + videos from
// catholic.sg). Available to any page through the "Feed — from a collection"
// block; the /heart-to-heart page itself demonstrates the rich-text approach.
const ensureEpisodes = async (strapi: any) => {
  // v2 upgrade: earlier seeds used invented sessions — replace them.
  const stale = await strapi
    .documents('api::episode.episode')
    .findFirst({ filters: { slug: 'faith-in-the-workplace' } });
  if (stale) {
    const all = await strapi.documents('api::episode.episode').findMany({});
    for (const e of all) {
      await strapi.documents('api::episode.episode').delete({ documentId: e.documentId });
    }
    strapi.log.info('Seed: removed placeholder episodes.');
  }
  const existing = await strapi.documents('api::episode.episode').findFirst();
  if (existing) return;

  const episodes = [
    {
      title: 'Vocation: Not a One-time Decision',
      slug: 'vocation-not-a-one-time-decision',
      sessionNumber: 9,
      videoUrl: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
      description: richText([
        'Most people think a vocation is a one-time choice between marriage and religious life. But what if a vocation is a series of "callings" lasting a lifetime?',
      ]),
      resources: [
        { label: 'What Your Vocation Is Not', url: 'https://www.catholic.sg/what-your-vocation-is-not/', style: 'plain' },
      ],
    },
    {
      title: 'Life as A Student: Where does God fit in?',
      slug: 'life-as-a-student-where-does-god-fit-in',
      sessionNumber: 8,
      videoUrl: 'https://www.youtube.com/watch?v=TdCqLqIu-qY',
      description: richText([
        'Being a student today isn’t easy. Exams, mental health struggles, relationships, expectations — so where is God in all of this?',
      ]),
      resources: [
        { label: 'Office for Young People', url: 'https://www.oyp.org.sg/', style: 'plain' },
      ],
    },
    {
      title: 'When Love Gets Complicated: Relationships that Differ from the Ideal',
      slug: 'when-love-gets-complicated',
      sessionNumber: 7,
      videoUrl: 'https://www.youtube.com/watch?v=vqFIYnDwbpU',
      description: richText([
        'A frank conversation on relationships that differ from the ideal, and how the Church accompanies everyone with truth and compassion.',
      ]),
      resources: [],
    },
  ];
  for (const e of episodes) {
    await strapi.documents('api::episode.episode').create({ data: e, status: 'published' });
  }
  strapi.log.info('Seed: created Heart-to-Heart episodes.');
};

// Creates an editor-composed page, or rebuilds it when `marker` (a string
// expected somewhere in the current block content) is missing — lets us ship
// improved page layouts to databases that already seeded the old version.
const ensurePage = async (strapi: any, slug: string, marker: string, data: any) => {
  const existing = await strapi.documents('api::page.page').findFirst({
    filters: { slug },
    populate: {
      sections: {
        on: {
          'blocks.rich-text': { populate: '*' },
          'blocks.media-embed': { populate: '*' },
          'blocks.section-nav': { populate: '*' },
          'layout.section-break': { populate: '*' },
          'blocks.image-banner': { populate: '*' },
          'blocks.link-list': { populate: { groups: { populate: '*' } } },
          'blocks.info-cards': { populate: { cards: { populate: '*' } } },
          'blocks.form': { populate: '*' },
          'blocks.accordion': { populate: '*' },
          'blocks.stats': { populate: { stats: { populate: '*' } } },
          'blocks.steps': { populate: { steps: { populate: '*' } } },
          'blocks.downloads': { populate: { files: { populate: '*' } } },
          'blocks.tabs': { populate: '*' },
          'blocks.alert': { populate: '*' },
          'blocks.collection-feed': { populate: '*' },
          'blocks.embed': { populate: '*' },
          'blocks.gallery': { populate: '*' },
          'layout.divider': { populate: '*' },
          'layout.section': { populate: { items: { populate: '*' } } },
        },
      },
    },
  });
  if (existing && JSON.stringify(existing.sections ?? []).includes(marker)) return;
  if (existing) {
    await strapi.documents('api::page.page').delete({ documentId: existing.documentId });
    strapi.log.info(`Seed: rebuilding "${slug}" page.`);
  }
  await strapi.documents('api::page.page').create({ data, status: 'published' });
  strapi.log.info(`Seed: created "${slug}" page.`);
};

/* ---- Heart-to-Heart sessions rendered as pure rich text -----------------
 * Each session is ONE Rich Text block: heading + video floated left
 * (CKEditor's media alignment) + wrapping description + resource lists.
 * No bespoke components — this is exactly what an editor produces in the
 * CKEditor toolbar (Insert media → Align left).
 */
const H2H_SESSIONS: Array<{
  n: number;
  title: string;
  video: string;
  paragraphs: string[];
  articles?: Array<[string, string]>;
  support?: Array<[string, string]>;
  photos?: string;
}> = [
  {
    n: 9,
    title: 'Vocation: Not a One-time Decision',
    video: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
    paragraphs: [
      'Most people think a vocation is a one-time choice between marriage and religious life. But what if a vocation is a series of “callings” lasting a lifetime?',
      'Join us for a Heart-to-Heart Conversation with Cardinal William Goh as we rediscover what vocation truly means: not just something to “figure out,” but a path to grow in holiness each day.',
      'Whether you’re still discerning or struggling to live it out, come and be encouraged by how God is calling you now.',
    ],
    articles: [
      ['St. Josemaría Escrivá, Opus Dei, and the Universal Call to Holiness', 'https://www.ncregister.com/commentaries/50th-anniversary-josemaria-escriva-opus-dei'],
      ['What Your Vocation Is Not', 'https://www.catholic.sg/what-your-vocation-is-not/'],
      ['Guidance in Confusion: How Do I Know If I Have a Vocation?', 'https://stpaulcenter.com/posts/how-do-i-know-if-i-have-a-vocation-guidance-in-confusion'],
      ['Discernment is Not About You', 'https://catholicgentleman.com/2024/11/discernment-is-not-about-you/'],
      ['The 7 Most Common Mistakes You Can Make While Discerning Your Vocation', 'https://www.timglemkowski.com/blog/the-7-most-common-mistakes-you-can-make-while-discerning-your-vocation'],
      ['What If You Miss Your Vocation?', 'https://aleteia.org/2025/10/19/what-if-you-miss-your-vocation/'],
      ['Interested in the Priestly and Religious Life? Find Out More', 'https://www.catholic.sg/participate/vocations/'],
    ],
    support: [
      ['CHOICE Singapore', 'https://choice.familylife.sg/'],
      ['St. Francis Xavier Major Seminary', 'https://seminary.catholic.sg/'],
    ],
    photos: 'https://www.flickr.com/photos/catholicsg/albums/72177720334077522/',
  },
  {
    n: 8,
    title: 'Life as A Student: Where does God fit in?',
    video: 'https://www.youtube.com/watch?v=TdCqLqIu-qY',
    paragraphs: [
      'Being a student today isn’t easy.',
      'Exams, mental health struggles, relationships, expectations — sometimes it feels like we’re just trying to keep up, let alone thrive.',
      'So where is God in all of this? Does faith actually help when life gets stressful and confusing?',
    ],
    articles: [
      ['Overwhelmed by the Stress of Life? Here’s a Way to Find God in It', 'https://thejesuitpost.org/2022/07/overwhelmed-by-the-stress-of-life-heres-a-way-to-find-god-in-it/'],
      ['Living Your Faith in the Everyday', 'https://lifeteen.com/living-faith-everyday/'],
      ['Evangelize, Young People!', 'https://www.ncregister.com/features/evangelize-young-people'],
      ['Discerning a Vocation: A Young Woman’s Journey to Find Her Calling', 'https://bustedhalo.com/ministry-resources/discerning-a-vocation-a-young-womans-journey-to-find-her-calling/'],
    ],
    support: [
      ['Office for Young People — for youths (17–35) searching for a community', 'https://www.oyp.org.sg/'],
      ['Choice Singapore — retreats tailored for youths (18–40)', 'https://choice.familylife.sg/'],
    ],
    photos: 'https://www.flickr.com/photos/catholicsg/albums/72177720332180436/',
  },
  {
    n: 7,
    title: 'When Love Gets Complicated: Relationships that Differ from the Ideal',
    video: 'https://www.youtube.com/watch?v=vqFIYnDwbpU',
    paragraphs: [
      'A frank conversation on relationships that differ from the ideal, and how the Church accompanies everyone with truth and compassion.',
    ],
  },
  {
    n: 6,
    title: 'Realities of Parenthood: From Desiring to Raising Children',
    video: 'https://www.youtube.com/watch?v=TpEqhIEL3IU',
    paragraphs: [
      'From the longing for children to the daily realities of raising them — a conversation for parents at every stage of the journey.',
    ],
  },
  {
    n: 5,
    title: 'Marriage: Relevant? Impossible?',
    video: 'https://www.youtube.com/watch?v=GBt5PcF3m7E',
    paragraphs: [
      'Is lifelong marriage still relevant today — or has it become impossible? Cardinal Goh responds to real questions from couples and singles.',
    ],
  },
  {
    n: 4,
    title: 'Hurt and Reconciliation',
    video: 'https://www.youtube.com/watch?v=_qSibg2HTlo',
    paragraphs: [
      'On wounds given and received — within families, within the Church — and the long road of forgiveness and reconciliation.',
    ],
  },
  {
    n: 3,
    title: 'I’m a Christian, Now What?',
    video: 'https://www.youtube.com/watch?v=LNKLVVLnZ_Q',
    paragraphs: [
      'Baptism is a beginning, not a finish line. What does it actually look like to live as a disciple after saying yes?',
    ],
  },
  {
    n: 2,
    title: 'Next Gen: The Future of the Church',
    video: 'https://www.youtube.com/watch?v=WStFqBGCbo4',
    paragraphs: [
      'Young Catholics share their hopes and frustrations, and Cardinal Goh responds on the future of the Church in Singapore.',
    ],
  },
  {
    n: 1,
    title: 'Catholic Church Today: Relevant? Inclusive?',
    video: 'https://www.youtube.com/watch?v=6q3AbTKxMuM',
    paragraphs: [
      'The inaugural conversation: is the Catholic Church today relevant and inclusive? An honest dialogue on the questions many carry quietly.',
    ],
  },
];

// Session body = ONLY the video (aligned left, text wraps) + description.
// The session title/number live on the Section Break component; resources and
// albums are their own typed blocks.
const sessionBodyHtml = (s: (typeof H2H_SESSIONS)[number]) =>
  `<figure class="media media-align-left"><oembed url="${s.video}"></oembed></figure>` +
  s.paragraphs.map((p) => `<p>${p}</p>`).join('');

const toLinks = (items: Array<[string, string]>) =>
  items.map(([label, url]) => ({ label, url, style: 'plain' }));

// The two V2 showcase pages: composed purely from dynamic-zone blocks, no code.
// Long mixed content (sessions, messages, extra videos) lives in Rich Text
// blocks — CKEditor handles video embeds + alignment, so no bespoke components.
const ensureDemoPages = async (strapi: any) => {
  // Hero: prefer the real banner if it's in the media library (same convention
  // as the home hero), otherwise the bundled SVG.
  const realH2hHero = await strapi.db
    .query('plugin::upload.file')
    .findOne({ where: { name: 'Heart to Heart hero' } });
  const h2hHero =
    realH2hHero ?? (await uploadImageOnce(strapi, 'hero-heart-to-heart.svg', 'Heart to Heart banner'));

  // Placeholder album photos (shared by the session galleries).
  const albumIds: number[] = [];
  for (let i = 1; i <= 5; i++) {
    const f = await uploadImageOnce(strapi, `album-photo-${i}.svg`, `Session album photo ${i}`);
    albumIds.push(f.id);
  }

  // Sessions appear newest-first on the page; the Section Nav sorts by
  // navOrder so the jump menu still reads Session 1 → 9.
  const sessionBlocks = H2H_SESSIONS.flatMap((s, i) => {
    const blocks: any[] = [
      {
        __component: 'layout.section-break',
        title: s.title,
        navLabel: `Session ${s.n}`,
        navOrder: s.n,
        showInNav: true,
        anchorId: `session${s.n}`,
        backgroundColor: i % 2 === 0 ? 'cream' : 'none',
      },
      {
        __component: 'blocks.rich-text',
        content: sessionBodyHtml(s),
        design: { backgroundColor: 'none', spacing: 'compact', containerWidth: 'default' },
      },
    ];
    if (s.articles?.length || s.support?.length) {
      blocks.push({
        __component: 'blocks.link-list',
        heading: 'Resources',
        groups: [
          ...(s.articles?.length ? [{ title: 'Articles', links: toLinks(s.articles) }] : []),
          ...(s.support?.length
            ? [{ title: 'Support Services', links: toLinks(s.support) }]
            : []),
        ],
        design: { spacing: 'compact' },
      });
    }
    if (s.photos) {
      blocks.push({
        __component: 'blocks.gallery',
        images: albumIds,
        columns: 5,
        aspectRatio: 'landscape',
        viewAllLink: { label: 'View full album', url: s.photos, style: 'primary' },
        design: { spacing: 'compact', alignment: 'center' },
      });
    }
    return blocks;
  });

  const communityBanner = await uploadImageOnce(strapi, 'banner-community.svg', 'Community banner');
  await ensurePage(strapi, 'heart-to-heart', '"backgroundColor":"cream"', {
    title: 'Heart-to-Heart Conversations',
    slug: 'heart-to-heart',
    sections: [
      { __component: 'blocks.hero', slides: [{ image: { desktop: h2hHero.id, alt: 'Heart to Heart banner' } }] },
      {
        __component: 'blocks.rich-text',
        content:
          '<h2>About Heart-to-Heart Conversations with Cardinal William Goh</h2>' +
          '<p>This is a unique series of dialogue sessions which offers you the opportunity to connect with His Eminence face-to-face on matters close to your heart. These conversations aim to facilitate open dialogue on themes crucial to our Church and community and provide pastoral guidance.</p>',
      },
      {
        __component: 'blocks.button-group',
        buttons: [
          { label: 'YouTube', url: 'https://www.youtube.com/@CatholicSG', style: 'primary' },
          { label: 'Spotify', url: 'https://open.spotify.com', style: 'primary' },
        ],
        design: { alignment: 'center', spacing: 'compact' },
      },
      {
        __component: 'blocks.section-nav',
        label: 'Jump to a session:',
        sortBy: 'navOrder',
        design: { backgroundColor: 'cream', spacing: 'compact', alignment: 'center' },
      },
      ...sessionBlocks,
      // Full-width horizontal image: Wide Image / Banner block with
      // Design Options → containerWidth = "full" (edge-to-edge, no gutter).
      {
        __component: 'blocks.image-banner',
        image: { desktop: communityBanner.id, alt: 'Community banner' },
        url: '/account',
        alt: 'Get involved in our community',
        design: { containerWidth: 'full', spacing: 'compact' },
      },
    ],
  });

  const assemblyLogo = await uploadImageOnce(strapi, 'assembly-logo.svg', 'Assembly 2025 logo');
  const iconCalendar = await uploadImageOnce(strapi, 'icon-calendar.svg', 'Calendar icon');
  const iconChurch = await uploadImageOnce(strapi, 'icon-church.svg', 'Church icon');
  const iconPeople = await uploadImageOnce(strapi, 'icon-people.svg', 'People icon');

  await ensurePage(strapi, 'assembly2025', '"columnWidth":"half"', {
    title: 'Archdiocesan Assembly 2025',
    slug: 'assembly2025',
    sections: [
      // Preamble = ONE rich-text block, exactly as an editor would author it:
      // logo image aligned left (text wraps), intro paragraphs, then the
      // centred "Closing Remarks" heading + video + commentary.
      {
        __component: 'blocks.rich-text',
        content:
          `<figure class="image image-style-align-left"><img src="${assemblyLogo.url}" alt="Singapore Archdiocesan Assembly 2025"></figure>` +
          '<h2>“With Christ, Building the Kingdom of God”</h2>' +
          '<p>The 2025 Archdiocesan Assembly is a continuation of the <a href="/articles">synodal process</a> in our diocese. In particular, it is a follow-on of the 2022 Archdiocesan Assembly to discern the will of God for our Church in Singapore.</p>' +
          '<p>The theme of the 2025 Assembly is ‘With Christ, Building the Kingdom of God.’ It expresses Jesus’ call for us to participate in his mission of establishing God’s kingdom here and now.</p>' +
          '<p>The conversations at the 2025 Archdiocesan Assembly will enable the Church to discern and develop the next 10-year Pastoral Plan for the diocese of Singapore.</p>' +
          '<h2 style="text-align:center;">Closing Remarks by Cardinal William Goh</h2>' +
          '<figure class="media media-align-center"><oembed url="https://www.youtube.com/watch?v=oiqrLB2XPJU"></oembed></figure>' +
          '<p>At the close of the 2025 Assembly, Cardinal Goh said that while all pastoral priorities are important, ‘building communities of faith’ and ‘lifelong formation for evangelisation and mission’ will be the focus in the next two to three years. He added that the pastoral priorities would be implemented by a Curia which would be formed after the Assembly.</p>' +
          '<p>Going forward, the Archdiocesan Assembly would be held every two or three years. The next Assembly would take the form of a two-part programme – an evaluation of this year’s pastoral priorities, followed by an advancement of other important issues for the diocese.</p>',
        design: { spacing: 'compact', containerWidth: 'default' },
      },
      {
        __component: 'blocks.section-nav',
        sortBy: 'pageOrder',
        design: { backgroundColor: 'cream', spacing: 'compact', alignment: 'center' },
      },

      // 2 · Assembly report + 2025 highlights video.
      {
        __component: 'layout.section-break',
        title: '2025 Archdiocesan Assembly Report',
        navLabel: 'Assembly Report',
        anchorId: 'assembly-report',
        backgroundColor: 'cream',
      },
      {
        __component: 'blocks.rich-text',
        content: richText([
          'At the Assembly, there was broad support for the proposed pastoral priorities and direction set out in the Schema. Through a sensing survey conducted, 96% of the participants indicated their support and commitment to the pastoral priorities.',
        ]),
        design: { spacing: 'compact', containerWidth: 'default' },
      },
      {
        __component: 'blocks.media-embed',
        heading: '2025 Archdiocesan Assembly Highlights',
        mediaUrl: 'https://www.youtube.com/watch?v=u9obW1JYahU',
        design: { alignment: 'center', spacing: 'compact' },
      },

      // 3 · About: ONE rich-text block (headings, prose, blockquotes) inside
      // the red-bordered box the original page uses (Design Options → border).
      {
        __component: 'layout.section-break',
        title: 'About the Assembly',
        navLabel: 'About the Assembly',
        anchorId: 'about-the-assembly',
        backgroundColor: 'none',
        showInNav: true,
      },
      {
        __component: 'blocks.rich-text',
        content:
          '<h3>What is the Archdiocesan Assembly?</h3>' +
          '<p>It is a gathering of a representative group of Catholics in Singapore to listen, speak and co-discern the will of God for our local Church.</p>' +
          '<blockquote><p><i>“The diocesan synod is an assembly of selected priests and other members of Christ’s faithful of a particular Church which, for the good of the whole diocesan community, assists the diocesan Bishop”<br>– 1983 Code of Canon Law, Canon 460</i></p></blockquote>' +
          '<h3>Why is it important?</h3>' +
          '<p>The Church is the Body of Christ. Through the delegates of the Archdiocesan Assembly, the people of God contribute to the shaping of the pastoral vision of the Church. In so doing, the laity participate in co-responsibility with the clergy in the mission of Christ.</p>' +
          '<blockquote><p><i>“Christ conferred on the Apostles and their successors the duty of teaching, sanctifying, and ruling in His name and power. But the laity likewise share in the priestly, prophetic, and royal office of Christ and therefore have their own share in the mission of the whole people of God in the Church and in the world.”<br>– Apostolicam Actuositatem</i></p></blockquote>',
        design: { spacing: 'compact', containerWidth: 'default', border: true },
      },

      // 4 · Event facts: icon cards (calendar / church / people).
      {
        __component: 'layout.section-break',
        title: '2025 Archdiocesan Assembly',
        navLabel: 'Event Details',
        anchorId: 'event-details',
        backgroundColor: 'none',
      },
      {
        __component: 'blocks.info-cards',
        variant: 'icon',
        cards: [
          { title: 'Date', text: 'Saturday, 1 March 2025', icon: iconCalendar.id },
          { title: 'Venue', text: 'St Joseph Institution, 38 Malcolm Road', icon: iconChurch.id },
          {
            title: 'Delegates',
            text: 'Clergy, Religious, Laity who represent our churches, organisations, schools and communities in the Archdiocese.',
            icon: iconPeople.id,
          },
        ],
        design: { spacing: 'compact' },
      },

      // 5 · Pastoral message: flowing prose — exactly what rich text is for.
      {
        __component: 'layout.section-break',
        title: 'Pastoral Message for the 2025 Archdiocesan Assembly',
        navLabel: 'Pastoral Message',
        anchorId: 'pastoral-message',
        backgroundColor: 'none',
      },
      {
        __component: 'blocks.rich-text',
        content:
          '<p>My dearest brothers and sisters in Christ,</p>' +
          '<p>In 2021, the Holy Father Pope Francis invited the entire Church to be involved in the synodal process. It has been a grace-filled journey for us – walking together in spiritual and ecclesial discernment through prayerful dialogue with the Word of God. From our Synodal Conversations and inaugural Archdiocesan Assembly in 2022, we heard many of your hopes and concerns for the Church in Singapore. In 2023, the Archdiocesan Pastoral Council was set up to look more deeply into issues raised at the Assembly. After many and extensive engagement and conversations with different groups of the Church over the course of two years, a schema of the possible directions forward for our Church, has been put forth for discernment by our whole diocese.</p>' +
          '<p>On 1 March 2025, we head into our second Archdiocesan Assembly during this Jubilee Year of Hope. I am happy to announce the topic of this Assembly: “With Christ, Building the Kingdom of God”. As we continue this journey, it is imperative to keep in mind Jesus’ call to us to participate in his mission of establishing God’s Kingdom.</p>' +
          '<p>I invite all of you to join me and pray for a Spirit-filled Assembly!</p>' +
          '<p>Yours devotedly in Christ,<br>H.Em. William Cardinal Goh<br>Archbishop of Singapore<br>5 Feb 2025</p>',
        design: { spacing: 'compact', containerWidth: 'default' },
      },

      // 6 · 2022 highlights video.
      {
        __component: 'layout.section-break',
        title: '2022 Archdiocesan Assembly Highlights',
        navLabel: '2022 Highlights',
        anchorId: '2022-highlights',
        backgroundColor: 'cream',
      },
      {
        __component: 'blocks.media-embed',
        mediaUrl: 'https://www.youtube.com/watch?v=Iie2jFc8kuM',
        design: { alignment: 'center', spacing: 'compact' },
      },

      // 7 · Enquiries form + live events feed.
      {
        __component: 'layout.section-break',
        title: 'Enquiries',
        navLabel: 'Enquiries',
        anchorId: 'enquiries',
        backgroundColor: 'none',
      },
      // Two blocks sharing one horizontal row: Design Options → width "half"
      // on consecutive blocks packs them into the same grid row.
      {
        __component: 'blocks.form',
        formType: 'enquiry',
        submitLabel: 'Submit',
        successMessage: 'Thank you — we have received your enquiry and will be in touch.',
        design: { spacing: 'compact', columnWidth: 'half', backgroundColor: 'cream' },
      },
      {
        __component: 'blocks.collection-feed',
        heading: 'Related Events',
        contentType: 'events',
        count: 2,
        layout: 'list',
        viewAllLink: { label: 'See all events', url: '/events', style: 'plain' },
        design: { columnWidth: 'half' },
      },
    ],
  });
};

// Event taxonomies + venues (idempotent by unique name), and a one-time
// upgrade of the flagship seeded event with the full detail set from the
// real catholic.sg event page (cost, categories, tags, website, venue,
// organiser details, free-form "Other" rows).
const ensureEventTaxonomies = async (strapi: any) => {
  const ensureByName = async (uid: string, data: any) => {
    const existing = await strapi.documents(uid).findFirst({ filters: { name: data.name } });
    return existing ?? (await strapi.documents(uid).create({ data }));
  };

  const categoryNames = [
    'Courses and Workshops',
    'Retreats & Programmes',
    'Talks & Seminars',
    'Prayer & Worship',
    'Family & Youth',
  ];
  const tagNames = ['discipleship', 'formation', 'leadership', 'prayer', 'family', 'youth'];
  const venues = [
    {
      name: 'Agape Village',
      address: '7A Lorong 8 Toa Payoh Singapore 319264',
      googleMapUrl: 'https://maps.google.com/?q=Agape+Village+7A+Lorong+8+Toa+Payoh+Singapore+319264',
    },
    {
      name: 'Church of the Holy Cross',
      address: '450 Clementi Ave 1, Singapore 129930',
      googleMapUrl: 'https://maps.google.com/?q=Church+of+the+Holy+Cross+450+Clementi+Ave+1',
    },
    {
      name: 'CANA The Catholic Centre',
      address: '55 Waterloo Street #02-00, Singapore 187954',
      googleMapUrl: 'https://maps.google.com/?q=CANA+The+Catholic+Centre+55+Waterloo+Street',
    },
  ];

  const cats: Record<string, any> = {};
  for (const name of categoryNames) {
    cats[name] = await ensureByName('api::event-category.event-category', { name });
  }
  const tags: Record<string, any> = {};
  for (const name of tagNames) {
    tags[name] = await ensureByName('api::event-tag.event-tag', { name });
  }
  const vens: Record<string, any> = {};
  for (const v of venues) {
    vens[v.name] = await ensureByName('api::venue.venue', v);
  }

  // Upgrade the flagship demo event once (marker: cost not yet set).
  const flagship = await strapi.documents('api::event.event').findFirst({
    filters: { slug: 'catholic-leadership-formation-journey' },
  });
  if (flagship && !flagship.cost) {
    await strapi.documents('api::event.event').update({
      documentId: flagship.documentId,
      data: {
        cost: '$1100',
        website: 'https://catholicleader.sg/elisha-leadership-journey-for-new-emerging-leaders/',
        categories: {
          set: [cats['Courses and Workshops'].documentId, cats['Retreats & Programmes'].documentId],
        },
        tags: {
          set: [
            tags['discipleship'].documentId,
            tags['formation'].documentId,
            tags['leadership'].documentId,
          ],
        },
        eventVenue: { set: [vens['Agape Village'].documentId] },
        organiserPhone: '97323368',
        organiserEmail: 'enquiry.clc@catholic.org.sg',
        organiserWebsite: 'https://catholicleader.sg',
        otherDetails: [
          { label: 'Event/Registration Contact email', value: 'enquiry.clc@catholic.org.sg' },
          { label: 'Event/Registration Contact telephone', value: '8987 3193' },
          { label: 'Registration closing date', value: '31 Dec 2025' },
        ],
      },
    });
    await strapi.documents('api::event.event').publish({ documentId: flagship.documentId });
    strapi.log.info('Seed: upgraded flagship event with full details.');
  }
};

/* ---- People (profiled individuals surfaced via the Feed block) ---------- */

const DEMO_PEOPLE = [
  {
    name: 'Cardinal William Goh',
    slug: 'cardinal-william-goh',
    role: 'Archbishop of Singapore',
    order: 1,
    portrait: 1,
    bio: [
      'Cardinal William Goh has served as Archbishop of Singapore since 2013 and was elevated to the College of Cardinals in 2022.',
      'He leads the Archdiocese in its vision of becoming a vibrant, evangelising and missionary Church.',
    ],
  },
  {
    name: 'Msgr James Yeo',
    slug: 'msgr-james-yeo',
    role: 'Vicar-General',
    order: 2,
    portrait: 2,
    bio: [
      'An ecclesiology of communion has to discern what it truly means to be inclusive without compromising the truths of the Catholic faith.',
    ],
  },
  {
    name: 'Msgr Peter Zhang',
    slug: 'msgr-peter-zhang',
    role: 'Vicar-General',
    order: 3,
    portrait: 3,
    bio: [
      'My hope is that we, together as the People of God, discover the signs of the times, discern the Will of God, and cooperate with the Risen Lord to proclaim the Good News.',
    ],
  },
  {
    name: 'Fr Terence Kesavan',
    slug: 'fr-terence-kesavan',
    role: 'Chancellor',
    order: 4,
    portrait: 4,
    bio: [
      'May the work of the Chancery be a channel of God’s blessings for the Archdiocese and all who serve in it.',
    ],
  },
];

const ensurePeople = async (strapi: any) => {
  const existing = await strapi
    .documents('api::person.person')
    .findFirst({ filters: { slug: DEMO_PEOPLE[0].slug } });
  if (existing) return;
  for (const p of DEMO_PEOPLE) {
    const photo = await uploadImageOnce(strapi, `portrait-${p.portrait}.svg`, `Portrait — ${p.name}`);
    await strapi.documents('api::person.person').create({
      data: {
        name: p.name,
        slug: p.slug,
        role: p.role,
        group: 'Archdiocesan Curia',
        order: p.order,
        photo: photo.id,
        bio: richText(p.bio),
        links: [],
      },
      status: 'published',
    });
  }
  strapi.log.info('Seed: created demo people (Archdiocesan Curia).');
};

/* ---- i18n: make sure a locale exists ------------------------------------ */
const ensureLocale = async (strapi: any, code: string, name: string) => {
  const existing = await strapi.db.query('plugin::i18n.locale').findOne({ where: { code } });
  if (existing) return;
  await strapi.db.query('plugin::i18n.locale').create({ data: { code, name } });
  strapi.log.info(`Seed: created locale ${code} (${name}).`);
};

/* ---- Saved Links: central registry of reused destinations --------------- */
const ensureSavedLinks = async (strapi: any) => {
  const wanted = [
    { name: 'Donate (GIFT)', url: 'https://catholicfoundation.sg/give/', description: 'Catholic Foundation giving page — referenced by buttons across the site.' },
    { name: 'CatholicSG WhatsApp Channel', url: 'https://whatsapp.com/channel/catholicsg', description: 'Official WhatsApp channel.' },
    { name: 'RCIA Journey', url: '/component-showcase#journey', description: 'Internal anchor to the RCIA journey section.' },
  ];
  const out: Record<string, any> = {};
  for (const w of wanted) {
    let existing = await strapi.documents('api::link.link').findFirst({ filters: { name: w.name } });
    if (!existing) {
      existing = await strapi.documents('api::link.link').create({ data: w });
      strapi.log.info(`Seed: created Saved Link "${w.name}".`);
    }
    out[w.name] = existing;
  }
  return out;
};

/* ---- Component Showcase: one page exercising every generic block -------- */

const ensureShowcasePage = async (strapi: any, savedLinks: Record<string, any>) => {
  const letterDoc = await uploadImageOnce(strapi, 'doc-pastoral-letter.svg', 'Pastoral Letter 2026');
  const guideDoc = await uploadImageOnce(strapi, 'doc-parish-guide.svg', 'Parish Welcome Guide');
  const iconChurch = await uploadImageOnce(strapi, 'icon-church.svg', 'Church icon');
  const iconPeople = await uploadImageOnce(strapi, 'icon-people.svg', 'People icon');
  const iconCalendar = await uploadImageOnce(strapi, 'icon-calendar.svg', 'Calendar icon');
  const parishImg = await uploadImageOnce(strapi, 'article-church-history.svg', 'Parish photo');
  const heroOrdinary = await uploadImageOnce(strapi, 'hero-ordinary-time.svg', 'Ordinary Time banner');
  const heroEaster = await uploadImageOnce(strapi, 'hero-easter.svg', 'Easter banner');
  const ctaPrayer = await uploadImageOnce(strapi, 'cta-prayer.svg', 'Prayer candle background');
  const communityBanner = await uploadImageOnce(strapi, 'banner-community.svg', 'Community banner');
  const albumIds: number[] = [];
  for (let i = 1; i <= 5; i++) {
    const f = await uploadImageOnce(strapi, `album-photo-${i}.svg`, `Session album photo ${i}`);
    albumIds.push(f.id);
  }

  await ensurePage(strapi, 'component-showcase', 'showcase-v11', {
    title: 'Component Showcase',
    slug: 'component-showcase',
    seo: {
      metaTitle: 'Component Showcase — Catholic.sg demo',
      metaDescription:
        'A living demo of every generic Strapi block: accordion, stats, steps, profiles, downloads, tabs, embed, gallery and more.',
      keywords: 'strapi, components, catholic.sg, demo',
    },
    sections: [
      {
        __component: 'blocks.hero',
        slides: [
          {
            image: { desktop: heroOrdinary.id, mobile: heroEaster.id, alt: 'Ordinary Time banner' },
            heading: 'Component Showcase',
            subheading: 'Every dynamic-zone block on one page — composed entirely in the Strapi admin.',
            cta: { label: 'Explore the blocks', url: '#faq', style: 'primary' },
          },
          {
            image: { desktop: heroEaster.id, alt: 'Easter banner' },
            heading: 'Hero Carousel',
            subheading: 'Slide two of the rotating hero banner.',
            cta: { label: 'See the gallery', url: '#gallery', style: 'outline' },
          },
        ],
      },
      {
        __component: 'blocks.alert',
        tone: 'info',
        title: 'This is a demonstration page',
        message: richText([
          'Every section below is one of the generic blocks available in the page builder — composed entirely in the Strapi admin, no code. Marker: showcase-v11.',
        ]),
        link: { label: 'Jump to the RCIA journey', savedLink: savedLinks['RCIA Journey'].id, style: 'plain' },
        design: { spacing: 'compact' },
      },
      {
        __component: 'layout.divider',
        style: 'solid',
        width: 'default',
        icon: iconChurch.id,
      },
      { __component: 'blocks.section-nav', label: 'Jump to:', sortBy: 'pageOrder' },

      {
        __component: 'blocks.accordion',
        items: [
          {
            title: 'How does God reveal Himself?',
            content: richText([
              'God reveals Himself through creation, through Sacred Scripture, and most fully in the person of Jesus Christ.',
            ]),
            openByDefault: true,
          },
          {
            title: 'How do I become a Catholic?',
            content: richText([
              'Adults join the Church through the Rite of Christian Initiation of Adults (RCIA) — a journey of enquiry, formation and the sacraments. See the journey outlined further down this page.',
            ]),
          },
          {
            title: 'Do I have to attend Mass every week?',
            content: richText([
              'Sundays and holy days of obligation are the heartbeat of Catholic life. If you have been away, you are always welcome home.',
            ]),
          },
          {
            title: 'Where can I find Mass times?',
            content: richText([
              'Every parish publishes its Mass schedule — see the Parish Information tabs below, or visit your nearest church.',
            ]),
          },
        ],
        allowMultipleOpen: false,
        design: { title: 'Frequently Asked Questions', navLabel: 'FAQ', anchorId: 'faq', spacing: 'compact' },
      },

      {
        __component: 'blocks.stats',
        stats: [
          { value: '395,000', label: 'Catholics', icon: iconPeople.id },
          { value: '32', label: 'Churches', icon: iconChurch.id },
          { value: '5', label: 'Districts', icon: iconCalendar.id },
          { value: '1821', label: 'First Mission', icon: null },
        ],
        columns: 4,
        design: { title: 'The Archdiocese at a Glance', navLabel: 'At a Glance', anchorId: 'stats', backgroundColor: '#f3ece0', spacing: 'normal', alignment: 'center' },
      },

      {
        __component: 'blocks.steps',
        steps: [
          {
            title: 'Enquiry',
            text: richText([
              'Come as you are. Ask questions, meet the community, and explore the faith with no obligation.',
            ]),
            link: { label: 'Find an RCIA programme', url: '/component-showcase#faq', style: 'plain' },
          },
          {
            title: 'Catechumenate',
            text: richText([
              'A season of formation: walking with sponsors through the Creed, the sacraments and a life of prayer.',
            ]),
          },
          {
            title: 'Baptism at the Easter Vigil',
            text: richText([
              'The sacraments of initiation — Baptism, Confirmation and first Eucharist — celebrated at the Easter Vigil.',
            ]),
          },
          {
            title: 'Mystagogy & Beyond',
            text: richText([
              'Ongoing formation and finding your place of service in the parish community.',
            ]),
          },
        ],
        orientation: 'vertical',
        numbered: true,
        design: { title: 'Becoming Catholic — the Journey', navLabel: 'RCIA Journey', anchorId: 'journey', spacing: 'normal' },
      },

      {
        __component: 'blocks.collection-feed',
        contentType: 'people',
        category: 'Archdiocesan Curia',
        count: 4,
        layout: 'profiles',
        design: { title: 'Our Shepherds', navLabel: 'Our Shepherds', anchorId: 'people', backgroundColor: '#faf7ef', spacing: 'compact' },
      },

      {
        __component: 'blocks.downloads',
        files: [
          {
            title: 'Pastoral Letter 2026',
            file: letterDoc.id,
            description: 'The Archbishop’s pastoral letter for the year of mission.',
          },
          {
            title: 'Parish Welcome Guide',
            file: guideDoc.id,
            description: 'Everything a newcomer needs to know about parish life.',
          },
        ],
        design: { title: 'Resources & Downloads', navLabel: 'Downloads', anchorId: 'downloads', spacing: 'compact' },
      },

      {
        __component: 'blocks.tabs',
        panels: [
          {
            label: 'Mass Times',
            content: richText([
              'Weekday Masses: 6.30am and 6.00pm. Sunday Masses: 8.00am, 10.00am (family Mass), 12.00pm and 5.30pm.',
              'Holy days of obligation follow the Sunday schedule.',
            ]),
          },
          {
            label: 'Office Hours',
            content: richText([
              'The parish office is open Tuesday to Sunday, 9.00am – 6.00pm. Closed on Mondays and public holidays.',
            ]),
          },
          {
            label: 'Getting Here',
            content: richText([
              'Five minutes’ walk from the MRT station; parking is available on Sundays at the adjacent school.',
            ]),
          },
        ],
        design: { title: 'Parish Information', navLabel: 'Parish Info', anchorId: 'parish-info', backgroundColor: '#edf2f8', spacing: 'compact' },
      },

      {
        __component: 'blocks.gallery',
        heading: 'From our recent gatherings',
        images: albumIds,
        columns: 4,
        aspectRatio: 'landscape',
        layout: 'carousel',
        lightbox: true,
        viewAllLink: { label: 'View full album', url: 'https://www.flickr.com/photos/catholicsg/albums/', style: 'outline' },
        design: { title: 'Photo Gallery', navLabel: 'Gallery', anchorId: 'gallery', spacing: 'compact' },
      },

      {
        __component: 'layout.section',
        heading: 'Find the Cathedral',
        columns: 2,
        ratio: '40-60',
        items: [
          {
            kind: 'image',
            image: parishImg.id,
          },
          {
            kind: 'text',
            heading: 'Cathedral of the Good Shepherd',
            text: richText([
              'A 40-60 split Section: image on the left, text on the right. Singapore’s oldest Catholic church and the seat of the Archbishop.',
              '<strong>Address:</strong> A Queen Street, Singapore 188533.',
            ]),
            link: { label: 'Plan your visit', url: '#visit', style: 'primary' },
          },
        ],
        design: { title: 'Visit Us', navLabel: 'Visit Us', anchorId: 'visit', backgroundColor: '#faf7ef', spacing: 'compact' },
      },
      {
        __component: 'blocks.embed',
        heading: 'Location map',
        url: 'https://www.openstreetmap.org/export/embed.html?bbox=103.849%2C1.294%2C103.855%2C1.298&layer=mapnik',
        aspectRatio: '16-9',
        caption: 'Embedded via the Embed (iframe) block — URL only, sandboxed.',
        design: { backgroundColor: '#faf7ef', spacing: 'compact' },
      },

      {
        // The ONLY Section Break on this page — kept because it groups five
        // blocks under one title; every other section is a single block using
        // per-block nav fields (Design Options → title/navLabel).
        __component: 'layout.section-break',
        title: 'Classic Blocks',
        navLabel: 'Classic',
        anchorId: 'classic',
        backgroundColor: '',
      },
      {
        __component: 'blocks.quote',
        text: 'Be shepherds with the smell of the sheep — people who live in the midst of their flock.',
        attribution: 'Pope Francis',
        design: { spacing: 'compact', columnWidth: 'half', border: true },
      },
      {
        __component: 'blocks.rich-text',
        content: richText([
          '<strong>Row packing.</strong> This block and the quote beside it both set Design Options → columnWidth to “half”, so they share one row on desktop and stack on mobile. The quote also demonstrates the “border” option.',
        ]),
        design: { spacing: 'compact', columnWidth: 'half' },
      },
      {
        __component: 'blocks.media-embed',
        heading: 'Media Embed',
        mediaUrl: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
        caption: 'A YouTube player via the Media Embed block.',
        design: { spacing: 'compact' },
      },
      {
        __component: 'blocks.link-list',
        heading: 'Link List',
        groups: [
          {
            title: 'On this page',
            leadText: richText(['<em>Jump straight to the sections of this demo page.</em>']),
            links: [
              { label: 'Frequently Asked Questions', url: '#faq', style: 'plain' },
              { label: 'The RCIA Journey', url: '#journey', style: 'plain' },
            ],
          },
          {
            title: 'External resources',
            links: [
              { label: 'Vatican News', url: 'https://www.vaticannews.va/', style: 'plain' },
              { label: 'Catholic News Singapore', url: 'https://catholicnews.sg/', style: 'plain' },
            ],
          },
        ],
        design: { spacing: 'compact' },
      },
      {
        __component: 'blocks.image-banner',
        image: { desktop: communityBanner.id, alt: 'Community banner' },
        alt: 'Wide community banner',
        url: '#classic',
        design: { spacing: 'compact' },
      },
      {
        __component: 'blocks.image-banner',
        videoUrl: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
        alt: 'Wide video banner (Media Banner with a video URL)',
        design: { spacing: 'compact' },
      },
      {
        __component: 'blocks.cta-band',
        headline: 'The CTA Band — a full-width call to action over a background image.',
        backgroundImage: { desktop: ctaPrayer.id, alt: 'Prayer candle background' },
        buttons: [
          { label: 'Get Involved', url: '/account', style: 'primary' },
          { label: 'Read Articles', url: '/articles', style: 'primary' },
        ],
        // Per-block nav: no Section Break needed — a navLabel alone puts this
        // block in the Section Nav with its own auto-generated anchor.
        design: { navLabel: 'Get Involved' },
      },

      {
        __component: 'blocks.rich-text',
        content: richText([
          '<strong>The colour picker in action.</strong> Every block’s Design Options → Background now uses Strapi’s native colour picker (a hex value), not a fixed dropdown. This block sits on a custom <code>#eaf4ff</code>; text colour is auto-derived from the background for legibility (WCAG luminance), with an optional light/dark override.',
        ]),
        design: { title: 'Design Options & Colour Picker', navLabel: 'Design', anchorId: 'design', backgroundColor: '#eaf4ff', spacing: 'normal', containerWidth: 'default' },
      },
      {
        __component: 'blocks.button-group',
        buttons: [
          { label: 'Primary', url: '#design', style: 'primary' },
          { label: 'Outline', url: '#design', style: 'outline' },
          { label: 'Plain', url: '#design', style: 'plain' },
          // Saved Link demo: no inline URL — label + URL come from the registry.
          { savedLink: savedLinks['Donate (GIFT)'].id, style: 'outline' },
        ],
        design: { backgroundColor: '#f4ecff', alignment: 'center', spacing: 'compact' },
      },
      {
        __component: 'blocks.info-cards',
        heading: 'Same block, a different colour',
        variant: 'icon',
        cards: [
          { title: 'Pick any colour', text: 'The swatch stores a hex — no fixed palette.', icon: iconChurch.id },
          { title: 'Auto contrast', text: 'Readable text is chosen for you.', icon: iconPeople.id },
          { title: 'Per block or section', text: 'Works on Design Options and Section Breaks.', icon: iconCalendar.id },
        ],
        design: { backgroundColor: '#fdf2e9', spacing: 'normal' },
      },

      {
        __component: 'blocks.collection-feed',
        heading: 'Our Shepherds — grid layout',
        contentType: 'people',
        category: 'Archdiocesan Curia',
        count: 4,
        layout: 'grid',
        design: { title: 'Directory (grid layout)', navLabel: 'Directory', anchorId: 'directory', backgroundColor: '#faf7ef', spacing: 'compact' },
      },

      {
        __component: 'blocks.form',
        heading: 'Join our newsletter',
        formType: 'newsletter',
        submitLabel: 'Subscribe',
        successMessage: 'Welcome aboard — you are on the list.',
        design: { title: 'Stay Connected', navLabel: 'Newsletter', anchorId: 'newsletter', containerWidth: 'narrow', spacing: 'compact' },
      },
    ],
  });

  // ---- Chinese (zh) localisation of the showcase --------------------------
  // Same documentId, locale 'zh': media/saved-link relations are reused, all
  // copy is translated. Rebuilt when its own marker (showcase-zh-v2) is absent.
  try {
    await ensureLocale(strapi, 'zh', '中文 (zh)');
    const showcaseDoc = await strapi
      .documents('api::page.page')
      .findFirst({ filters: { slug: 'component-showcase' } });
    if (!showcaseDoc) return;
    const existingZh = await strapi.documents('api::page.page').findFirst({
      locale: 'zh',
      filters: { documentId: showcaseDoc.documentId },
      populate: { sections: { on: { 'blocks.alert': { populate: '*' } } } },
    });
    if (existingZh && JSON.stringify(existingZh.sections ?? []).includes('showcase-zh-v2')) return;

    await strapi.documents('api::page.page').update({
      documentId: showcaseDoc.documentId,
      locale: 'zh',
      data: {
        title: '组件展示',
        slug: 'component-showcase',
        seo: {
          metaTitle: '组件展示 — Catholic.sg 演示',
          metaDescription: '所有通用 Strapi 组件的实时演示：折叠面板、数据统计、步骤、人物、下载、标签页、嵌入、相册等。',
          keywords: 'strapi, 组件, catholic.sg, 演示',
        },
        sections: [
          {
            __component: 'blocks.hero',
            slides: [
              {
                image: { desktop: heroOrdinary.id, mobile: heroEaster.id, alt: '常年期横幅' },
                heading: '组件展示',
                subheading: '页面构建器中的每个动态区块 — 全部在 Strapi 后台组合完成。',
                cta: { label: '浏览组件', url: '#faq', style: 'primary' },
              },
              {
                image: { desktop: heroEaster.id, alt: '复活节横幅' },
                heading: '轮播横幅',
                subheading: '旋转主视觉的第二张幻灯片。',
                cta: { label: '查看相册', url: '#gallery', style: 'outline' },
              },
            ],
          },
          {
            __component: 'blocks.alert',
            tone: 'info',
            title: '这是一个演示页面',
            message: richText([
              '以下每个部分都是页面构建器中的通用区块 — 全部在 Strapi 后台组合，无需编写代码。标记：showcase-zh-v2。',
            ]),
            link: { label: '跳转到慕道之旅', savedLink: savedLinks['RCIA Journey'].id, style: 'plain' },
            design: { spacing: 'compact' },
          },
          { __component: 'layout.divider', style: 'solid', width: 'default', icon: iconChurch.id },
          { __component: 'blocks.section-nav', label: '跳转到：', sortBy: 'pageOrder' },
          {
            __component: 'blocks.accordion',
            items: [
              { title: '天主如何启示自己？', content: richText(['天主藉着创造、圣经，并最圆满地在耶稣基督身上启示自己。']), openByDefault: true },
              { title: '我如何成为天主教徒？', content: richText(['成人通过成人入门圣事（慕道班 RCIA）加入教会 — 一段探询、培育与圣事的旅程。']) },
              { title: '每周都必须参加弥撒吗？', content: richText(['主日和当守的瞻礼是天主教徒生活的核心。如果您已离开一段时间，随时欢迎回家。']) },
              { title: '在哪里查询弥撒时间？', content: richText(['每个堂区都会公布弥撒时间表 — 请参阅下方的堂区资讯，或前往就近的圣堂。']) },
            ],
            allowMultipleOpen: false,
            design: { title: '常见问题', navLabel: '常见问题', anchorId: 'faq', spacing: 'compact' },
          },
          {
            __component: 'blocks.stats',
            stats: [
              { value: '395,000', label: '教友', icon: iconPeople.id },
              { value: '32', label: '圣堂', icon: iconChurch.id },
              { value: '5', label: '牧区', icon: iconCalendar.id },
              { value: '1821', label: '首次传教', icon: null },
            ],
            columns: 4,
            design: { title: '总教区概览', navLabel: '概览', anchorId: 'stats', backgroundColor: '#f3ece0', spacing: 'normal', alignment: 'center' },
          },
          {
            __component: 'blocks.steps',
            steps: [
              { title: '探询', text: richText(['以本来的自己前来。提出问题，认识团体，无须任何承诺地探索信仰。']), link: { label: '寻找慕道班', url: '/component-showcase?lang=zh#faq', style: 'plain' } },
              { title: '慕道期', text: richText(['培育的时期：在代父母陪伴下学习信经、圣事与祈祷生活。']) },
              { title: '复活夜领洗', text: richText(['入门圣事 — 圣洗、坚振与初领圣体 — 在复活夜庆典中举行。']) },
              { title: '释奥期及以后', text: richText(['持续的培育，并在堂区团体中找到您的服务岗位。']) },
            ],
            orientation: 'vertical',
            numbered: true,
            design: { title: '成为天主教徒 — 信仰之旅', navLabel: '慕道之旅', anchorId: 'journey', spacing: 'normal' },
          },
          {
            __component: 'blocks.collection-feed',
            contentType: 'people',
            category: 'Archdiocesan Curia',
            count: 4,
            layout: 'profiles',
            design: { title: '我们的牧者', navLabel: '我们的牧者', anchorId: 'people', backgroundColor: '#faf7ef', spacing: 'compact' },
          },
          {
            __component: 'blocks.downloads',
            files: [
              { title: '2026 年牧函', file: letterDoc.id, description: '总主教为传教年颁布的牧函。' },
              { title: '堂区欢迎手册', file: guideDoc.id, description: '新朋友了解堂区生活所需的一切。' },
            ],
            design: { title: '资源与下载', navLabel: '下载', anchorId: 'downloads', spacing: 'compact' },
          },
          {
            __component: 'blocks.tabs',
            panels: [
              { label: '弥撒时间', content: richText(['平日弥撒：早上 6:30 及傍晚 6:00。主日弥撒：上午 8:00、10:00（家庭弥撒）、中午 12:00 及下午 5:30。', '当守瞻礼按主日时间表举行。']) },
              { label: '办公时间', content: richText(['堂区办公室开放时间：周二至周日上午 9:00 至下午 6:00。周一及公众假期休息。']) },
              { label: '交通指南', content: richText(['距地铁站步行五分钟；主日可使用毗邻学校的停车场。']) },
            ],
            design: { title: '堂区资讯', navLabel: '堂区资讯', anchorId: 'parish-info', backgroundColor: '#edf2f8', spacing: 'compact' },
          },
          {
            __component: 'blocks.gallery',
            heading: '近期聚会掠影',
            images: albumIds,
            columns: 4,
            aspectRatio: 'landscape',
            layout: 'carousel',
            lightbox: true,
            viewAllLink: { label: '查看完整相册', url: 'https://www.flickr.com/photos/catholicsg/albums/', style: 'outline' },
            design: { title: '照片相册', navLabel: '相册', anchorId: 'gallery', spacing: 'compact' },
          },
          {
            __component: 'layout.section',
            heading: '寻找主教座堂',
            columns: 2,
            ratio: '40-60',
            items: [
              { kind: 'image', image: parishImg.id },
              {
                kind: 'text',
                heading: '善牧主教座堂',
                text: richText(['40-60 分栏布局：左侧图片，右侧文字。新加坡最古老的天主教圣堂，也是总主教的座堂。', '<strong>地址：</strong>A Queen Street, Singapore 188533。']),
                link: { label: '计划您的到访', url: '#visit', style: 'primary' },
              },
            ],
            design: { title: '欢迎到访', navLabel: '欢迎到访', anchorId: 'visit', backgroundColor: '#faf7ef', spacing: 'compact' },
          },
          {
            __component: 'blocks.embed',
            heading: '位置地图',
            url: 'https://www.openstreetmap.org/export/embed.html?bbox=103.849%2C1.294%2C103.855%2C1.298&layer=mapnik',
            aspectRatio: '16-9',
            caption: '通过嵌入（iframe）区块加载 — 仅限 URL，沙盒隔离。',
            design: { backgroundColor: '#faf7ef', spacing: 'compact' },
          },
          {
            __component: 'layout.section-break',
            title: '经典区块',
            navLabel: '经典区块',
            anchorId: 'classic',
            backgroundColor: '',
          },
          {
            __component: 'blocks.quote',
            text: '牧人应带着羊群的气息 — 生活在羊群中间。',
            attribution: '教宗方济各',
            design: { spacing: 'compact', columnWidth: 'half', border: true },
          },
          {
            __component: 'blocks.rich-text',
            content: richText(['<strong>行排版演示。</strong>本区块与旁边的引言都将“列宽”设为一半，因此在桌面端共享一行，在移动端上下堆叠。引言还演示了“边框”选项。']),
            design: { spacing: 'compact', columnWidth: 'half' },
          },
          {
            __component: 'blocks.media-embed',
            heading: '媒体嵌入',
            mediaUrl: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
            caption: '通过媒体嵌入区块加载的 YouTube 播放器。',
            design: { spacing: 'compact' },
          },
          {
            __component: 'blocks.link-list',
            heading: '链接列表',
            groups: [
              {
                title: '本页导航',
                leadText: richText(['<em>直接跳转到本演示页面的各个部分。</em>']),
                links: [
                  { label: '常见问题', url: '#faq', style: 'plain' },
                  { label: '慕道之旅', url: '#journey', style: 'plain' },
                ],
              },
              {
                title: '外部资源',
                links: [
                  { label: '梵蒂冈新闻', url: 'https://www.vaticannews.va/zh.html', style: 'plain' },
                  { label: '新加坡天主教新闻', url: 'https://catholicnews.sg/', style: 'plain' },
                ],
              },
            ],
            design: { spacing: 'compact' },
          },
          {
            __component: 'blocks.image-banner',
            image: { desktop: communityBanner.id, alt: '社区横幅' },
            alt: '宽幅社区横幅',
            url: '#classic',
            design: { spacing: 'compact' },
          },
          {
            __component: 'blocks.image-banner',
            videoUrl: 'https://www.youtube.com/watch?v=zyPGTWAM9LU',
            alt: '宽幅视频横幅（使用视频 URL 的媒体横幅）',
            design: { spacing: 'compact' },
          },
          {
            __component: 'blocks.cta-band',
            headline: '行动号召横幅 — 背景图片上的全宽呼吁。',
            backgroundImage: { desktop: ctaPrayer.id, alt: '祈祷烛光背景' },
            buttons: [
              { label: '参与其中', url: '/account', style: 'primary' },
              { label: '阅读文章', url: '/articles', style: 'primary' },
            ],
            design: { navLabel: '参与其中' },
          },
          {
            __component: 'blocks.rich-text',
            content: richText(['<strong>调色板实战。</strong>每个区块的“设计选项 → 背景色”都使用 Strapi 原生调色板（十六进制值），而非固定下拉框。本区块使用自定义 <code>#eaf4ff</code>；文字颜色根据背景自动调整以保证可读性。']),
            design: { title: '设计选项与调色板', navLabel: '设计', anchorId: 'design', backgroundColor: '#eaf4ff', spacing: 'normal', containerWidth: 'default' },
          },
          {
            __component: 'blocks.button-group',
            buttons: [
              { label: '主要按钮', url: '#design', style: 'primary' },
              { label: '描边按钮', url: '#design', style: 'outline' },
              { label: '文字按钮', url: '#design', style: 'plain' },
              { savedLink: savedLinks['Donate (GIFT)'].id, style: 'outline' },
            ],
            design: { backgroundColor: '#f4ecff', alignment: 'center', spacing: 'compact' },
          },
          {
            __component: 'blocks.info-cards',
            heading: '同一区块，不同颜色',
            variant: 'icon',
            cards: [
              { title: '任选颜色', text: '色板存储十六进制值 — 没有固定调色板。', icon: iconChurch.id },
              { title: '自动对比', text: '系统为您选择可读的文字颜色。', icon: iconPeople.id },
              { title: '区块或章节均可', text: '适用于设计选项和章节分隔。', icon: iconCalendar.id },
            ],
            design: { backgroundColor: '#fdf2e9', spacing: 'normal' },
          },
          {
            __component: 'blocks.collection-feed',
            heading: '我们的牧者 — 网格布局',
            contentType: 'people',
            category: 'Archdiocesan Curia',
            count: 4,
            layout: 'grid',
            design: { title: '名录（网格布局）', navLabel: '名录', anchorId: 'directory', backgroundColor: '#faf7ef', spacing: 'compact' },
          },
          {
            __component: 'blocks.form',
            heading: '订阅我们的通讯',
            formType: 'newsletter',
            submitLabel: '订阅',
            successMessage: '欢迎加入 — 您已成功订阅。',
            design: { title: '保持联系', navLabel: '订阅通讯', anchorId: 'newsletter', containerWidth: 'narrow', spacing: 'compact' },
          },
        ],
      },
    });
    // Publish per-locale explicitly: update({status:'published'}) publishes
    // across locales and clobbers the en published row with zh data.
    await strapi.documents('api::page.page').publish({ documentId: showcaseDoc.documentId, locale: 'zh' });
    await strapi.documents('api::page.page').publish({ documentId: showcaseDoc.documentId, locale: 'en' });
    strapi.log.info('Seed: created zh localisation of "component-showcase".');
  } catch (e: any) {
    strapi.log.warn(`Seed: zh localisation skipped: ${e.message}`);
  }
};

/* ---- Global chrome: logo, favicon, SEO defaults, announcement, nested nav */
const ensureGlobalChrome = async (strapi: any) => {
  const g = await strapi.documents('api::global.global').findFirst({ populate: '*' });
  if (!g) return;
  // Idempotent: only populate the new chrome once (guarded on announcement).
  if (g.announcement) return;

  const logo = await uploadImageOnce(strapi, 'site-logo.svg', 'Site logo');
  const favicon = await uploadImageOnce(strapi, 'favicon.svg', 'Site favicon');

  await strapi.documents('api::global.global').update({
    documentId: g.documentId,
    data: {
      logo: logo.id,
      favicon: favicon.id,
      defaultSeo: {
        metaTitle: 'Roman Catholic Archdiocese of Singapore',
        metaDescription:
          'A vibrant, evangelising and missionary Church. Prayers, events, articles and resources from the Archdiocese of Singapore.',
        keywords: 'Catholic, Singapore, Archdiocese, Mass, faith',
      },
      announcement: {
        active: true,
        message: 'Masses resume at all parishes from 1 August 2026.',
        link: { label: 'Read the notice', url: '/component-showcase#faq', style: 'plain' },
        backgroundColor: '#8b1c2c',
        dismissible: true,
      },
      navItems: [
        { label: 'Home', url: '/' },
        {
          label: 'Knowing Our Faith',
          children: [
            { label: 'Frequently Asked Questions', url: '/component-showcase#faq' },
            { label: 'The RCIA Journey', url: '/component-showcase#journey' },
            { label: 'Our Shepherds', url: '/component-showcase#people' },
          ],
        },
        { label: 'Articles', url: '/articles' },
        { label: 'Events', url: '/events' },
        {
          label: 'Get Involved',
          children: [
            { label: 'Work Opportunities', url: '/jobs' },
            { label: 'Submit an Event', url: '/account' },
            { label: 'Component Showcase', url: '/component-showcase' },
          ],
        },
      ],
    },
  });
  strapi.log.info('Seed: set global chrome (logo, favicon, SEO, announcement, nested nav).');
};

// Adds nav links for pages that were seeded after the Global was first created.
const ensureNavLinks = async (strapi: any) => {
  const g = await strapi.documents('api::global.global').findFirst({ populate: '*' });
  if (!g) return;
  const have = (g.navLinks ?? []).map((l: any) => l.url);
  const wanted = [
    { label: 'Heart-to-Heart', url: '/heart-to-heart', style: 'plain' },
    { label: 'Assembly 2025', url: '/assembly2025', style: 'plain' },
    { label: 'Components', url: '/component-showcase', style: 'plain' },
  ].filter((l) => !have.includes(l.url));
  if (wanted.length === 0) return;
  await strapi.documents('api::global.global').update({
    documentId: g.documentId,
    data: {
      navLinks: [
        ...(g.navLinks ?? []).map(({ id, ...rest }: any) => rest),
        ...wanted,
      ],
    },
  });
  strapi.log.info('Seed: added Heart-to-Heart / Assembly 2025 nav links.');
};

/* ---- one-off column migrations for renamed component fields -------------
 * Strapi doesn't run destructive migrations, so the old columns survive a
 * field rename. Copy their values into the new columns once, so existing
 * content keeps its design settings. Safe to re-run (only fills NULLs).
 *   design-options: width  -> column_width, background -> background_color
 *   section-break / announcement: background -> background_color
 */
const migrateRenamedColumns = async (strapi: any) => {
  const knex = strapi.db.connection;
  const copies: Array<[string, string, string]> = [
    ['components_shared_design_options', 'width', 'column_width'],
    ['components_shared_design_options', 'background', 'background_color'],
    ['components_layout_section_breaks', 'background', 'background_color'],
    ['components_shared_announcements', 'background', 'background_color'],
  ];
  for (const [table, from, to] of copies) {
    try {
      const [hasFrom, hasTo] = await Promise.all([
        knex.schema.hasColumn(table, from),
        knex.schema.hasColumn(table, to),
      ]);
      if (!hasFrom || !hasTo) continue;
      const updated = await knex(table)
        .whereNull(to)
        .whereNotNull(from)
        .update({ [to]: knex.ref(from) });
      if (updated > 0) strapi.log.info(`Migration: ${table}.${from} -> ${to} (${updated} rows).`);
    } catch (e: any) {
      strapi.log.warn(`Migration skipped for ${table}.${from}: ${e.message}`);
    }
  }
};

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    // ---- renamed-field data migrations (must run before seeds) ----------
    await migrateRenamedColumns(strapi);

    // ---- EE Review Workflows (approval stages) — guarded/no-op on CE ----
    await setupReviewWorkflow(strapi);
    registerStageSync(strapi);

    // ---- permissions & demo user (idempotent) --------------------------
    // Anyone may submit an enquiry through the public Form block.
    await grantPermissions(strapi, 'public', [...READ_ACTIONS, 'api::enquiry.enquiry.create']);
    const authRole = await grantPermissions(strapi, 'authenticated', [
      ...READ_ACTIONS,
      ...SUBMIT_ACTIONS,
      'api::enquiry.enquiry.create',
      // Submitters may register a new venue while submitting an event.
      'api::venue.venue.create',
    ]);

    const existingUser = await strapi.db
      .query('plugin::users-permissions.user')
      .findOne({ where: { email: 'parishioner@demo.sg' } });
    if (!existingUser && authRole) {
      await strapi.plugin('users-permissions').service('user').add({
        username: 'parishioner',
        email: 'parishioner@demo.sg',
        password: 'Demo1234!',
        confirmed: true,
        blocked: false,
        provider: 'local',
        role: authRole.id,
      });
      strapi.log.info('Seed: created demo public user parishioner@demo.sg / Demo1234!');
    }

    // ---- Home page: created on first run, upgraded in place otherwise ---
    await seedOrUpgradeHome(strapi);
    await ensureVideoDemoArticle(strapi);

    // ---- V2 middle-path content: episodes + composed demo pages ---------
    await ensureEpisodes(strapi);
    await ensureDemoPages(strapi);
    await ensurePeople(strapi);
    const savedLinks = await ensureSavedLinks(strapi);
    await ensureShowcasePage(strapi, savedLinks);
    await ensureNavLinks(strapi);
    await ensureGlobalChrome(strapi);
    await ensureEventTaxonomies(strapi);

    // ---- content (only on first run) -----------------------------------
    const globalExists = await strapi.documents('api::global.global').findFirst();
    if (globalExists) return;

    strapi.log.info('Seed: creating demo content...');

    const spiritImg = await uploadImage(strapi, 'article-holy-spirit.svg', 'Holy Spirit stained glass');
    const historyImg = await uploadImage(strapi, 'article-church-history.svg', 'Historic church');
    const easterImg = await uploadImage(strapi, 'article-easter.svg', 'Easter dawn');
    const leadershipImg = await uploadImage(strapi, 'flyer-leadership.svg', 'Leadership formation flyer');
    const worshipImg = await uploadImage(strapi, 'flyer-worship.svg', 'Evening of worship flyer');

    // Global (header/footer)
    await strapi.documents('api::global.global').create({
      data: {
        siteName: 'Roman Catholic Archdiocese of Singapore',
        navLinks: [
          { label: 'Home', url: '/', style: 'plain' },
          { label: 'Articles', url: '/articles', style: 'plain' },
          { label: 'Events', url: '/events', style: 'plain' },
          { label: 'Work Opportunities', url: '/jobs', style: 'plain' },
          { label: 'Submit an Event', url: '/account', style: 'plain' },
        ],
        footerHeadline: 'VIBRANT, EVANGELISING, & MISSIONARY CHURCH',
        footerAdminLinks: [
          { label: 'Join Us', url: '/jobs', style: 'plain' },
          { label: 'Submit an Event or Job', url: '/account', style: 'plain' },
          { label: 'Terms & Conditions', url: '#', style: 'plain' },
          { label: 'Personal Data Protection Policy', url: '#', style: 'plain' },
        ],
        footerMediaLinks: [
          { label: 'Archdiocese eBulletin', url: '#', style: 'plain' },
          { label: 'Catholic News', url: '#', style: 'plain' },
          { label: 'CatholicSG Radio', url: '#', style: 'plain' },
          { label: 'Social Media', url: '#', style: 'plain' },
        ],
      },
    });

    // Articles (Demo 2: posts)
    const articles = [
      {
        title: 'The Quiet Companion',
        slug: 'the-quiet-companion',
        category: 'Reflection',
        cover: spiritImg.id,
        excerpt:
          'We speak often of the Father and the Son, yet the Holy Spirit can feel like a stranger. This reflection invites us to notice the gentle guide who has been beside us all along.',
        body:
          '<p>Many of us learned our prayers addressed to the Father and the Son, and the <strong>Holy Spirit</strong> remained a mystery in the background. Yet at every turning point of the Christian story, it is the Spirit who moves first.</p>' +
          '<h2>Keeping company, not mastering a technique</h2>' +
          '<p>To pray with the Spirit is not to master a technique but to keep company with a friend. In silence, in scripture, and in the ordinary duties of the day, the quiet companion is already at work.</p>' +
          '<blockquote><p>Come, Holy Spirit, fill the hearts of your faithful.</p></blockquote>' +
          '<p>This week, try beginning each morning with a single line: <em>&ldquo;Come, Holy Spirit.&rdquo;</em> Nothing more. Watch what changes.</p>',
      },
      {
        title: 'A Church Through the Ages',
        slug: 'a-church-through-the-ages',
        category: 'Reflection',
        cover: historyImg.id,
        excerpt:
          'From a handful of fishermen to a communion spanning every continent, the story of the Church is a story of grace outlasting every age.',
        body:
          '<p>Empires rose and fell, languages changed, and still the same words were spoken over bread and wine. The continuity of the Church is not an accident of history; it is a witness.</p>' +
          '<h2>Three things that endured</h2>' +
          '<ul><li>The breaking of bread on the first day of the week.</li><li>The care of the poor, the widow and the stranger.</li><li>The confession that Jesus Christ is Lord.</li></ul>' +
          '<p>Our own archdiocese is a young chapter in that long story, and every parish community adds a page. <strong>What will ours say?</strong></p>',
      },
      {
        title: 'Morning of Hope',
        slug: 'morning-of-hope',
        category: 'Reflection',
        cover: easterImg.id,
        excerpt:
          'The empty tomb does not erase our crosses, but it changes what they mean. A short reflection on carrying hope through ordinary days.',
        body: richText([
          'Hope is not optimism. Optimism looks at the odds; hope looks at a person. The women who walked to the tomb at dawn had no odds in their favour, only love, and love was answered.',
          'Whatever you are carrying this week, carry it in the light of that morning.',
        ]),
      },
      {
        title: 'Chancery Notice 021 - July 2026',
        slug: 'chancery-notice-021-july-2026',
        category: 'Notice',
        cover: null,
        excerpt:
          'Announcement of clergy appointments taking effect from 1 August 2026, issued by the Chancery.',
        body: richText([
          'The Chancery announces the following appointments with effect from 1 August 2026. Parish communities are asked to keep the clergy in their prayers as they take on new assignments.',
          'Details of individual appointments are available from the respective parish offices.',
        ]),
      },
      {
        title: 'Parish Office Hours - National Day Weekend',
        slug: 'parish-office-hours-national-day',
        category: 'Notice',
        cover: null,
        excerpt:
          'Most parish offices will be closed over the National Day long weekend. Mass timings remain unchanged.',
        body: richText([
          'Parish offices across the archdiocese will observe reduced hours over the National Day long weekend. Weekend Mass timings remain unchanged.',
          'For urgent pastoral matters, please contact your parish duty line.',
        ]),
      },
    ];

    for (const a of articles) {
      await strapi.documents('api::article.article').create({
        data: a,
        status: 'published',
      });
    }

    // --- Events & Jobs: a spread across all 8 submission statuses -------
    // Items whose status is live (published/edit_requested/archive_requested)
    // are Strapi-published so they appear on the public site; the rest are
    // drafts. Most parishioner-owned items surface in the portal's
    // "My Submissions" (owner parishioner@demo.sg).
    const PARISH = 'parishioner@demo.sg';
    const LIVE = new Set(['published', 'edit_requested', 'archive_requested']);
    const seedEvent = async (data: any, status: string) => {
      const e = await strapi.documents('api::event.event').create({
        data: { ...data, submissionStatus: status },
        status: LIVE.has(status) ? 'published' : 'draft',
      });
      await applyStageForStatus(strapi, 'api::event.event', e.id, status);
      return e;
    };
    const seedJob = async (data: any, status: string) => {
      const e = await strapi.documents('api::job.job').create({
        data: { ...data, submissionStatus: status },
        status: LIVE.has(status) ? 'published' : 'draft',
      });
      await applyStageForStatus(strapi, 'api::job.job', e.id, status);
      return e;
    };

    // Events
    await seedEvent(
      {
        title: 'Catholic Leadership Formation Journey',
        slug: 'catholic-leadership-formation-journey',
        description: richText([
          'A six-month formation journey for new and emerging Catholic leaders, focusing on self, relational and organisational leadership.',
          'Includes retreats, mentoring circles and heart-to-heart conversations.',
        ]),
        startDate: daysFromNow(5),
        endDate: daysFromNow(5, 21),
        venue: 'Agape Village',
        address: '7A Lorong 8 Toa Payoh',
        organizerName: 'Catholic Leadership Centre',
        flyer: leadershipImg.id,
        submitterEmail: 'events@catholic.sg',
      },
      'published'
    );
    await seedEvent(
      {
        title: 'Evening of Worship & Adoration',
        slug: 'evening-of-worship-adoration',
        description: richText([
          'An evening of praise, adoration and community for young adults and families. Come as you are — all are welcome.',
        ]),
        startDate: daysFromNow(12),
        endDate: daysFromNow(12, 21),
        venue: 'Church of the Holy Cross',
        address: '450 Clementi Ave 1',
        organizerName: 'Office for the New Evangelisation',
        flyer: worshipImg.id,
        submitterEmail: 'events@catholic.sg',
      },
      'published'
    );
    await seedEvent(
      {
        title: 'Parish Charity Bazaar 2026',
        slug: 'parish-charity-bazaar-2026',
        description: richText([
          'Annual charity bazaar with food stalls, games and a silent auction in aid of the St Vincent de Paul Society.',
        ]),
        startDate: daysFromNow(60, 10),
        endDate: daysFromNow(60, 17),
        venue: 'Church of St Teresa',
        address: '510 Kampong Bahru Rd',
        organizerName: 'Parish Events Committee',
        submitterEmail: PARISH,
      },
      'published'
    );
    await seedEvent(
      {
        title: 'Christmas Carols Night',
        slug: 'christmas-carols-night',
        description: richText([
          'An evening of carols by the parish choir followed by fellowship and refreshments.',
        ]),
        startDate: daysFromNow(150, 19),
        endDate: daysFromNow(150, 21),
        venue: 'Church of St Teresa',
        address: '510 Kampong Bahru Rd',
        organizerName: 'Parish Choir',
        submitterEmail: PARISH,
      },
      'edit_requested'
    );
    await seedEvent(
      {
        title: 'Youth Alpha Retreat',
        slug: 'youth-alpha-retreat',
        description: richText([
          'Weekend retreat for youths aged 16–25 exploring questions of faith.',
        ]),
        startDate: daysFromNow(80, 9),
        endDate: daysFromNow(82, 18),
        venue: 'Choice Retreat House',
        address: '47 Jurong West St 42',
        organizerName: 'Parish Youth Ministry',
        submitterEmail: PARISH,
        adminFeedback:
          'This duplicates an existing archdiocesan youth retreat already listed for the same weekend. Please coordinate with the Office for Young People before resubmitting.',
      },
      'rejected'
    );
    await seedEvent(
      {
        title: 'Lenten Recollection 2025',
        slug: 'lenten-recollection-2025',
        description: richText([
          'A morning of reflection and reconciliation to prepare for Easter.',
        ]),
        startDate: daysFromNow(-120, 9),
        endDate: daysFromNow(-120, 13),
        venue: 'Church of St Teresa',
        address: '510 Kampong Bahru Rd',
        organizerName: 'Parish Pastoral Team',
        submitterEmail: PARISH,
      },
      'archived'
    );
    await seedEvent(
      {
        title: 'Parish Feast Day Mass',
        slug: 'parish-feast-day-mass',
        description: '',
        venue: 'Church of St Teresa',
        organizerName: '',
        submitterEmail: PARISH,
      },
      'draft'
    );

    // Jobs
    await seedJob(
      {
        title: 'Communications Executive',
        slug: 'communications-executive',
        department: 'Archdiocesan Communications Office',
        description: richText([
          'Craft stories, manage social channels and support campaigns that share the mission of the Church in Singapore. 3+ years of communications experience preferred.',
        ]),
        location: 'Catholic Centre, Waterloo Street',
        employmentType: 'Full-time',
        applyEmail: 'careers@catholic.sg',
        closingDate: daysFromNow(30).slice(0, 10),
        submitterEmail: 'hr@catholic.sg',
      },
      'published'
    );
    await seedJob(
      {
        title: 'Youth Ministry Coordinator',
        slug: 'youth-ministry-coordinator',
        department: 'Office for Young People',
        description: richText([
          'Accompany young people in their faith journey through retreats, formation programmes and school outreach. A heart for youth work is essential.',
        ]),
        location: '2 Lorong Low Koon',
        employmentType: 'Full-time',
        applyEmail: 'careers@catholic.sg',
        closingDate: daysFromNow(45).slice(0, 10),
        submitterEmail: 'hr@catholic.sg',
      },
      'published'
    );
    await seedJob(
      {
        title: 'Parish Secretary (Part-time)',
        slug: 'parish-secretary-part-time',
        department: 'Parish Office',
        description: richText([
          'Provide administrative support to the parish office, manage bookings and correspondence.',
        ]),
        location: 'Singapore',
        employmentType: 'Part-time',
        applyEmail: 'hr@stteresa.sg',
        closingDate: daysFromNow(21).slice(0, 10),
        submitterEmail: PARISH,
        adminFeedback:
          'Please add the expected working hours and a contact number. Also confirm whether the role is open to non-parishioners before we can publish.',
      },
      'changes'
    );
    await seedJob(
      {
        title: 'Volunteer Catechist',
        slug: 'volunteer-catechist',
        department: 'Catechetical Ministry',
        description: richText([
          'Assist in teaching catechism to primary-level children on Sunday mornings.',
        ]),
        location: 'Church of St Teresa',
        employmentType: 'Volunteer',
        applyEmail: 'catechism@stteresa.sg',
        closingDate: daysFromNow(35).slice(0, 10),
        submitterEmail: PARISH,
      },
      'pending'
    );
    await seedJob(
      {
        title: 'Migrant Ministry Coordinator',
        slug: 'migrant-ministry-coordinator',
        department: 'Social Mission',
        description: richText([
          'Coordinate outreach and pastoral care programmes for migrant workers.',
        ]),
        location: 'Singapore',
        employmentType: 'Full-time',
        applyEmail: 'socialmission@stteresa.sg',
        closingDate: daysFromNow(10).slice(0, 10),
        submitterEmail: PARISH,
        archiveReason: 'Position has been filled.',
      },
      'archive_requested'
    );

    strapi.log.info('Seed: demo content created.');
  },
};
