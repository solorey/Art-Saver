//---------------------------------------------------------------------------------------------------------------------
// pixiv
//---------------------------------------------------------------------------------------------------------------------

const pixiv_info: SiteInfo = {
    site: 'pixiv',
    label: 'Pixiv',
    links: {
        main: 'https://www.pixiv.net',
        user: (u) => `https://www.pixiv.net/users/${u}`,
        gallery: (u) => `https://www.pixiv.net/users/${u}/artworks`,
        favorites: (u) => `https://www.pixiv.net/users/${u}/bookmarks/artworks`,
        submission: (s) => `https://www.pixiv.net/artworks/${s}`,
    },
    id_type: 'number',
};

const pixiv_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type PixivUserFolder = typeof pixiv_metas_user_folder;

const pixiv_metas_file = {
    ...pixiv_metas_user_folder,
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
type PixivFile = typeof pixiv_metas_file;

const pixiv_metas_multiple = {
    ...pixiv_metas_file,
    page: '',
} satisfies PartialMetas;
type PixivMultiple = typeof pixiv_metas_multiple;

const pixiv_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userName}_{userId}/',
        metas: pixiv_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userName}_{userId}/{submissionId}_{title}_by_{userName}.{ext}',
        metas: pixiv_metas_file,
    },
    multiple: {
        type: 'textarea',
        label: 'Save multiple files as',
        default:
            'Saved/{site}/{userName}_{userId}/{submissionId}_{title}/{submissionId}_{title}_{page}_by_{userName}.{ext}',
        metas: pixiv_metas_multiple,
    },
    ugoira: {
        type: 'select',
        label: 'Save uqoira as',
        options: [
            { value: 'multiple', label: 'Multiple files' },
            { value: 'zip', label: 'ZIP' },
            { value: 'apng', label: 'APNG' },
            { value: 'gif', label: 'GIF' },
            { value: 'webm', label: 'WEBM' },
        ],
        default: 'multiple',
    },
} satisfies SiteForm;
type PixivOptionsValues = SiteOptions<typeof pixiv_form>;

type PixivFileMeta = Pick<PixivFile, 'fileName' | 'ext'>;
type PixivFileData = FileData<PixivFileMeta>;
type PixivSubmissionMeta = Omit<PixivFile, keyof PixivFileMeta>;
type PixivSubmissionData = SubmissionData<PixivSubmissionMeta>;
