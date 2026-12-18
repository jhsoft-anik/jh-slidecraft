export const APP = {
  name: 'JH SlideCraft',
  company: 'JH Soft Corporation',
  version: '1.5.0',
  buildChannel: __BUILD_CHANNEL__,
  tagline: 'Editable decks, quietly made.',
  repoUrl: 'https://github.com/jhsoft-anik/jh-slidecraft',
  releasesUrl: 'https://github.com/jhsoft-anik/jh-slidecraft/releases',
  issuesUrl: 'https://github.com/jhsoft-anik/jh-slidecraft/issues',
  year: new Date().getFullYear(),
} as const;

export const APP_VERSION = APP.version;
