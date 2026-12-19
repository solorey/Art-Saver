//---------------------------------------------------------------------------------------------------------------------
// instagram
//---------------------------------------------------------------------------------------------------------------------

const instagram_info: SiteInfo = {
    site: 'instagram',
    label: 'Instagram',
    links: {
        main: 'https://www.instagram.com/',
        user: (u) => `https://www.instagram.com/${u}`,
        gallery: (u) => `https://www.instagram.com/${u}`,
        favorites: (u) => `https://www.instagram.com/${u}/tagged/`,
        submission: (s) => `https://www.instagram.com/p/${s}/`,
    },
    id_type: 'string',
};

const instagram_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type InstagramUserFolder = typeof instagram_metas_user_folder;

const instagram_metas_file = {
    ...instagram_metas_user_folder,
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
type InstagramFile = typeof instagram_metas_file;

const instagram_metas_multiple = {
    ...instagram_metas_file,
    page: '',
} satisfies PartialMetas;
type InstagramMultiple = typeof instagram_metas_multiple;

const instagram_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: instagram_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userId}/{submissionId}_by_{userName}.{ext}',
        metas: instagram_metas_file,
    },
    multiple: {
        type: 'textarea',
        label: 'Save multiple files as',
        default: 'Saved/{site}/{userId}/{submissionId}/{submissionId}_{page}_by_{userName}.{ext}',
        metas: instagram_metas_multiple,
    },
} satisfies SiteForm;
type InstagramOptionsValues = SiteOptions<typeof instagram_form>;

type InstagramFileMeta = Pick<InstagramFile, 'fileName' | 'ext'>;
type InstagramFileData = FileData<InstagramFileMeta>;
type InstagramSubmissionMeta = Omit<InstagramFile, keyof InstagramFileMeta>;
type InstagramSubmissionData = SubmissionData<InstagramSubmissionMeta>;
