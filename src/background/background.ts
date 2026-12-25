//---------------------------------------------------------------------------------------------------------------------
// database functions
//---------------------------------------------------------------------------------------------------------------------

let G_db: IDBDatabase | undefined;

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function initializeDB() {
    const request = indexedDB.open('MainDB', 2);
    return new Promise<IDBDatabase>((resolve, reject) => {
        request.onerror = () => {
            reject('IndexedDB could not be initialized');
        };
        request.onsuccess = () => {
            resolve(request.result);
        };
        request.onupgradeneeded = () => {
            const db = request.result;
            // Keep excluded items separate so saved/downloaded submissions are unaffected.
            for (const name of ['submissions', 'filtered']) {
                if (!db.objectStoreNames.contains(name)) {
                    const store = db.createObjectStore(name, {
                        keyPath: ['site', 'user', 'submission'],
                    });
                    store.createIndex('site', 'site', { unique: false });
                    store.createIndex('user', 'user', { unique: false });
                    store.createIndex('submission', 'submission', { unique: false });
                }
            }
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// reconnect when the background script closes
async function getOrReconnectDB() {
    if (!G_db) {
        G_db = await initializeDB();
    }
    return G_db;
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function findSubmission(info: SubmissionInfo) {
    const request: IDBRequest<SubmissionInfo[]> = (await getOrReconnectDB())
        .transaction('submissions', 'readonly')
        .objectStore('submissions')
        .index('submission')
        .getAll(info.submission);
    return await new Promise<SubmissionInfo | undefined>((resolve, reject) => {
        request.onerror = () => {
            reject('Could not get from IndexedDB');
        };
        request.onsuccess = () => {
            const submissions = request.result;
            const same_site = submissions.filter((item) => item.site === info.site);
            resolve(same_site.find((item) => item.user === info.user) ?? same_site.shift());
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function addSubmission(info: SubmissionInfo) {
    const transaction = (await getOrReconnectDB()).transaction('submissions', 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            sendDBUpdate(info.site);
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not add to IndexedDB');
        };

        transaction.objectStore('submissions').add(info);
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function removeSubmission(site: Site, submission: Submission) {
    const transaction = (await getOrReconnectDB()).transaction('submissions', 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            sendDBUpdate(site);
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not remove from IndexedDB');
        };

        const request = transaction.objectStore('submissions').index('submission').openCursor(submission);
        request.onsuccess = () => {
            const cursor = request.result;
            if (cursor) {
                if ((cursor.value as SubmissionInfo).site === site) {
                    cursor.delete();
                }
                cursor.continue();
            }
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function setSubmissionFiltered(info: SubmissionInfo, filtered: boolean) {
    const transaction = (await getOrReconnectDB()).transaction('filtered', 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            sendDBUpdate(info.site);
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not update filtered submissions in IndexedDB');
        };

        const store = transaction.objectStore('filtered');
        if (filtered) {
            store.put(info);
        } else {
            store.delete([info.site, info.user, info.submission]);
        }
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function isSubmissionFiltered(info: SubmissionInfo) {
    const request = (await getOrReconnectDB())
        .transaction('filtered', 'readonly')
        .objectStore('filtered')
        .get([info.site, info.user, info.submission]);
    return await new Promise<boolean>((resolve, reject) => {
        request.onerror = () => reject('Could not check filtered submission in IndexedDB');
        request.onsuccess = () => resolve(Boolean(request.result));
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function removeUser(site: Site, user: User) {
    const transaction = (await getOrReconnectDB()).transaction('submissions', 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            sendDBUpdate(site);
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not remove from IndexedDB');
        };

        const request = transaction.objectStore('submissions').index('user').openCursor(user);
        request.onsuccess = () => {
            const cursor = request.result;
            if (cursor) {
                if ((cursor.value as SubmissionInfo).site === site) {
                    cursor.delete();
                }
                cursor.continue();
            }
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function sortSiteUsers(site: Site, users: User[]) {
    if (site === 'pixiv') {
        return users
            .map(Number)
            .sort((a, b) => a - b)
            .map((i) => i.toString());
    }
    const compare_users = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true }).compare;
    return users.sort(compare_users);
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function sortSiteSubmissions(site: Site, submissions: Submission[]) {
    if (site === 'twitter') {
        return submissions
            .map(BigInt)
            .sort((a, b) => (a > b ? 1 : a === b ? 0 : -1))
            .map((i) => i.toString());
    }
    let compare_submissions: ((a: string, b: string) => number) | ((a: number, b: number) => number) | undefined;
    switch (typeof submissions[0]) {
        case 'string':
            compare_submissions = new Intl.Collator(undefined, { numeric: true }).compare;
            break;
        case 'number':
            compare_submissions = (a: number, b: number) => a - b;
            break;
    }
    return submissions.sort(compare_submissions as any);
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function getDBSiteValues(site: Site) {
    const store = (await getOrReconnectDB()).transaction('submissions', 'readonly').objectStore('submissions');
    const request: IDBRequest<SubmissionInfo[]> = store.index('site').getAll(site);
    return await new Promise<{ users: User[]; submissions: Submission[] }>((resolve, reject) => {
        request.onerror = () => {
            reject('Could not get from IndexedDB');
        };
        request.onsuccess = () => {
            const values = request.result;
            const users = new Set<User>();
            const submissions = new Set<Submission>();
            for (const submission of values) {
                users.add(submission.user);
                submissions.add(submission.submission);
            }
            resolve({
                users: sortSiteUsers(site, [...users]),
                submissions: sortSiteSubmissions(site, [...submissions]),
            });
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function getFilteredSiteValues(site: Site) {
    const store = (await getOrReconnectDB()).transaction('filtered', 'readonly').objectStore('filtered');
    const request: IDBRequest<SubmissionInfo[]> = store.index('site').getAll(site);
    return await new Promise<{ users: User[]; submissions: Submission[] }>((resolve, reject) => {
        request.onerror = () => reject('Could not get filtered submissions from IndexedDB');
        request.onsuccess = () => {
            const users = new Set<User>();
            const submissions = new Set<Submission>();
            for (const info of request.result) {
                users.add(info.user);
                submissions.add(info.submission);
            }
            resolve({
                users: sortSiteUsers(site, [...users]),
                submissions: sortSiteSubmissions(site, [...submissions]),
            });
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function getDBUserValues(site: Site, user: User) {
    const store = (await getOrReconnectDB()).transaction('submissions', 'readonly').objectStore('submissions');
    const request: IDBRequest<SubmissionInfo[]> = store.index('user').getAll(user);
    return await new Promise<{ submissions: Submission[] }>((resolve, reject) => {
        request.onerror = () => {
            reject('Could not get from IndexedDB');
        };
        request.onsuccess = () => {
            const values = request.result;
            const submissions = new Set<Submission>();
            for (const submission of values) {
                if (submission.site === site) {
                    submissions.add(submission.submission);
                }
            }
            resolve({ submissions: sortSiteSubmissions(site, [...submissions]) });
        };
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function getDBAsJSON(site?: Site) {
    return {
        saved: await getDBStoreAsJSON('submissions', site),
        filtered: await getDBStoreAsJSON('filtered', site),
    };
}

async function getDBStoreAsJSON(store_name: 'submissions' | 'filtered', site?: Site) {
    const saved_json: Partial<JsonSaved> = {};
    const store = (await getOrReconnectDB()).transaction(store_name, 'readonly').objectStore(store_name);
    let request: IDBRequest<SubmissionInfo[]>;
    if (site) {
        request = store.index('site').getAll(site);
    } else {
        request = store.getAll();
    }
    return await new Promise<Partial<JsonSaved>>((resolve, reject) => {
        request.onerror = () => {
            reject('Could not get from IndexedDB');
        };
        request.onsuccess = () => {
            const submissions = request.result;
            for (const info of submissions) {
                const site = saved_json[info.site] ?? {};
                const user = site[info.user] ?? [];
                user.push(info.submission);
                site[info.user] = user;
                saved_json[info.site] = site;
            }
            resolve(saved_json);
        };
    });
}
//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function cleanJsonInfo(json_info: Partial<JsonSaved>) {
    const cleaned_info: Partial<JsonSaved> = {};

    for (const site of SITES) {
        const saved_users = json_info[site];
        if (!saved_users) {
            continue;
        }
        const users: SavedValues = {};
        for (const [user, submissions] of Object.entries(saved_users)) {
            if (!submissions || submissions.length <= 0) {
                continue;
            }
            let clean_submissions: Submission[];
            if (SITES_INFO[site].id_type === 'number') {
                clean_submissions = [...new Set(submissions.map((n) => parseInt(`${n}`, 10)))].sort((a, b) => b - a);
            } else {
                clean_submissions = [...new Set(submissions.map((n) => `${n}`))].sort((a, b) =>
                    b.localeCompare(a, undefined, { numeric: true }),
                );
            }
            users[user.toLowerCase()] = clean_submissions;
        }
        if (Object.keys(users).length > 0) {
            cleaned_info[site] = users;
        }
    }

    return cleaned_info;
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function setDBFromJSON(saved_file: JsonSavedFile) {
    const saved_json = cleanJsonInfo(saved_file.saved ?? saved_file);
    const filtered_json = cleanJsonInfo(saved_file.filtered ?? {});
    const transaction = (await getOrReconnectDB()).transaction(['submissions', 'filtered'], 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            for (const site of SITES) {
                sendDBUpdate(site);
            }
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not set IndexedDB');
        };

        for (const [store_name, info] of [
            ['submissions', saved_json],
            ['filtered', filtered_json],
        ] as const) {
            const store = transaction.objectStore(store_name);
            store.clear();
            for (const [site, users] of Object.entries(info)) {
                for (const [user, submissions] of Object.entries(users)) {
                    for (const submission of submissions ?? []) {
                        store.put({ site, user, submission });
                    }
                }
            }
        }
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function addDBFromJSON(saved_file: JsonSavedFile) {
    const saved_json = cleanJsonInfo(saved_file.saved ?? saved_file);
    const filtered_json = cleanJsonInfo(saved_file.filtered ?? {});
    const transaction = (await getOrReconnectDB()).transaction(['submissions', 'filtered'], 'readwrite');
    return await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
            for (const site of SITES) {
                if (site in saved_json || site in filtered_json) {
                    sendDBUpdate(site);
                }
            }
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not add to IndexedDB');
        };

        for (const [store_name, info] of [
            ['submissions', saved_json],
            ['filtered', filtered_json],
        ] as const) {
            const store = transaction.objectStore(store_name);
            for (const [site, users] of Object.entries(info)) {
                for (const [user, submissions] of Object.entries(users)) {
                    for (const submission of submissions ?? []) {
                        store.add({ site, user, submission }).onerror = (event) => {
                            event.preventDefault();
                            event.stopPropagation();
                        };
                    }
                }
            }
        }
    });
}

//---------------------------------------------------------------------------------------------------------------------
// startup functions
//---------------------------------------------------------------------------------------------------------------------

browser.runtime.onInstalled.addListener((details) => {
    initialBackgroundSetup(details);
});

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function initialBackgroundSetup(details: Browser.Runtime.OnInstalledDetailsType) {
    await Promise.all([setupStates(), initializeDB()]);
    if (isVersionLessThan(details.previousVersion, '2.0.0')) {
        await upgradeToVersion2();
    }

    if (isVersionLessThan(details.previousVersion, '2.2.0')) {
        await convertSavedStorage();
    }

    if (isVersionLessThan(details.previousVersion, '2.5.0')) {
        await changeBlueskyId();
    }

    if (isVersionLessThan(details.previousVersion, '2.6.0')) {
        await fixPadMod();
    }

    if (isVersionLessThan(details.previousVersion, '2.13.0')) {
        await migrateWritingTemplates();
        await updatePublishedMeta();
    }

    await setupOptionsStorage();

    if (details.reason === 'install') {
        browser.runtime.openOptionsPage();
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function isVersionLessThan(current: string | undefined, compare: string) {
    if (!current) {
        return false;
    }

    const current_parts = current.split('.').map(Number);
    const compare_parts = compare.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
        const current_num = current_parts[i] ?? 0;
        const compare_num = compare_parts[i] ?? 0;

        if (current_num !== compare_num) {
            return current_num < compare_num;
        }
    }

    return false;
}

//---------------------------------------------------------------------------------------------------------------------
// backend updates
//---------------------------------------------------------------------------------------------------------------------

async function upgradeToVersion2() {
    // upgrade storage to lowercase user ids
    const current_info = await getSavedStorage(SITES);
    const new_info: Partial<JsonSaved> = {};
    for (const [site, info] of Object.entries(current_info)) {
        const users: SavedValues = {};
        for (const [user, submissions] of Object.entries(info)) {
            if (submissions && submissions.length > 0) {
                users[user.toLowerCase()] = submissions;
            }
        }
        if (Object.keys(users).length > 0) {
            new_info[site as Site] = users;
        }
    }
    await setSavedStorage(new_info);

    // upgrade metas to new syntax
    const stored_options = await getOptionsStorage(SITES);
    const deviantart_keys = [
        'userFolder',
        'file',
        'literatureHTML',
        'literatureText',
        'stashFile',
        'stashLiteratureHTML',
        'stashLiteratureText',
    ];
    const stash_keys = ['stashFile', 'stashLiteratureHTML', 'stashLiteratureText'];
    const deviantart = stored_options.deviantart;
    if (deviantart) {
        for (const key of deviantart_keys) {
            deviantart[key] = `${deviantart[key] ?? ''}`.replaceAll('{submissionId36}', '{submissionId!b36}');
        }
        for (const key of stash_keys) {
            deviantart[key] = `${deviantart[key] ?? ''}`
                .replaceAll('{submissionId!b36}', '{submissionId^!b36}')
                .replaceAll('{urlId}', '{urlId^}')
                .replaceAll('{stashUrlId}', '{urlId}')
                .replaceAll('{userName}', '{userName^}')
                .replaceAll('{stashUserName}', '{userName}')
                .replaceAll('{title}', '{title^}')
                .replaceAll('{stashTitle}', '{title}')
                .replaceAll('{submissionId}', '{submissionId^}')
                .replaceAll('{stashSubmissionId}', '{submissionId}')
                .replaceAll('{fileName}', '{fileName^}')
                .replaceAll('{stashFileName}', '{fileName}')
                .replaceAll('{ext}', '{ext^}')
                .replaceAll('{stashExt}', '{ext}')
                .replaceAll('{YYYY}', '{YYYY^}')
                .replaceAll('{stashYYYY}', '{YYYY}')
                .replaceAll('{MM}', '{MM^}')
                .replaceAll('{stashMM}', '{MM}')
                .replaceAll('{DD}', '{DD^}')
                .replaceAll('{stashDD}', '{DD}')
                .replaceAll('{hh}', '{hh^}')
                .replaceAll('{stashhh}', '{hh}')
                .replaceAll('{mm}', '{mm^}')
                .replaceAll('{stashmm}', '{mm}')
                .replaceAll('{ss}', '{ss^}')
                .replaceAll('{stashss}', '{ss}')
                .replaceAll('{url}', '{url^}')
                .replaceAll('{stashUrl}', '{url}')
                .replaceAll('{stashDescription}', '{description}');
        }
    }
    const furaffinity_keys = ['userFolder', 'file'];
    const furaffinity = stored_options.furaffinity;
    if (furaffinity) {
        for (const key of furaffinity_keys) {
            furaffinity[key] = `${furaffinity[key] ?? ''}`.replaceAll('{userLower}', '{userId}');
        }
    }
    await setOptionsStorage(stored_options);
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// convert old storage to IndexedDB
async function convertSavedStorage() {
    const old_saved_storage = await getSavedStorage(SITES);
    if (Object.keys(old_saved_storage).length > 0) {
        await addDBFromJSON(old_saved_storage);
        console.log('Old storage converted to IndexedDB');
        // just in case
        browser.storage.local.set({ old_saved: old_saved_storage });
        removeSavedStorage(SITES);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function changeBlueskyId() {
    const db = await getOrReconnectDB();
    const submissions = await new Promise<SubmissionInfo[]>((resolve, reject) => {
        const request: IDBRequest<SubmissionInfo[]> = db
            .transaction('submissions')
            .objectStore('submissions')
            .index('site')
            .getAll('bluesky');
        request.onsuccess = () => {
            resolve(request.result);
        };
        request.onerror = () => {
            reject('Could not get Bluesky submissions');
        };
    });
    await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('submissions', 'readwrite');
        transaction.oncomplete = () => {
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not remove old Bluesky submissions');
        };
        const delete_request = transaction.objectStore('submissions').index('site').openCursor('bluesky');
        delete_request.onsuccess = () => {
            const cursor = delete_request.result;
            if (cursor) {
                cursor.delete();
                cursor.continue();
            }
        };
    });
    await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('submissions', 'readwrite');
        transaction.oncomplete = () => {
            resolve();
        };
        transaction.onerror = () => {
            reject('Could not update Bluesky submissions');
        };
        for (const submission of submissions) {
            submission.submission = `${submission.submission}`.replace('+', ';');
            transaction.objectStore('submissions').add(submission);
        }
    });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// swap the '<' '>' symbols in the pad modifier to match other languages
async function fixPadMod() {
    const stored_options = await getOptionsStorage(SITES);

    const change_list = {
        bluesky: ['userFolder', 'file', 'multiple'],
        deviantart: [
            'userFolder',
            'file',
            'multiple',
            'literatureHTML',
            'literatureText',
            'stashFile',
            'stashLiteratureHTML',
            'stashLiteratureText',
        ],
        furaffinity: ['userFolder', 'file'],
        inkbunny: ['userFolder', 'file', 'multiple'],
        itaku: ['userFolder', 'file'],
        newgrounds: ['userFolder', 'fileArt', 'fileArtMultiple', 'fileAudio', 'fileMovie', 'gameFolder'],
        pixiv: ['userFolder', 'file', 'multiple'],
        twitter: ['userFolder', 'file', 'multiple'],
    };

    for (const [site, option_keys] of Object.entries(change_list)) {
        const site_options = stored_options[site as Site];
        if (site_options) {
            for (const key of option_keys) {
                const value = site_options[key];
                if (typeof value === 'string' && value.length > 0) {
                    site_options[key] = value.replace(
                        /{([a-zA-Z]+\^?)(!.+?)?}/g,
                        (match: string, p1: string, p2: string) => {
                            if (!p2) {
                                return match;
                            }
                            const p2_new = p2.replace(
                                /(!.?)([<>])(\d+)/g,
                                (_: string, p1: string, p2: string, p3: string) => {
                                    if (p2 === '<') {
                                        return `${p1}>${p3}`;
                                    }
                                    return `${p1}<${p3}`;
                                },
                            );
                            return `{${p1}${p2_new}}`;
                        },
                    );
                }
            }
        }
    }
    await setOptionsStorage(stored_options);
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function migrateWritingTemplates() {
    const options = await getOptionsStorage(['deviantart', 'inkbunny']);
    const deviantart = options.deviantart;
    if (deviantart) {
        const literature_template =
            deviantart.literature === 'txt' ? deviantart.literatureText : deviantart.literatureHTML;
        if (typeof literature_template === 'string') {
            deviantart.literatureTemplate = literature_template;
        }
        const stash_template =
            deviantart.literature === 'txt' ? deviantart.stashLiteratureText : deviantart.stashLiteratureHTML;
        if (typeof stash_template === 'string') {
            deviantart.stashLiteratureTemplate = stash_template;
        }
    }

    const inkbunny = options.inkbunny;
    if (inkbunny) {
        const writing_template = inkbunny.writing === 'txt' ? inkbunny.writingText : inkbunny.writingHTML;
        if (typeof writing_template === 'string') {
            inkbunny.writingTemplate = writing_template;
        }
    }

    await setOptionsStorage(options);
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// remove old date part metas in favor of using the new published meta
async function updatePublishedMeta() {
    const stored_options = await getOptionsStorage(SITES);
    const date_formats = {
        YYYY: '%Y',
        MM: '%m',
        DD: '%d',
        hh: '%H',
        mm: '%M',
        ss: '%S',
    };

    const change_list = {
        bluesky: ['file', 'multiple'],
        deviantart: ['file', 'multiple', 'literatureTemplate', 'stashFile', 'stashMultiple', 'stashLiteratureTemplate'],
        furaffinity: ['file'],
        inkbunny: ['file', 'multiple', 'writingTemplate'],
        instagram: ['file', 'multiple'],
        itaku: ['file'],
        newgrounds: ['fileArt', 'fileArtMultiple', 'fileAudio', 'fileMovie', 'gameFolder'],
        pixiv: ['file', 'multiple'],
        twitter: ['file', 'multiple'],
    };

    for (const [site, option_keys] of Object.entries(change_list)) {
        const site_options = stored_options[site as Site];
        if (site_options) {
            for (const key of option_keys) {
                const value = site_options[key];
                if (typeof value === 'string') {
                    site_options[key] = value.replace(
                        /{(YYYY|MM|DD|hh|mm|ss)(\^?)(?=[:!}])/g,
                        (_match: string, key: keyof typeof date_formats, parent: string) =>
                            `{published${parent}:${date_formats[key]}`,
                    );
                }
            }
        }
    }
    await setOptionsStorage(stored_options);
}

//---------------------------------------------------------------------------------------------------------------------
// options functions
//---------------------------------------------------------------------------------------------------------------------

async function setupOptionsStorage() {
    const stored_options = await getOptionsStorage(SITES_AND_GLOBAL);
    const inital_options: Partial<JsonOptions> = {};
    for (const site of SITES_AND_GLOBAL) {
        if (!stored_options[site]) {
            console.log('New site', site);
        }
        const options: OptionsValues = {};
        for (const [key, option] of Object.entries(SITES_AND_GLOBAL_FORMS[site])) {
            let value = stored_options[site]?.[key];
            if (value == null) {
                console.log(`New option ${site}.${key}`);
                value = option.default;
            }
            options[key] = value;
        }
        inital_options[site] = options;
    }
    await setOptionsStorage(inital_options);
}

//---------------------------------------------------------------------------------------------------------------------
// state functions
//---------------------------------------------------------------------------------------------------------------------

async function setupStates() {
    const stored_states = await getUIStorage(UIS);
    const inital_states: Partial<JsonUI> = {};
    for (const ui of UIS) {
        const state: StateValues = {};
        for (const [key, value] of Object.entries(UIS_STATES[ui])) {
            state[key] = stored_states[ui]?.[key] ?? value;
        }
        inital_states[ui] = state;
    }
    await setUIStorage(inital_states);
}

//---------------------------------------------------------------------------------------------------------------------
// message functions
//---------------------------------------------------------------------------------------------------------------------

browser.runtime.onMessage.addListener((message: any, sender: Browser.Runtime.MessageSender) => {
    return backgroundMessageActions(message, sender);
});

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function backgroundMessageActions(message: BackgroundMessage, sender: Browser.Runtime.MessageSender) {
    switch (message.action) {
        case 'background_download_blob':
            return downloadBlob(message.blob, message.path, sender.tab?.cookieStoreId);

        case 'background_create_object_url':
            return Promise.resolve(URL.createObjectURL(message.blob));

        case 'background_revoke_object_url':
            return URL.revokeObjectURL(message.url);

        case 'background_find_submission':
            return findSubmission(message.info);

        case 'background_add_submission':
            return addSubmission(message.info);

        case 'background_set_submission_filtered':
            return setSubmissionFiltered(message.info, message.filtered);

        case 'background_is_submission_filtered':
            return isSubmissionFiltered(message.info);

        case 'background_remove_user':
            return removeUser(message.site, message.user);

        case 'background_remove_submission':
            return removeSubmission(message.site, message.submission);

        case 'background_get_db_site_values':
            return getDBSiteValues(message.site);

        case 'background_get_filtered_site_values':
            return getFilteredSiteValues(message.site);

        case 'background_get_db_user_values':
            return getDBUserValues(message.site, message.user);

        case 'background_get_db_json':
            return getDBAsJSON();

        case 'background_set_db_json':
            return setDBFromJSON(message.saved_json);

        case 'background_add_db_json':
            return addDBFromJSON(message.saved_json);

        case 'background_open_user_folder':
            return openFolder(message.path);

        case 'background_show_download':
            return browser.downloads.show(message.id);

        case 'background_setup_site':
            return setupSite(message.site, sender.tab);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function sendDBUpdate(site: Site) {
    sendContentScriptMessage({
        action: 'content_db_update',
        site,
    } as ContentMessage);
    browser.runtime.sendMessage({ action: 'options_db_update', site } as OptionsMessage).catch(() => {});
    browser.runtime.sendMessage({ action: 'popup_db_update', site } as PopupMessage).catch(() => {});
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function sendContentScriptMessage(message: ContentMessage) {
    const tabs = await browser.tabs.query({});
    for (const tab of tabs) {
        if (tab.id && tab.url) {
            browser.tabs.sendMessage(tab.id, message).catch(() => {});
        }
    }
}

//---------------------------------------------------------------------------------------------------------------------
// sites setup on page load
//---------------------------------------------------------------------------------------------------------------------

async function setupSite(site: Site, tab?: Browser.Tabs.Tab) {
    // cookies permission enabled check
    const cookies = browser.cookies;
    if (!cookies) {
        return;
    }
    const cookie_store = tab?.cookieStoreId;

    if (site === 'furaffinity') {
        // move cf_clearance cookie out of storage partition so that it can be used with fetch()
        const url = SITES_INFO.furaffinity.links.main;
        const name = 'cf_clearance';
        const get_details: Browser.Cookies.GetAllDetailsType = {
            url,
            name,
            partitionKey: {},
        };
        if (cookie_store) {
            get_details.storeId = cookie_store;
        }
        const cf_cookies = await cookies.getAll(get_details);
        const cf_cookie = cf_cookies.find((c) => c.partitionKey);
        if (cf_cookie) {
            const set_details: Browser.Cookies.SetDetailsType = {
                url,
                name,
                httpOnly: cf_cookie.httpOnly,
                expirationDate: cf_cookie.expirationDate,
                domain: cf_cookie.domain,
                value: cf_cookie.value,
                secure: cf_cookie.secure,
            };
            if (cookie_store) {
                set_details.storeId = cookie_store;
            }
            await cookies.set(set_details);
        }
    }
}

//---------------------------------------------------------------------------------------------------------------------
// downloading functions
//---------------------------------------------------------------------------------------------------------------------

async function downloadBlob(blob: Blob, path: string, cookie_store?: string) {
    const url = URL.createObjectURL(blob);
    const stored_global = await getOptionsStorage<GlobalOptionsValues>('global');
    const options: Browser.Downloads.DownloadOptionsType = {
        url,
        filename: path,
        conflictAction: stored_global.conflict as Browser.Downloads.FilenameConflictAction,
        saveAs: stored_global.saveAs,
    };
    if (cookie_store === 'firefox-private') {
        options.incognito = true;
    } else if (browser.cookies) {
        options.cookieStoreId = cookie_store;
    }
    try {
        const download_id = await browser.downloads.download(options);
        const listener = new Promise<number>((resolve, reject) => {
            const callbackfn = (delta: Browser.Downloads.OnChangedDownloadDeltaType) => {
                if (delta.id !== download_id) {
                    return;
                }
                if (delta.state?.current === 'complete') {
                    browser.downloads.onChanged.removeListener(callbackfn);
                    resolve(download_id);
                }
                if (delta.error?.current) {
                    browser.downloads.onChanged.removeListener(callbackfn);
                    reject(new Error(delta.error.current));
                }
            };
            browser.downloads.onChanged.addListener(callbackfn);
        });
        return await listener;
    } catch (error) {
        // return undefined if the download was canceled by the user
        if ((error as Error).message.includes('canceled')) {
            URL.revokeObjectURL(url);
            return;
        }
        throw error;
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function onDownloadChanged(delta: Browser.Downloads.OnChangedDownloadDeltaType) {
    if (!delta.state || delta.state.current !== 'complete') {
        return;
    }
    const url = delta.url?.current;
    if (url) {
        URL.revokeObjectURL(url);
    }
    const download_id = delta.id;
    if (G_folder_files.has(download_id)) {
        browser.downloads.show(download_id).then(() => {
            setTimeout(() => {
                // delete the file used to open the folder and remove from the download history
                browser.downloads.removeFile(download_id);
                browser.downloads.erase({ id: download_id });
                G_folder_files.delete(download_id);
            }, 80);
        });
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

browser.downloads.onChanged.addListener(onDownloadChanged);

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

const G_folder_files = new Map<number, string>();

async function openFolder(path: string) {
    const url = URL.createObjectURL(new Blob());
    const download_id = await browser.downloads.download({ url, filename: path, saveAs: false });
    G_folder_files.set(download_id, url);
}
