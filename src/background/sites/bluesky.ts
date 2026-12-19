//---------------------------------------------------------------------------------------------------------------------
// bluesky
//---------------------------------------------------------------------------------------------------------------------

const bluesky_info: SiteInfo = {
    site: 'bluesky',
    label: 'Bluesky',
    links: {
        main: 'https://bsky.app',
        user: (u) => `https://bsky.app/profile/${u}`,
        gallery: (u) => `https://bsky.app/profile/${u}`,
        favorites: (u) => `https://bsky.app/profile/${u}`,
        // s = '<submissionId>;<userDid>'
        submission: (s) => {
            const split = `${s}`.split(';');
            return `https://bsky.app/profile/${split[1]}/post/${split[0]}`;
        },
    },
    id_type: 'string',
};

const bluesky_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
    // https://atproto.com/specs/did
    userDid: '',
} satisfies PartialMetas;
type BlueskyUserFolder = typeof bluesky_metas_user_folder;

const bluesky_metas_file = {
    ...bluesky_metas_user_folder,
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
type BlueskyFile = typeof bluesky_metas_file;

const bluesky_metas_multiple = {
    ...bluesky_metas_file,
    page: '',
} satisfies PartialMetas;
type BlueskyMultiple = typeof bluesky_metas_multiple;

const bluesky_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: bluesky_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userId}/{submissionId}+{userDid}_by_{userId}.{ext}',
        metas: bluesky_metas_file,
    },
    multiple: {
        type: 'textarea',
        label: 'Save multiple files as',
        default: 'Saved/{site}/{userId}/{submissionId}+{userDid}/{submissionId}+{userDid}_{page}_by_{userId}.{ext}',
        metas: bluesky_metas_multiple,
    },
} satisfies SiteForm;
type BlueskyOptionsValues = SiteOptions<typeof bluesky_form>;

type BlueskyFileMeta = Pick<BlueskyFile, 'fileName' | 'ext'>;
type BlueskyFileData = FileData<BlueskyFileMeta>;
type BlueskySubmissionMeta = Omit<BlueskyFile, keyof BlueskyFileMeta>;
type BlueskySubmissionData = SubmissionData<BlueskySubmissionMeta>;
