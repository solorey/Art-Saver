//---------------------------------------------------------------------------------------------------------------------
// page and user information
//---------------------------------------------------------------------------------------------------------------------

var G_site_info: SiteInfo = twitter_info;

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// https://antibot.blog/posts/1741552092462
// https://github.com/iSarabjitDhiman/XClientTransaction
class XClient {
    client_values?: XClientValues;
    async getClientValues() {
        if (this.client_values) {
            return this.client_values;
        }
        const response = await fetchOk('https://x.com');
        const dom = await response.dom();
        const key = dom.querySelector('[name="twitter-site-verification"]')?.getAttribute('content');
        if (!key) {
            throw new Error('Verification key not found');
        }

        const key_bytes = new Uint8Array(
            atob(key)
                .split('')
                .map((n) => n.charCodeAt(0)),
        );

        const on_demand_file_result = /(\d+):\s*(['"])ondemand\.s\2.+\1:\s*(['"])(\w+)\3/.exec(
            dom.documentElement.outerHTML,
        );
        if (!on_demand_file_result) {
            throw new Error('On demand file not found');
        }
        const on_demand_file_url = `https://abs.twimg.com/responsive-web/client-web/ondemand.s.${on_demand_file_result[4]}a.js`;

        const on_demand_file_response = await fetchOk(on_demand_file_url);
        const response_text = await on_demand_file_response.text();

        const indices = response_text
            .matchAll(/\(\w\[(\d{1,2})\],\s*16\)/g)
            .map((match) => parseInt(match[1], 10))
            .toArray();

        const path_index = key_bytes[indices[0]] % 16;

        const frame_time = indices.slice(1).reduce((n, i) => {
            return n * (key_bytes[i] % 16);
        }, 1);

        const path_node = dom.querySelectorAll('[id^="loading-x"]')[key_bytes[5] % 4].childNodes[0]
            .childNodes[1] as Element;
        const path_string = path_node.getAttribute('d');
        if (!path_string) {
            throw new Error('Path not found');
        }
        const path_numbers = path_string
            .substring(9)
            .split('C')
            [path_index].replace(/[^\d]+/g, ' ')
            .trim()
            .split(/\s+/)
            .map((s) => parseInt(s, 10));

        const div = document.createElement('div');
        document.body.append(div);

        function interpolateU8ToRange(n: number, min_value: number, max_value: number): number {
            return (n * (max_value - min_value)) / 255 + min_value;
        }
        const start_color = `rgb(${path_numbers.slice(0, 3).join()})`;
        const end_color = `rgb(${path_numbers.slice(3, 6).join()})`;
        const degrees = Math.floor(interpolateU8ToRange(path_numbers[6], 60, 360));
        const coords = path_numbers.slice(7).map((n, i) => interpolateU8ToRange(n, i % 2 ? -1 : 0, 1).toFixed(2));

        const animation = div.animate(
            {
                color: [start_color, end_color],
                transform: ['rotate(0deg)', `rotate(${degrees}deg)`],
                easing: `cubic-bezier(${coords.join()})`,
            },
            4096,
        );
        animation.pause();
        animation.currentTime = Math.round(frame_time / 10) * 10;

        const style = getComputedStyle(div);
        const animation_string = `${style.color}${style.transform}`
            .matchAll(/([\d.-]+)/g)
            .map((n) => Number(Number(n[0]).toFixed(2)).toString(16))
            .toArray()
            .join('')
            .replace(/[.-]/g, '');

        div.parentNode?.removeChild(div);

        this.client_values = {
            key_bytes,
            animation_string,
        };
        return this.client_values;
    }

    async getTransactionId(method: string, path: string) {
        const time = Math.floor((Date.now() - 1682924400 * 1e3) / 1e3);
        const time_buffer = new Uint8Array(new Uint32Array([time]).buffer);

        const { key_bytes, animation_string } = await this.getClientValues();

        const data = `${method}!${path}!${time}obfiowerehiring${animation_string}`;
        const encoder = new TextEncoder();
        const hash_buffer = await crypto.subtle.digest('sha-256', encoder.encode(data));
        const hash_bytes = [...new Uint8Array(hash_buffer)];

        const byte_array = [...key_bytes, ...time_buffer, ...hash_bytes.slice(0, 16), 3];
        const random_num = Math.floor(Math.random() * 256);
        const final_bytes = new Uint8Array([random_num, ...byte_array.map((n) => n ^ random_num)]);

        const id = btoa(String.fromCharCode(...final_bytes).replace(/=/g, ''));
        return id;
    }
}

const x_client = new XClient();

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

var getPageInfo = async () => {
    const url = window.location.href;

    let page: string = twitter_info.site;
    let has_user = false;
    let user: string | undefined;

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href.split('/')[3];
    const url_regex = /\.com\/(?:(\w+)|i\/web)\/status\/\d+/.exec(url);
    if (url_regex) {
        page = 'submission';
        has_user = true;
        user = canonical ?? url_regex[1];
    } else if (
        document.querySelector(
            isTwitterNewLayout() ? '[property="profile:username"]' : '[data-testid="UserProfileSchema-test"]',
        )
    ) {
        page = 'user';
        has_user = true;
        user = canonical;
    }
    user = user?.toLowerCase();

    if (has_user && !user) {
        throw new Error(`User not found for page '${page}'`);
    }

    const info: PageInfo = { site: twitter_info.site, url, page, user };
    return info;
};
//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function isTwitterNewLayout(dom?: Document) {
    return Boolean((dom ?? document).querySelector('meta[name="color-scheme"]'));
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

var getUserInfo = async (user: User) => {
    const params = new URLSearchParams({
        variables: JSON.stringify({ screen_name: user }),
    });
    const csrf_token = /ct0=([0-9a-f]+)/.exec(document.cookie)?.[1];
    if (!csrf_token) {
        throw new Error('Unable to find CSRF token');
    }
    const path = '/i/api/graphql/1VOOyvKkiI3FMmkeDNxM9A/UserByScreenName';
    const headers: HeadersInit = {
        authorization:
            'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA',
        'x-csrf-token': csrf_token,
        'x-twitter-active-user': 'yes',
    };
    if (!isTwitterNewLayout()) {
        headers['x-client-transaction-id'] = await x_client.getTransactionId('GET', path);
    }
    const init: RequestInit = {
        credentials: 'include',
        referrer: window.location.href,
        headers,
    };
    const response = await fetchOk(`https://x.com${path}?${params}`, init);

    const obj = await response.json();

    const user_data = obj.data.user.result.legacy;

    const name = user_data.name;
    const user_id = user_data.screen_name;

    const icon_url = user_data.profile_image_url_https.replace('_normal', '_200x200');

    const icon_response = await workFetchOk(icon_url);

    const icon: string = await browser.runtime.sendMessage({
        action: 'background_create_object_url',
        blob: icon_response.body,
    } as BackgroundMessage);

    const stats = new Map();
    stats.set('Media', user_data.media_count);
    stats.set('Likes', user_data.favourites_count);
    stats.set('Followers', user_data.followers_count);

    const folder_meta: TwitterUserFolder = {
        site: twitter_info.site,
        userId: user_id,
        userName: name,
    };

    const options = await getOptionsStorage<TwitterOptionsValues>(twitter_info.site);

    const info: UserInfo = {
        site: twitter_info.site,
        user,
        name,
        icon,
        stats,
        folder: renderPath(options.userFolder, folder_meta as unknown as MetaRecord),
    };

    return info;
};

//---------------------------------------------------------------------------------------------------------------------
// main add checks and download buttons to image thumbnails
//---------------------------------------------------------------------------------------------------------------------

var startChecking = () => {
    observeThrottle(checkTwitter);
};

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function checkTwitter() {
    const page = await getPageInfo();
    if (page.page === 'submission' && page.user && /\/(?:photo|video)\//.test(page.url)) {
        checkTwitterSubmissionPage(page.url, page.user);
    }
    if (/\/|mediaviewer(?:$|\?)/.test(page.url)) {
        checkTwitterMediaViewer();
    }
    checkTwitterPage();
    checkTwitterMediaGrid();
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkTwitterPage() {
    if (isTwitterNewLayout()) {
        for (const tweet of document.querySelectorAll<HTMLElement>(
            'li[data-index] [data-href*="/status/"], li[data-index] > div:only-of-type > div:only-of-type:has(> article)',
        )) {
            const has_media =
                tweet?.querySelector(
                    '[src^="https://pbs.twimg.com/media/"], [src^="https://pbs.twimg.com/amplify_video_thumb/"], [src^="https://video.twimg.com/tweet_video/"], [poster^="https://pbs.twimg.com/amplify_video_thumb/"], [poster^="https://pbs.twimg.com/ext_tw_video_thumb/"]',
                ) &&
                // tweet media is just a quote
                !tweet.querySelector('.empty\\:hidden > [data-slot="embedded-tweet-frame"]:only-child');
            if (has_media) {
                checkTwitterThumbnailNew(tweet);
            }
        }
    } else {
        for (const tweet of document.querySelectorAll<HTMLElement>('[data-testid="tweet"]')) {
            const media = tweet.querySelector(':scope [aria-labelledby] > div > div');
            const tweet_photo = media?.querySelector('[data-testid="tweetPhoto"]');
            if (tweet_photo) {
                checkTwitterThumbnail(tweet);
            }
            const quote = tweet.querySelector<HTMLElement>(
                ':scope [aria-labelledby] > div > [tabindex="0"][role="link"]',
            );
            const quote_photo = quote?.querySelector('[data-testid="tweetPhoto"]');
            if (quote && quote_photo) {
                checkTwitterThumbnail(quote);
            }
        }
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkTwitterThumbnail(element: HTMLElement) {
    const is_quote = element.matches('[tabindex="0"][role="link"]');
    const media_box = element.querySelector<HTMLElement>(
        is_quote
            ? ':scope > div > div:nth-of-type(3), :scope [data-testid="testCondensedMedia"]'
            : ':scope [aria-labelledby] > div > div > div',
    );
    if (!media_box) {
        G_check_log.log(element, 'Tweet media not found');
        return;
    }
    // using status url does not guarantee correct user ID
    const user = element.querySelector('[tabindex="-1"] > [dir] > span')?.textContent.trim().slice(1);
    if (!user) {
        G_check_log.log(element, 'User not found');
        return;
    }
    // include user to avoid 'From' credit status conflict
    // known issue: quoted video tweet has no status in the HTML
    const link = element.querySelector<HTMLAnchorElement>(`a[href*="${user}/status/"]`);
    if (!link) {
        G_check_log.log(element, 'Link not found');
        return;
    }
    const regex_result = /\/status\/(\d+)/.exec(link.href);
    if (!regex_result) {
        G_check_log.log(element, 'Link does not match RegExp');
        return;
    }
    const submission = regex_result[1];

    const info = { site: twitter_info.site, user: user.toLowerCase(), submission };
    createButton(info, media_box);
}
//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkTwitterThumbnailNew(element: HTMLElement) {
    let media_box = selectFirst(element, [
        // status & timeline media
        '.gap-3.empty\\:hidden .after\\:pointer-events-none',
        // carousel media
        // .group/slides is also used in the reply box
        '[class*="group/slides"]:has(img)',
        // quote media
        '.mx-auto[style^="aspect-ratio:"]',
        // quote small media
        '.aspect-square.rounded-md',
        // link image
        '.empty\\:hidden > div > .x-link',
    ]);
    if (!media_box) {
        G_check_log.log(element, 'Tweet media not found');
        return;
    }
    const link =
        element.getAttribute('data-href') ||
        element.querySelector('a[href*="/status/"][data-status="active"]')?.getAttribute('href');
    if (!link) {
        G_check_log.log(element, 'Link not found');
        return;
    }
    const user = link.split('/')[1];
    if (!user) {
        G_check_log.log(element, 'User not found');
        return;
    }
    const regex_result = /\/status\/(\d+)/.exec(link);
    if (!regex_result) {
        G_check_log.log(element, 'Link does not match RegExp');
        return;
    }
    const submission = regex_result[1];

    const info = { site: twitter_info.site, user: user.toLowerCase(), submission };
    createButton(info, navigateUpSmaller(media_box));
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkTwitterMediaGrid() {
    for (const element of document.querySelectorAll<HTMLElement>(
        isTwitterNewLayout() ? 'li[data-index="0"] [role="listitem"]' : '[data-testid="cellInnerDiv"] li',
    )) {
        const link = element.querySelector<HTMLAnchorElement>('a[href*="/status/"]');
        if (!link) {
            G_check_log.log(element, 'Link not found');
            continue;
        }
        const regex_result = /\/([^/]+)\/status\/(\d+)/.exec(link.href);
        if (!regex_result) {
            G_check_log.log(element, 'Link does not match RegExp');
            continue;
        }

        const info = {
            site: twitter_info.site,
            user: regex_result[1].toLowerCase(),
            submission: regex_result[2],
        };
        createButton(info, element);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

// this is for adding a button to the media dialog
function checkTwitterSubmissionPage(url: string, user: User) {
    let media_element;
    if (isTwitterNewLayout()) {
        media_element = document.querySelector<HTMLElement>('span + span[aria-live="polite"] + div')?.parentElement;
    } else {
        media_element =
            // multiple
            document.querySelector<HTMLElement>(
                ':is([aria-labelledby="modal-header"], main) [aria-roledescription="carousel"]',
            ) ??
            // single
            document.querySelector<HTMLElement>(
                ':is([aria-labelledby="modal-header"], main) [data-testid="swipe-to-dismiss"]',
            );
    }
    if (!media_element) {
        G_check_log.log('Submission page:', 'Media element not found');
        return;
    }
    const regex_result = /\/status\/(\d+)/.exec(url);
    if (!regex_result) {
        G_check_log.log('Submission page:', `Unexpected submission url ${url}`);
        return;
    }
    const submission = regex_result[1];

    const info = { site: twitter_info.site, user, submission };
    createButton(info, media_element, { screen: false });
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkTwitterMediaViewer() {
    for (const element of document.querySelectorAll<HTMLElement>(
        '[data-top-chrome-follow] + [data-input-modality] [data-theme] > div',
    )) {
        const link =
            element.querySelector('[data-href]')?.getAttribute('data-href') ??
            element.querySelector<HTMLAnchorElement>('a[href*="/status/"]')?.href;
        if (!link) {
            G_check_log.log(element, 'Link not found');
            continue;
        }
        const regex_result = /\/([^/]+)\/status\/(\d+)/.exec(link);
        if (!regex_result) {
            G_check_log.log(element, 'Link does not match RegExp');
            continue;
        }

        const info = {
            site: twitter_info.site,
            user: regex_result[1].toLowerCase(),
            submission: regex_result[2],
        };
        createButton(info, element, { screen: false });
    }
}

//---------------------------------------------------------------------------------------------------------------------
// main download function
//---------------------------------------------------------------------------------------------------------------------

var startDownloading = async (submission: Submission, progress: ProgressController) => {
    const options = await getOptionsStorage<TwitterOptionsValues>(twitter_info.site);

    const params = new URLSearchParams({
        variables: JSON.stringify({
            focalTweetId: submission,
            rankingMode: 'Relevance',
            includePromotedContent: false,
            withCommunity: false,
            withQuickPromoteEligibilityTweetFields: false,
            withBirdwatchNotes: false,
            withVoice: false,
        }),
    });
    const csrf_token = /ct0=([0-9a-f]+)/.exec(document.cookie)?.[1];
    if (!csrf_token) {
        throw new Error('Unable to find CSRF token');
    }
    const path = '/i/api/graphql/_8aYOgEDz35BrBcBal1-_w/TweetDetail';
    const headers: HeadersInit = {
        authorization:
            'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA',
        'x-csrf-token': csrf_token,
        'x-twitter-active-user': 'yes',
    };
    if (!isTwitterNewLayout()) {
        headers['x-client-transaction-id'] = await x_client.getTransactionId('GET', path);
    }
    const init: RequestInit = {
        credentials: 'include',
        referrer: window.location.href,
        headers,
    };
    const response = await fetchOk(`https://x.com${path}?${params}`, init);

    const obj = await response.json();
    const tweet = extractTweet(submission, obj);

    const { info, meta } = getTwitterSubmissionData(submission, tweet);
    const file_datas = getTwitterFileDatas(tweet);
    const downloads = createTwitterDownloads(meta, file_datas, options);

    return await downloadSubmission(info, downloads, undefined, progress);
};

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function extractTweet(submission: Submission, obj: any) {
    let tweet: any;
    const entries = obj.data?.threaded_conversation_with_injections_v2?.instructions?.find(
        (instruction: any) => instruction.type === 'TimelineAddEntries',
    )?.entries;
    if (!entries) {
        logError('Unexpected api response. Received:', obj);
        throw new Error('Unable to find tweet data');
    }
    for (const entry of entries) {
        let tweet_data = entry.content?.itemContent?.tweet_results?.result;
        if (tweet_data && 'tweet' in tweet_data) {
            tweet_data = tweet_data.tweet;
        }
        if (tweet_data && tweet_data.rest_id === submission) {
            tweet = tweet_data;
            break;
        }
    }
    if (!tweet) {
        throw new Error('Unable to find tweet data');
    }
    return tweet;
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function getTwitterSubmissionData(submission: Submission, obj: any) {
    const user = obj.core?.user_results?.result?.legacy;
    if (!user) {
        throw new Error('Unable to find user data');
    }
    const user_name = user.name;
    const user_id = user.screen_name;

    // short url is added at end of full_text but not shown on page. remove it
    const description = (obj.legacy.full_text.trim().replace(/\s+/g, ' ') ?? '').split(' ').slice(0, -1).join(' ');

    const published = new Date(obj.legacy.created_at);
    const date_time = timeParse(published);

    const tags: string[] = [];
    for (const tag of obj.legacy.entities?.hashtags ?? []) {
        const text = tag.text;
        if (text && !tags.includes(text)) {
            tags.push(text);
        }
    }

    const meta: TwitterSubmissionMeta = {
        description,
        site: twitter_info.site,
        userId: user_id,
        userName: user_name,
        submissionId: `${submission}`,
        ...date_time,
        published,
        tags,
    };

    const info: SubmissionInfo = {
        site: twitter_info.site,
        user: user_id.toLowerCase(),
        submission,
    };

    return { info, meta };
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function getTwitterFileDatas(obj: any) {
    const medias: any[] = [];

    // image links
    const unified_card_string: string | undefined = obj.card?.legacy?.binding_values?.find(
        (value: any) => value.key === 'unified_card',
    )?.value.string_value;
    if (unified_card_string) {
        const card_obj = JSON.parse(unified_card_string);
        const media_entities = card_obj.media_entities;
        if (media_entities) {
            medias.push(...Object.values(media_entities));
        }
    }
    const media = obj.legacy?.extended_entities?.media;
    if (media) {
        medias.push(...media);
    }

    const files = medias.map((media) => getTwitterFileData(media));
    if (files.length === 0) {
        throw new Error('Tweet files not found');
    }
    return files;
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function getTwitterFileData(media: any) {
    let url: string | undefined;
    if (media.type === 'photo') {
        url = `${media.media_url_https}?name=orig`;
    } else if (media.type === 'animated_gif') {
        url = media.video_info.variants[0].url;
    } else if (media.type === 'video') {
        media.video_info.variants.sort((a: any, b: any) => (b.bitrate ?? -1) - (a.bitrate ?? -1));
        url = media.video_info.variants[0].url;
    } else {
        url = media.media_url_https;
    }
    if (!url || typeof url !== 'string') {
        throw new Error('Download link not found');
    }

    const regex_result = /\/([^/]+)\.(\w+)(?:\?|$)/.exec(url);
    if (!regex_result) {
        throw new Error('Download link does not match RegExp');
    }

    const meta: TwitterFileMeta = {
        fileName: regex_result[1],
        ext: regex_result[2],
    };

    const info: FileInfo = {
        download: url,
    };

    return { info, meta };
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function createTwitterDownloads(
    submission_meta: TwitterSubmissionMeta,
    file_datas: TwitterFileData[],
    options: TwitterOptionsValues,
) {
    const downloads = [];
    if (file_datas.length > 1) {
        for (const [i, file] of enumerate(file_datas)) {
            const meta: TwitterMultiple = {
                ...submission_meta,
                ...file.meta,
                page: `${i + 1}`,
            };
            downloads.push({
                ...file.info,
                path: renderPath(options.multiple, meta as unknown as MetaRecord),
            });
        }
    } else {
        const meta: TwitterFile = {
            ...submission_meta,
            ...file_datas[0].meta,
        };
        downloads.push({
            ...file_datas[0].info,
            path: renderPath(options.file, meta as unknown as MetaRecord),
        });
    }
    return downloads;
}
