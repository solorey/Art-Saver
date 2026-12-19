//---------------------------------------------------------------------------------------------------------------------
// deviantart
//---------------------------------------------------------------------------------------------------------------------

const deviantart_info = {
    site: 'deviantart',
    label: 'DeviantArt',
    links: {
        main: 'https://www.deviantart.com',
        user: (u) => `https://www.deviantart.com/${u}`,
        gallery: (u) => `https://www.deviantart.com/${u}/gallery/all?order=newest`,
        favorites: (u) => `https://www.deviantart.com/${u}/favourites/all`,
        submission: (s) => `https://www.deviantart.com/view/${s}`,
    },
    id_type: 'number',
} satisfies SiteInfo;

const deviantart_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type DeviantartUserFolder = typeof deviantart_metas_user_folder;

const deviantart_metas_file = {
    ...deviantart_metas_user_folder,
    title: '',
    description: '',
    submissionId: '',
    fileName: '',
    ext: '',
    published: new Date(),
    YYYY: '',
    MM: '',
    DD: '',
    hh: '',
    mm: '',
    ss: '',
    tags: [''],
} satisfies PartialMetas;
type DeviantartFile = typeof deviantart_metas_file;

const deviantart_metas_multiple = {
    ...deviantart_metas_file,
    page: '',
} satisfies PartialMetas;
type DeviantartMultiple = typeof deviantart_metas_multiple;

const deviantart_metas_literature = {
    ...deviantart_metas_file,
    url: '',
    wordCount: '',
    story: '',
    description: '',
} satisfies PartialMetas;
type DeviantartLiterature = typeof deviantart_metas_literature;

const stash_metas_file = {
    ...deviantart_metas_file,
    urlId: '',
} satisfies PartialMetas;
type StashFile = typeof stash_metas_file;

const stash_metas_multiple = {
    ...stash_metas_file,
    page: '',
} satisfies PartialMetas;
type StashMultiple = typeof stash_metas_multiple;

const stash_metas_literature = {
    ...deviantart_metas_literature,
    urlId: '',
} satisfies PartialMetas;
type StashLiterature = typeof stash_metas_literature;

const deviantart_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userName}/',
        metas: deviantart_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userName}/{submissionId}_{title}_by_{userName}.{ext}',
        metas: deviantart_metas_file,
    },
    multiple: {
        type: 'textarea',
        label: 'Save multiple files as',
        default: 'Saved/{site}/{userName}/{submissionId}/{submissionId}_{title}_{page}_by_{userName}.{ext}',
        metas: deviantart_metas_multiple,
    },
    freeDownload: {
        type: 'checkbox',
        label: 'Use free downloads',
        default: false,
    },
    larger: {
        type: 'checkbox',
        label: 'Try to download larger images',
        default: false,
    },
    literature: {
        type: 'select',
        label: 'Save literature as',
        options: [
            { value: 'html', label: 'HTML' },
            { value: 'txt', label: 'Text' },
        ],
        default: 'html',
    },
    includeImage: {
        type: 'checkbox',
        label: 'Include the main story image',
        default: true,
        related: [{ option: 'literature', value: 'html' }],
    },
    embedImages: {
        type: 'checkbox',
        label: 'Embed images in the HTML file',
        default: false,
        related: [{ option: 'literature', value: 'html' }],
    },
    literatureHTML: {
        type: 'textarea',
        label: 'Literature HTML template',
        default:
            '<!doctype html>\n<html>\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <style type="text/css">\n      :root {\n        font-family: Verdana, Geneva, Tahoma, sans-serif;\n      }\n      * {\n        margin: 0;\n        padding: 0;\n      }\n      body {\n        background-color: rgb(210, 222, 204);\n        color: rgb(49, 69, 55);\n      }\n      .stat,\n      .stats {\n        display: flex;\n      }\n      .source,\n      .stat {\n        text-overflow: ellipsis;\n        overflow: hidden;\n      }\n      .author-link,\n      .source-link {\n        font-weight: bold;\n      }\n      img,\n      picture,\n      svg,\n      video {\n        max-width: 100%;\n        display: block;\n      }\n      .main {\n        max-width: 48rem;\n        margin-inline: auto;\n        padding-inline: 1rem;\n      }\n      .header {\n        margin-block: 0.75rem;\n      }\n      .title {\n        font-size: 2.5rem;\n        margin-block-end: 0.5rem;\n        color: rgb(22, 26, 31);\n      }\n      .author {\n        color: #314537;\n      }\n      a {\n        text-decoration: none;\n        color: #0c0c0c;\n      }\n      a:hover {\n        color: #2c87a5;\n      }\n      .stats {\n        color: #314537;\n        font-size: 0.9rem;\n        flex-wrap: wrap;\n        column-gap: 0.75rem;\n        margin-block-end: 1rem;\n      }\n      .stat {\n        gap: 0.25rem;\n        white-space: nowrap;\n      }\n      #image {\n        margin-inline: auto;\n        margin-block: 1rem;\n      }\n      li {\n        list-style: square;\n      }\n      .content {\n        word-wrap: break-word;\n      }\n      .content p {\n        margin-block: 1rem;\n      }\n      hr {\n        margin-block: 1.5rem;\n      }\n    </style>\n  </head>\n  <body>\n    <main class="main">\n      <header class="header">\n        <h1 class="title">{title}</h1>\n        <p class="author">\n          by\n          <a class="author-link" href="https://www.deviantart.com/{userName}">\n            {userName}\n          </a>\n        </p>\n      </header>\n      <dl class="stats">\n        <div class="stat">\n          <dt>Words:</dt>\n          <dd>{wordCount}</dd>\n        </div>\n        <div class="stat">\n          <dt>Published:</dt>\n          <dd>\n            <time datetime="{YYYY}-{MM}-{DD} {hh}:{mm}:{ss}">\n              {YYYY}-{MM}-{DD}\n            </time>\n          </dd>\n        </div>\n        <div class="stat">\n          <dt>Source:</dt>\n          <dd class="source">\n            <a class="source-link" href="{url}">{url}</a>\n          </dd>\n        </div>\n      </dl>\n      <div class="content">\n        {story}\n        <hr />\n        {description}\n      </div>\n    </main>\n  </body>\n</html>\n',
        metas: deviantart_metas_literature,
        related: [{ option: 'literature', value: 'html' }],
    },
    literatureText: {
        type: 'textarea',
        label: 'Literature text template',
        default:
            '{title}\nby {userName}\n\nWords:     {wordCount}\nPublished: {YYYY}-{MM}-{DD} {hh}:{mm}:{ss}\nSource:    {url}\n\n--------------------------------------------------------------------------------\n\n{story}\n\n--------------------------------------------------------------------------------\n\n{description}',
        metas: deviantart_metas_literature,
        related: [{ option: 'literature', value: 'txt' }],
    },
    stash: {
        type: 'checkbox',
        label: 'Download stash links in description',
        default: false,
    },
    stashFile: {
        type: 'textarea',
        label: 'Save stash file as',
        default: 'Saved/{site}/{userName}/{submissionId^}_{title^}/{title}_by_{userName}_{urlId}.{ext}',
        metas: stash_metas_file,
        related: [{ option: 'stash', value: true }],
    },
    stashMultiple: {
        type: 'textarea',
        label: 'Save multiple stash files as',
        default: 'Saved/{site}/{userName}/{submissionId^}_{title^}/{title}_{page}_by_{userName}_{urlId}.{ext}',
        metas: stash_metas_multiple,
        related: [{ option: 'stash', value: true }],
    },
    stashLiteratureHTML: {
        type: 'textarea',
        label: 'Stash literature HTML template',
        default:
            '<!doctype html>\n<html>\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <style type="text/css">\n      :root {\n        font-family: Verdana, Geneva, Tahoma, sans-serif;\n      }\n      * {\n        margin: 0;\n        padding: 0;\n      }\n      body {\n        background-color: rgb(210, 222, 204);\n        color: rgb(49, 69, 55);\n      }\n      .stat,\n      .stats {\n        display: flex;\n      }\n      .source,\n      .stat {\n        text-overflow: ellipsis;\n        overflow: hidden;\n      }\n      .author-link,\n      .source-link {\n        font-weight: bold;\n      }\n      img,\n      picture,\n      svg,\n      video {\n        max-width: 100%;\n        display: block;\n      }\n      .main {\n        max-width: 48rem;\n        margin-inline: auto;\n        padding-inline: 1rem;\n      }\n      .header {\n        margin-block: 0.75rem;\n      }\n      .title {\n        font-size: 2.5rem;\n        margin-block-end: 0.5rem;\n        color: rgb(22, 26, 31);\n      }\n      .author {\n        color: #314537;\n      }\n      a {\n        text-decoration: none;\n        color: #0c0c0c;\n      }\n      a:hover {\n        color: #2c87a5;\n      }\n      .stats {\n        color: #314537;\n        font-size: 0.9rem;\n        flex-wrap: wrap;\n        column-gap: 0.75rem;\n        margin-block-end: 1rem;\n      }\n      .stat {\n        gap: 0.25rem;\n        white-space: nowrap;\n      }\n      #image {\n        margin-inline: auto;\n        margin-block: 1rem;\n      }\n      li {\n        list-style: square;\n      }\n      .content {\n        word-wrap: break-word;\n      }\n      .content p {\n        margin-block: 1rem;\n      }\n      hr {\n        margin-block: 1.5rem;\n      }\n    </style>\n  </head>\n  <body>\n    <main class="main">\n      <header class="header">\n        <h1 class="title">{title}</h1>\n        <p class="author">\n          by\n          <a class="author-link" href="https://www.deviantart.com/{userName}">\n            {userName}\n          </a>\n        </p>\n      </header>\n      <dl class="stats">\n        <div class="stat">\n          <dt>Words:</dt>\n          <dd>{wordCount}</dd>\n        </div>\n        <div class="stat">\n          <dt>Published:</dt>\n          <dd>\n            <time datetime="{YYYY}-{MM}-{DD} {hh}:{mm}:{ss}">\n              {YYYY}-{MM}-{DD}\n            </time>\n          </dd>\n        </div>\n        <div class="stat">\n          <dt>Source:</dt>\n          <dd class="source">\n            <a class="source-link" href="{url}">{url}</a>\n          </dd>\n        </div>\n      </dl>\n      <div class="content">\n        {story}\n        <hr />\n        {description}\n      </div>\n    </main>\n  </body>\n</html>\n',
        metas: stash_metas_literature,
        related: [
            { option: 'stash', value: true },
            { option: 'literature', value: 'html' },
        ],
    },
    stashLiteratureText: {
        type: 'textarea',
        label: 'Stash literature text template',
        default:
            '{title}\nby {userName}\n\nWords:     {wordCount}\nPublished: {YYYY}-{MM}-{DD} {hh}:{mm}:{ss}\nSource:    {url}\n\n--------------------------------------------------------------------------------\n\n{story}\n\n--------------------------------------------------------------------------------\n\n{description}',
        metas: stash_metas_literature,
        related: [
            { option: 'stash', value: true },
            { option: 'literature', value: 'txt' },
        ],
    },
} satisfies SiteForm;
type DeviantartOptionsValues = SiteOptions<typeof deviantart_form>;

type DeviantartFileMeta = Pick<DeviantartFile, 'fileName' | 'ext'>;
type DeviantartFileData = FileData<DeviantartFileMeta>;
type DeviantartSubmissionMeta = Omit<DeviantartFile, keyof DeviantartFileMeta>;
type DeviantartSubmissionData = SubmissionData<DeviantartSubmissionMeta>;

type StashFileMeta = Pick<StashFile, 'fileName' | 'ext'>;
type StashFileData = FileData<StashFileMeta>;
type StashSubmissionMeta = Omit<StashFile, keyof StashFileMeta>;
type StashSubmissionData = { meta: StashSubmissionMeta };
