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
  'api::article.article.find',
  'api::article.article.findOne',
  'api::event.event.find',
  'api::event.event.findOne',
  'api::job.job.find',
  'api::job.job.findOne',
  'api::global.global.find',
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
    backgroundImage: imgs.cta.id,
    buttons: [
      { label: 'Scripture Reflection', url: '/articles', style: 'primary' },
      { label: 'Upcoming Events', url: '/events', style: 'primary' },
    ],
  },
  { __component: 'blocks.latest-articles', heading: 'Latest Notices & Messages', count: 3, category: 'Notice' },
  { __component: 'blocks.latest-articles', heading: 'Latest Articles', count: 3, category: 'Reflection' },
  { __component: 'blocks.latest-events', heading: 'Upcoming Events', count: 3 },
  {
    __component: 'blocks.image-banner',
    image: imgs.community.id,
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
    heroSlides = realFiles.map((f: any) => ({ image: f.id }));
  } else {
    heroTag = 'svg-fallback';
    const heroOrdinary = await uploadImageOnce(strapi, 'hero-ordinary-time.svg', 'Ordinary Time banner');
    const heroAdvent = await uploadImageOnce(strapi, 'hero-advent.svg', 'Advent banner');
    const heroEaster = await uploadImageOnce(strapi, 'hero-easter.svg', 'Easter banner');
    heroSlides = [
      { image: heroOrdinary.id, heading: 'Ordinary Time', subheading: 'How great is your name, O Lord our God, through all the earth!', cta: { label: 'Upcoming Events', url: '/events', style: 'primary' } },
      { image: heroAdvent.id, heading: 'Come, Lord Jesus', subheading: 'Prepare the way of the Lord in your heart this season of grace.', cta: { label: 'Scripture Reflection', url: '/articles', style: 'primary' } },
      { image: heroEaster.id, heading: 'He is Risen', subheading: 'Rejoice, for Christ has conquered death. Alleluia!', cta: { label: 'Read Reflections', url: '/articles', style: 'primary' } },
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
    populate: { sections: { on: { 'blocks.hero': { populate: { slides: { populate: '*' } } } } } },
  });
  const hero = home?.sections?.find((s: any) => s.__component === 'blocks.hero');
  const firstImg = hero?.slides?.[0]?.image?.name;
  // Up to date when the hero already uses the intended image set.
  const upToDate =
    !!home &&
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

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    // ---- EE Review Workflows (approval stages) — guarded/no-op on CE ----
    await setupReviewWorkflow(strapi);
    registerStageSync(strapi);

    // ---- permissions & demo user (idempotent) --------------------------
    await grantPermissions(strapi, 'public', READ_ACTIONS);
    const authRole = await grantPermissions(strapi, 'authenticated', [
      ...READ_ACTIONS,
      ...SUBMIT_ACTIONS,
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
