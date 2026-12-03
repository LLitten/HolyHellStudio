// Site-wide settings that change now and then.
export const site = {
  // Keeps search engines out while the site is unfinished. Set to false at launch.
  noindex: true,

  email: 'holyhellstudio.games@gmail.com',
  social: [
    { label: 'X', url: 'https://x.com/HolyHellStudio' },
    { label: 'Threads', url: 'https://www.threads.com/@holyhellstudio' },
  ],

  // When the Steam page is live, put its URL here and the wishlist button appears on the home page.
  steamUrl: null as string | null,

  // The demo build on the Play page: the most recent upload in Lost Faith > Build on Drive (go by upload date,
  // not the file name). It must be shared as "Anyone with the link"; the id is in its share link
  // (drive.google.com/file/d/<id>/view).
  // Set to null to hide the Download page's button and the home page link.
  // .github/workflows/update-build.yml keeps this up to date every hour.
  build: {
    version: '0.3.2',
    date: '2026-11-23',
    size: '197 MB',
    driveId: '1nPqWwUnCxr_Vl0J12nwapy-qvyGjfUzb',
  } as { version: string; date: string; size: string; driveId: string } | null,

  // Demo feedback form (the "send" link from Google Forms), used on every language's Play page.
  feedback: 'https://forms.gle/qSsJtYWaE4ZTyKft9',
  // Hidden for now. Set to true to show the feedback section again.
  showFeedback: false,

  // Paste the analytics snippet's script URL and site id here when there is one (GoatCounter, Plausible, etc.).
  analytics: null as { src: string; attrs?: Record<string, string> } | null,
};
