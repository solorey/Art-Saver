//---------------------------------------------------------------------------------------------------------------------
// furaffinity
//---------------------------------------------------------------------------------------------------------------------

const furaffinity_info: SiteInfo = {
    site: 'furaffinity',
    label: 'Fur Affinity',
    links: {
        main: 'https://www.furaffinity.net',
        user: (u) => `https://www.furaffinity.net/user/${u}`,
        gallery: (u) => `https://www.furaffinity.net/gallery/${u}`,
        favorites: (u) => `https://www.furaffinity.net/favorites/${u}`,
        submission: (s) => `https://www.furaffinity.net/view/${s}`,
    },
    id_type: 'number',
};

const furaffinity_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type FuraffinityUserFolder = typeof furaffinity_metas_user_folder;

const furaffinity_metas_file = {
    ...furaffinity_metas_user_folder,
    title: '',
    description: '',
    submissionId: '',
    fileName: '',
    fileId: '',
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
type FuraffinityFile = typeof furaffinity_metas_file;

const furaffinity_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: furaffinity_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userId}/{fileId}_{submissionId}_{title}_by_{userName}.{ext}',
        metas: furaffinity_metas_file,
    },
} satisfies SiteForm;
type FuraffinityOptionsValues = SiteOptions<typeof furaffinity_form>;

type FuraffinityFileMeta = Pick<FuraffinityFile, 'fileName' | 'fileId' | 'ext'>;
type FuraffinityFileData = FileData<FuraffinityFileMeta>;
type FuraffinitySubmissionMeta = Omit<FuraffinityFile, keyof FuraffinityFileMeta>;
type FuraffinitySubmissionData = SubmissionData<FuraffinitySubmissionMeta>;
