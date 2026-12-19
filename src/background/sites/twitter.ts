//---------------------------------------------------------------------------------------------------------------------
// twitter
//---------------------------------------------------------------------------------------------------------------------

const twitter_info: SiteInfo = {
    site: 'twitter',
    label: 'X (Twitter)',
    links: {
        main: 'https://x.com',
        user: (u) => `https://x.com/${u}`,
        gallery: (u) => `https://x.com/${u}/media?filter=photo`,
        favorites: (u) => `https://x.com/${u}/likes`,
        submission: (s) => `https://x.com/i/web/status/${s}`,
    },
    id_type: 'string',
};

const twitter_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type TwitterUserFolder = typeof twitter_metas_user_folder;

const twitter_metas_file = {
    ...twitter_metas_user_folder,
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
type TwitterFile = typeof twitter_metas_file;

const twitter_metas_multiple = {
    ...twitter_metas_file,
    page: '',
} satisfies PartialMetas;
type TwitterMultiple = typeof twitter_metas_multiple;

const twitter_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: twitter_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userId}/{submissionId}_by_{userId}.{ext}',
        metas: twitter_metas_file,
    },
    multiple: {
        type: 'textarea',
        label: 'Save multiple files as',
        default: 'Saved/{site}/{userId}/{submissionId}/{submissionId}_{page}_by_{userId}.{ext}',
        metas: twitter_metas_multiple,
    },
} satisfies SiteForm;
type TwitterOptionsValues = SiteOptions<typeof twitter_form>;

type TwitterFileMeta = Pick<TwitterFile, 'fileName' | 'ext'>;
type TwitterFileData = FileData<TwitterFileMeta>;
type TwitterSubmissionMeta = Omit<TwitterFile, keyof TwitterFileMeta>;
type TwitterSubmissionData = SubmissionData<TwitterSubmissionMeta>;
