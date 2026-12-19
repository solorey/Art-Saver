//---------------------------------------------------------------------------------------------------------------------
// newgrounds
//---------------------------------------------------------------------------------------------------------------------

const newgrounds_info: SiteInfo = {
    site: 'newgrounds',
    label: 'Newgrounds',
    links: {
        main: 'https://www.newgrounds.com/',
        user: (u) => `https://${u}.newgrounds.com`,
        gallery: (u) => `https://${u}.newgrounds.com/art`,
        favorites: (u) => `https://${u}.newgrounds.com/favorites`,
        // s = 'portal;<submissionId>' | 'audio;<submissionId>' | 'art;<userId>;<slug>'
        submission: (s) => {
            const split = `${s}`.split(';');
            switch (split[0]) {
                case 'portal':
                    return `https://www.newgrounds.com/portal/view/${split[1]}`;
                case 'audio':
                    return `https://www.newgrounds.com/audio/listen/${split[1]}`;
                case 'art':
                    return `https://www.newgrounds.com/art/view/${split[1]}/${split[2]}`;
            }
            return '';
        },
    },
    id_type: 'string',
};

const newgrounds_metas_user_folder = {
    site: '',
    userName: '',
    userId: '',
} satisfies PartialMetas;
type NewgroundsUserFolder = typeof newgrounds_metas_user_folder;

const newgrounds_metas_file = {
    ...newgrounds_metas_user_folder,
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
type NewgroundsFile = typeof newgrounds_metas_file;

const newgrounds_metas_art_file = {
    ...newgrounds_metas_file,
    slug: '',
} satisfies PartialMetas;
type NewgroundsArtFile = typeof newgrounds_metas_art_file;

const newgrounds_metas_multiple = {
    ...newgrounds_metas_art_file,
    page: '',
} satisfies PartialMetas;
type NewgroundsMultiple = typeof newgrounds_metas_multiple;

const newgrounds_metas_game_folder = {
    ...newgrounds_metas_user_folder,
    title: '',
    description: '',
    submissionId: '',
    published: new Date(),
    YYYY: '',
    MM: '',
    DD: '',
    hh: '',
    mm: '',
    ss: '',
    tags: [''],
} satisfies PartialMetas;
type NewgroundsGameFolder = typeof newgrounds_metas_game_folder;

const newgrounds_form = {
    enabled: {
        type: 'checkbox',
        label: 'Enabled',
        default: true,
    },
    userFolder: {
        type: 'textarea',
        label: 'User folder',
        default: 'Saved/{site}/{userId}/',
        metas: newgrounds_metas_user_folder,
    },
    fileArt: {
        type: 'textarea',
        label: 'Save art file as',
        default: 'Saved/{site}/{userId}/art/art;{userId};{slug}_{submissionId}.{ext}',
        metas: newgrounds_metas_art_file,
    },
    fileArtMultiple: {
        type: 'textarea',
        label: 'Save multiple art files as',
        default:
            'Saved/{site}/{userId}/art/art;{userId};{slug}_{submissionId}/art;{userId};{slug}_{submissionId}_{page}.{ext}',
        metas: newgrounds_metas_multiple,
    },
    fileAudio: {
        type: 'textarea',
        label: 'Save audio file as',
        default: 'Saved/{site}/{userId}/audio/audio;{submissionId}_{title}_by_{userName}.{ext}',
        metas: newgrounds_metas_file,
    },
    fileMovie: {
        type: 'textarea',
        label: 'Save movie file as',
        default: 'Saved/{site}/{userId}/movies/portal;{submissionId}_{title}_by_{userName}.{ext}',
        metas: newgrounds_metas_file,
    },
    gameFolder: {
        type: 'textarea',
        label: 'Save game in folder',
        default: 'Saved/{site}/{userId}/games/portal;{submissionId}_{title}_by_{userName}/',
        metas: newgrounds_metas_game_folder,
    },
} satisfies SiteForm;
type NewgroundsOptionsValues = SiteOptions<typeof newgrounds_form>;

type NewgroundsFileMeta = Pick<NewgroundsFile, 'fileName' | 'ext'>;
type NewgroundsFileData = FileData<NewgroundsFileMeta>;
type NewgroundsSubmissionMeta = Omit<NewgroundsFile, keyof NewgroundsFileMeta>;
type NewgroundsSubmissionData = SubmissionData<NewgroundsSubmissionMeta>;

type NewgroundsArtSubmissionMeta = Omit<NewgroundsArtFile, keyof NewgroundsFileMeta>;
type NewgroundsArtSubmissionData = SubmissionData<NewgroundsArtSubmissionMeta>;

type NewgroundsProjectType = 'game' | 'movie' | 'audio' | 'art';
type NewgroundsGameData = { file: string; info: FileInfo };
