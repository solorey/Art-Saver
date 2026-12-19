//---------------------------------------------------------------------------------------------------------------------
// itaku
//---------------------------------------------------------------------------------------------------------------------

const itaku_info: SiteInfo = {
    site: 'itaku',
    label: 'Itaku',
    links: {
        main: 'https://itaku.ee',
        user: (u) => `https://itaku.ee/profile/${u}`,
        gallery: (u) => `https://itaku.ee/profile/${u}/gallery`,
        favorites: (u) => `https://itaku.ee/profile/${u}/stars`,
        submission: (s) => `https://itaku.ee/images/${s}`,
    },
    id_type: 'number',
};

const itaku_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type ItakuUserFolder = typeof itaku_metas_user_folder;

const itaku_metas_file = {
    ...itaku_metas_user_folder,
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
type ItakuFile = typeof itaku_metas_file;

const itaku_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: itaku_metas_user_folder,
    },
    file: {
        type: 'textarea',
        label: 'Save file as',
        default: 'Saved/{site}/{userId}/{submissionId}_{title}_by_{userName}.{ext}',
        metas: itaku_metas_file,
    },
} satisfies SiteForm;
type ItakuOptionsValues = SiteOptions<typeof itaku_form>;

type ItakuFileMeta = Pick<ItakuFile, 'fileName' | 'ext'>;
type ItakuFileData = FileData<ItakuFileMeta>;
type ItakuSubmissionMeta = Omit<ItakuFile, keyof ItakuFileMeta>;
type ItakuSubmissionData = SubmissionData<ItakuSubmissionMeta>;
