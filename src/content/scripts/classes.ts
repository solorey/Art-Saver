class FunctionThrottler {
    is_running = false;
    continue_running = false;
    wait_time: number;
    callbackfn: () => Promise<void>;
    constructor(callbackfn: () => Promise<void>, wait_time?: number) {
        this.callbackfn = callbackfn;
        this.wait_time = wait_time ?? 0.1;
    }
    run() {
        if (this.is_running) {
            this.continue_running = true;
            return;
        }
        this.is_running = true;
        this.waitThenRun();
    }
    async waitThenRun() {
        await timer(this.wait_time);
        this.main();
    }
    async main() {
        this.continue_running = false;
        try {
            await this.callbackfn();
        } catch (error) {
            logError(error);
        }
        if (this.continue_running) {
            this.waitThenRun();
        } else {
            this.is_running = false;
        }
    }
}

//---------------------------------------------------------------------------------------------------------------------
// tool tip
//---------------------------------------------------------------------------------------------------------------------

class ToolTip {
    container: HTMLElement;
    tip: HTMLElement | null;
    user_row: HTMLElement | null;
    user: HTMLElement | null;
    link: HTMLAnchorElement | null;
    submission: HTMLElement | null;
    error: HTMLElement | null;
    constructor(root: HTMLElement, nodes: NodeListOf<ChildNode>) {
        const { container, shadow } = createCustomElement('tool-tip');
        setShadowStyle(shadow, [G_style_vars, G_ui_styles.common, G_ui_styles.tool_tip]);
        shadow.append(...nodes);

        const tip = shadow.querySelector<HTMLElement>('#tool-tip');
        tip?.setAttribute('data-theme', G_options.theme);
        tip?.style.setProperty('top', '0');
        tip?.style.setProperty('left', '0');
        G_themed_elements.push(tip);

        this.container = container;
        this.tip = tip;
        this.user_row = shadow.querySelector('#user-row');
        this.user = shadow.querySelector('#user');
        this.link = shadow.querySelector('#user-link');
        this.submission = shadow.querySelector('#submission');
        this.error = shadow.querySelector('#error-tip');

        root.append(container);
    }
    show() {
        this.tip?.classList.add('show');
    }
    fade() {
        this.tip?.classList.remove('show');
    }
    move(x: HTMLElement) {
        const rect = x.getBoundingClientRect();
        let top = rect.top + window.scrollY - (this.tip?.offsetHeight ?? 0) - 1;
        // don't let the tooltip cross the document top
        if (top < 0) {
            top = rect.bottom + window.scrollY + 1;
        }
        this.tip?.style.setProperty('top', `${Math.round(top)}px`);
        // don't let the tooltip cross the document width
        const left = Math.min(rect.left + window.scrollX, document.body.offsetWidth - (this.tip?.offsetWidth ?? 0));
        this.tip?.style.setProperty('left', `${Math.round(left)}px`);
        this.show();
    }
    showTip(type: string) {
        this.tip?.querySelectorAll<HTMLElement>('[data-tip]').forEach((section) => {
            section.classList.add('hide');
        });
        this.tip?.querySelector(`[data-tip="${type}"]`)?.classList.remove('hide');
    }
    showSubmission(x: HTMLElement, user: User, submission: Submission) {
        if (user) {
            this.user_row?.classList.remove('hide');
            this.user?.replaceChildren(user);
        } else {
            this.user_row?.classList.add('hide');
            this.user?.replaceChildren();
        }
        this.submission?.replaceChildren(`${submission}`);
        this.link?.setAttribute('href', userGalleryLink(user));
        this.showTip('submission');
        this.move(x);
    }
    showError(x: HTMLElement, error: string | Error) {
        this.error?.replaceChildren(`${error}`);
        this.showTip('error');
        this.move(x);
    }
}

function setShadowStyle(shadow: ShadowRoot, styles: CSSStyleSheet[]) {
    // https://bugzilla.mozilla.org/show_bug.cgi?id=1827104#c7
    ((shadow.adoptedStyleSheets as any).wrappedJSObject || shadow.adoptedStyleSheets).push(...styles);
}

//---------------------------------------------------------------------------------------------------------------------
// buttons
//---------------------------------------------------------------------------------------------------------------------

class StateManager {
    submission_map = new Map<Submission, SubmissionManager>();
    is_updating = false;
    continue_updating = false;
    add(submission_info: SubmissionInfo, button_info: AddButton, parent: HTMLElement, options: ContainerOptions) {
        let submission_group = this.submission_map.get(submission_info.submission);
        if (!submission_group) {
            submission_group = new SubmissionManager(submission_info, button_info);
            this.submission_map.set(submission_info.submission, submission_group);
        } else if (!submission_group.submission_info.user) {
            submission_group.submission_info.user = submission_info.user;
        }
        return submission_group.addButton(parent, options);
    }
    addCheck(
        submission_info: SubmissionInfo,
        state: CheckButton['state'],
        parent: HTMLElement,
        options: ContainerOptions,
    ) {
        return this.add(submission_info, { type: 'check', state }, parent, options);
    }
    addDownload(submission_info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        return this.add(submission_info, { type: 'download' }, parent, options);
    }
    addFilterButton(info: SubmissionInfo, parent: HTMLElement, filtered: boolean) {
        const submission_group = this.submission_map.get(info.submission);
        if (submission_group) {
            submission_group.is_filtered = filtered;
            submission_group.addFilterButton(parent);
        }
    }
    clean() {
        for (const [submission, submission_group] of this.submission_map.entries()) {
            submission_group.cleanButtons();
            const has_buttons = submission_group.buttons.length > 0;
            if (!has_buttons) {
                submission_group.filter_buttons.forEach((button) => button.remove());
                this.submission_map.delete(submission);
            }
        }
    }
    runUpdateLoop() {
        if (this.is_updating) {
            this.continue_updating = true;
            return;
        }
        this.is_updating = true;
        window.requestAnimationFrame(() => {
            this.run();
        });
    }
    run() {
        this.continue_updating = false;
        this.clean();
        for (const submission_group of this.submission_map.values()) {
            submission_group.updateButtons();
        }
        if (this.continue_updating) {
            window.requestAnimationFrame(() => {
                this.run();
            });
        } else {
            this.is_updating = false;
        }
    }
    set(submission: Submission, button_info: SetButton) {
        const submission_group = this.submission_map.get(submission);
        if (submission_group) {
            submission_group.button_info = button_info;
        }
        this.runUpdateLoop();
    }
    setCheck(submission: Submission, state: CheckButton['state']) {
        this.set(submission, { type: 'check', state });
    }
    setDownload(submission: Submission) {
        this.set(submission, { type: 'download' });
    }
    setDownloading(submission: Submission, state: DownloadingButton['state']) {
        this.set(submission, { type: 'downloading', state });
    }
    setWaiting(submission: Submission) {
        this.set(submission, { type: 'waiting' });
    }
    setError(submission: Submission, state: ErrorButton['state']) {
        this.set(submission, { type: 'error', state });
    }
    update(submission: Submission, button_info: UpdateButton) {
        const current_info = this.submission_map.get(submission)?.button_info;
        if (
            current_info &&
            current_info.type === button_info.type &&
            'state' in current_info &&
            'state' in button_info
        ) {
            current_info.state = {
                ...current_info.state,
                ...button_info.state,
            };
        }
        this.runUpdateLoop();
    }
    updateDownloading(submission: Submission, state: Partial<DownloadingButton['state']>) {
        this.update(submission, { type: 'downloading', state });
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class SubmissionManager {
    submission_info: SubmissionInfo;
    button_info: SetButton;
    buttons: ControlButton[] = [];
    filter_buttons: FilterButton[] = [];
    is_filtered = false;
    constructor(submission_info: SubmissionInfo, button_info: AddButton) {
        this.submission_info = submission_info;
        this.button_info = button_info;
    }
    addButton(parent: HTMLElement, options: ContainerOptions) {
        let button: ControlButton;
        switch (this.button_info.type) {
            case 'check':
                button = new CheckButton(this.submission_info, parent, options);
                break;
            case 'download':
                button = new DownloadButton(this.submission_info, parent, options);
                break;
            case 'waiting':
                button = new WaitingButton(this.submission_info, parent, options);
                break;
            case 'downloading':
                button = new DownloadingButton(this.submission_info, parent, options);
                break;
            case 'error':
                button = new ErrorButton(this.submission_info, parent, options);
                break;
        }
        if ('update' in button && 'state' in this.button_info) {
            button.update(this.button_info.state);
        }
        this.buttons.push(button);
        return button;
    }
    addFilterButton(parent: HTMLElement) {
        const filter_buttons: FilterButton[] = [];
        for (const button of this.filter_buttons) {
            if (!button.container.isConnected) {
                button.remove();
            } else {
                filter_buttons.push(button);
            }
        }
        this.filter_buttons = filter_buttons;
        if (!this.filter_buttons.some((button) => button.parent === parent)) {
            this.filter_buttons.push(new FilterButton(this.submission_info, parent, this.is_filtered));
        }
        this.updateButtons();
    }
    updateButtons() {
        const current_buttons = this.buttons;
        this.buttons = [];
        for (const button of current_buttons) {
            if (button.type === this.button_info.type) {
                button.info = this.submission_info;
                if (button.type === 'download') {
                    button.update({ filtered: this.is_filtered });
                } else if ('update' in button && 'state' in this.button_info) {
                    button.update(this.button_info.state);
                }
                this.buttons.push(button);
            } else {
                button.remove();
                this.addButton(button.parent, button.options);
            }
        }
        for (const button of this.filter_buttons) {
            button.setFiltered(this.is_filtered);
        }
    }
    cleanButtons() {
        // clean disconnected nodes
        const buttons: ControlButton[] = [];
        for (const button of this.buttons) {
            if (!button.container.isConnected) {
                button.remove();
                continue;
            }
            if (button.container.parentElement !== button.parent) {
                button.parent.append(button.container);
            }
            buttons.push(button);
        }
        this.buttons = buttons;
        const filter_buttons: FilterButton[] = [];
        for (const button of this.filter_buttons) {
            if (!button.container.isConnected) {
                button.remove();
            } else {
                filter_buttons.push(button);
            }
        }
        this.filter_buttons = filter_buttons;
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class CheckButton {
    type = 'check' as const;
    state: {
        saved_user: User;
    };

    info: SubmissionInfo;
    parent: HTMLElement;
    options: ContainerOptions;

    button: HTMLButtonElement;
    container: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        this.info = info;
        this.state = { saved_user: info.user };
        this.options = options;

        const { container, shadow } = initalButtonContainer();

        const button = document.createElement('button');
        button.setAttribute('class', 'action-button icon-check');
        button.addEventListener('mouseover', () => {
            G_tool_tip.showSubmission(button, this.state.saved_user, this.info.submission);
        });
        button.addEventListener('mouseout', () => {
            G_tool_tip.fade();
        });
        button.addEventListener(
            'click',
            (event) => {
                event.preventDefault();
                event.stopPropagation();

                checkButtonAction(this.info.submission);
            },
            { once: true },
        );

        if (options.screen) {
            const screen = document.createElement('div');
            screen.classList.add('screen');
            shadow.append(screen);
        }

        shadow.append(button);

        parent.append(container);

        this.button = button;
        this.container = container;
        this.parent = parent;
    }
    update(new_state: Partial<CheckButton['state']>) {
        this.state = { ...this.state, ...new_state };
        // sometimes the user may be an empty string if no user was found
        this.button.setAttribute(
            'data-color',
            !this.info.user || this.info.user === this.state.saved_user ? 'green' : 'yellow',
        );
    }
    remove() {
        this.container.parentElement?.removeChild(this.container);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function checkButtonAction(submission: Submission) {
    G_state_manager.setWaiting(submission);
    browser.runtime.sendMessage({
        action: 'background_remove_submission',
        site: G_site_info.site,
        submission,
    } as BackgroundMessage);
    G_tool_tip.fade();
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class DownloadButton {
    type = 'download' as const;

    info: SubmissionInfo;
    parent: HTMLElement;
    options: ContainerOptions;

    button: HTMLButtonElement;
    container: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        this.info = info;
        this.options = options;
        const { container, shadow } = initalButtonContainer();

        const button = document.createElement('button');
        button.setAttribute('class', 'action-button icon-download');
        button.title = 'Download this submission';
        button.classList.toggle('invisible', !parent.matches(':hover'));

        button.addEventListener('mouseover', () => {
            G_tool_tip.showSubmission(button, this.info.user, this.info.submission);
        });
        button.addEventListener('mouseout', () => {
            G_tool_tip.fade();
        });
        button.addEventListener(
            'click',
            (event) => {
                event.preventDefault();
                event.stopPropagation();

                downloadButtonAction(this.info.submission);
            },
            { once: true },
        );

        parent.addEventListener('mouseover', this.mouseoverEvent);
        parent.addEventListener('mouseout', this.mouseoutEvent);

        shadow.append(button);
        parent.append(container);

        this.parent = parent;
        this.button = button;
        this.container = container;
    }
    mouseoverEvent = () => {
        this.button.classList.remove('invisible');
    };
    mouseoutEvent = () => {
        this.button.classList.add('invisible');
    };
    update(state: { filtered?: boolean }) {
        this.button.disabled = Boolean(state.filtered);
        this.button.title = state.filtered
            ? 'This submission is filtered from downloads'
            : 'Download this submission';
    }
    remove() {
        this.parent.removeEventListener('mouseover', this.mouseoverEvent);
        this.parent.removeEventListener('mouseout', this.mouseoutEvent);

        this.container.parentElement?.removeChild(this.container);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class FilterButton {
    info: SubmissionInfo;
    parent: HTMLElement;
    button: HTMLButtonElement;
    container: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, filtered: boolean) {
        this.info = info;
        this.parent = parent;
        const { container, shadow } = initalButtonContainer();
        container.setAttribute('data-filter-button', '');
        const button = document.createElement('button');
        button.className = 'action-button icon-filter';
        button.classList.toggle('invisible', !parent.matches(':hover'));
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const is_filtered = G_state_manager.submission_map.get(this.info.submission)?.is_filtered ?? false;
            this.button.disabled = true;
            filterButtonAction(this.info, !is_filtered).finally(() => {
                this.button.disabled = false;
            });
        });
        parent.addEventListener('mouseover', this.mouseoverEvent);
        parent.addEventListener('mouseout', this.mouseoutEvent);
        shadow.append(button);
        parent.append(container);
        this.button = button;
        this.container = container;
        this.setFiltered(filtered);
    }
    setFiltered(filtered: boolean) {
        this.button.classList.toggle('icon-filtered', filtered);
        this.button.classList.toggle('icon-filter', !filtered);
        this.button.title = filtered
            ? 'Remove this submission from the filtered list'
            : 'Filter this submission from downloads';
    }
    mouseoverEvent = () => {
        this.button.classList.remove('invisible');
    };
    mouseoutEvent = () => {
        this.button.classList.add('invisible');
    };
    remove() {
        this.parent.removeEventListener('mouseover', this.mouseoverEvent);
        this.parent.removeEventListener('mouseout', this.mouseoutEvent);
        this.container.remove();
    }
}

async function filterButtonAction(info: SubmissionInfo, filtered: boolean) {
    try {
        await browser.runtime.sendMessage({
            action: 'background_set_submission_filtered',
            info,
            filtered,
        } as BackgroundMessage);
    } catch (error) {
        logError(error);
        return;
    }
    const submission_group = G_state_manager.submission_map.get(info.submission);
    if (submission_group) {
        submission_group.is_filtered = filtered;
        submission_group.updateButtons();
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

async function downloadButtonAction(submission: Submission) {
    const submission_group = G_state_manager.submission_map.get(submission);
    if (!submission_group || submission_group.is_filtered) {
        return;
    }
    let filtered: boolean;
    try {
        filtered = await browser.runtime.sendMessage({
            action: 'background_is_submission_filtered',
            info: submission_group.submission_info,
        } as BackgroundMessage);
    } catch (error) {
        logError(error);
        return;
    }
    if (filtered) {
        submission_group.is_filtered = true;
        submission_group.updateButtons();
        return;
    }
    G_state_manager.setDownloading(submission, {
        width: 0,
        message: 'Starting download',
        is_stoppable: true,
    });
    G_download_queue.addDownload(submission);
    G_tool_tip.fade();
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class DownloadingButton {
    type = 'downloading' as const;
    state: {
        message: string;
        width: number;
        is_stoppable: boolean;
    };

    info: SubmissionInfo;
    parent: HTMLElement;
    options: ContainerOptions;

    button: HTMLButtonElement;
    container: HTMLElement;
    bar: HTMLElement;
    label: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        this.info = info;
        this.state = { message: '', width: 0, is_stoppable: true };
        this.parent = parent;
        this.options = options;
        const { container, shadow } = initalButtonContainer();

        const progress = document.createElement('div');
        progress.classList.add('progress');
        shadow.append(progress);

        const bar = document.createElement('div');
        bar.classList.add('progress-bar');
        progress.append(bar);

        const label = document.createElement('div');
        label.classList.add('progress-label');
        bar.append(label);

        const button = document.createElement('button');
        button.setAttribute('class', 'action-button icon-remove');
        button.classList.toggle('invisible', !parent.matches(':hover'));

        button.addEventListener(
            'click',
            (event) => {
                event.preventDefault();
                event.stopPropagation();

                downloadingButtonAction(this.info.submission);
            },
            { once: true },
        );

        parent.addEventListener('mouseover', this.mouseoverEvent);
        parent.addEventListener('mouseout', this.mouseoutEvent);

        shadow.append(button);
        parent.append(container);

        this.bar = bar;
        this.label = label;
        this.button = button;
        this.container = container;
    }
    mouseoverEvent = () => {
        this.button.classList.remove('invisible');
    };
    mouseoutEvent = () => {
        this.button.classList.add('invisible');
    };
    update(new_state: Partial<DownloadingButton['state']>) {
        this.state = { ...this.state, ...new_state };

        this.label.textContent = this.state.message;
        this.bar.style.width = `${this.state.width}%`;
        this.button.classList.toggle('hide', !this.state.is_stoppable);
    }
    remove() {
        this.parent.removeEventListener('mouseover', this.mouseoverEvent);
        this.parent.removeEventListener('mouseout', this.mouseoutEvent);

        this.container.parentElement?.removeChild(this.container);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function downloadingButtonAction(submission: Submission) {
    G_state_manager.setDownload(submission);
    G_download_queue.removeDownload(submission);
    G_tool_tip.fade();
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class ErrorButton {
    type = 'error' as const;
    state: {
        message: string;
    };

    info: SubmissionInfo;
    parent: HTMLElement;
    options: ContainerOptions;

    container: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        this.info = info;
        this.state = { message: '' };
        this.parent = parent;
        this.options = options;
        const { container, shadow } = initalButtonContainer();

        const button = document.createElement('button');
        button.setAttribute('class', 'action-button icon-error');
        button.addEventListener('mouseover', () => {
            G_tool_tip.showError(button, this.state.message);
        });
        button.addEventListener('mouseout', () => {
            G_tool_tip.fade();
        });
        button.addEventListener(
            'click',
            (event) => {
                event.preventDefault();
                event.stopPropagation();

                errorButtonAction(this.info.submission);
            },
            { once: true },
        );

        shadow.append(button);
        parent.append(container);

        this.container = container;
    }
    update(new_state: Partial<ErrorButton['state']>) {
        this.state = { ...this.state, ...new_state };
    }
    remove() {
        this.container.parentElement?.removeChild(this.container);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function errorButtonAction(submission: Submission) {
    G_state_manager.setDownload(submission);
    G_info_bar.removeError(submission);
    G_tool_tip.fade();
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class WaitingButton {
    type = 'waiting' as const;

    info: SubmissionInfo;
    parent: HTMLElement;
    options: ContainerOptions;

    container: HTMLElement;

    constructor(info: SubmissionInfo, parent: HTMLElement, options: ContainerOptions) {
        this.info = info;
        this.parent = parent;
        this.options = options;

        const { container, shadow } = initalButtonContainer();

        const button = document.createElement('button');
        button.setAttribute('class', 'action-button icon-loading');
        button.toggleAttribute('disabled', true);
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
        });

        shadow.append(button);
        parent.append(container);

        this.container = container;
    }
    remove() {
        this.container.parentElement?.removeChild(this.container);
    }
}

//---------------------------------------------------------------------------------------------------------------------
// downloading
//---------------------------------------------------------------------------------------------------------------------

class ProgressController {
    submission: Submission;
    constructor(submission: Submission) {
        this.submission = submission;
    }
    message(message: string) {
        G_state_manager.updateDownloading(this.submission, { message });
    }
    set(message: string, percent: number) {
        G_state_manager.updateDownloading(this.submission, { message, width: percent });
    }
    start(message: string) {
        this.set(message, 0);
    }
    onOf(message: string, item: number, total: number) {
        const multiple = total > 1 ? ` ${item}/${total}` : '';
        this.message(`${message}${multiple}`);
    }
    blobMessage(index: number, total: number, bytes: number, loaded: number, blob_total: number) {
        const block = (1 / total) * 100;
        const inital_width = (index / total) * 100;
        const on_of = total > 1 ? `${index + 1}/${total} ` : '';
        const size = fileSize(bytes + loaded);
        if (!blob_total) {
            this.set(`... ${on_of}${size}`, inital_width + block);
        } else {
            const percent = inital_width + block * (loaded / blob_total);
            this.set(`${on_of}${size} ${Math.floor(percent)}%`, percent);
        }
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class DownloadQueue {
    queue: Submission[] = [];
    downloading = 0;
    in_progress = 0;
    threads = 0;
    addDownload(submission: Submission) {
        this.queue.push(submission);
        this.downloading += 1;
        this.updateDownloadInfo();

        if (!G_options.useQueue || this.threads < G_options.queueConcurrent) {
            this.addThread();
        }
    }
    removeDownload(submission: Submission) {
        if (this.queue.includes(submission)) {
            this.downloading -= 1;
        }
        this.queue = this.queue.filter((s) => s !== submission);
        this.updateDownloadInfo();
    }
    async addThread() {
        this.threads += 1;
        while (this.queue.length > 0) {
            await this.downloadNext();
            if (G_options.queueWait > 0) {
                await timer(G_options.queueWait);
            }
        }
        this.threads -= 1;

        if (this.threads <= 0) {
            this.downloading = 0;
        }

        this.updateDownloadInfo();
    }
    async downloadNext() {
        this.in_progress += 1;
        const submission = this.queue.shift();
        if (submission) {
            G_state_manager.updateDownloading(submission, { is_stoppable: false });
            this.updateDownloadInfo();
            let retries = 0;
            while (true) {
                const progress = new ProgressController(submission);
                try {
                    progress.message('Getting submission');
                    const result = await startDownloading(submission, progress);
                    if (result) {
                        G_info_bar.addSubmission(submission, result.files, result.user, result.title);
                    } else {
                        G_state_manager.setDownload(submission);
                    }
                    break;
                } catch (error) {
                    logError(error);
                    if (retries < G_options.retryCount) {
                        retries += 1;
                        progress.start(`Retrying: ${retries}`);
                        await timer(G_options.queueWait);
                        continue;
                    }
                    const message = `${error}`;
                    G_state_manager.setError(submission, { message });
                    G_info_bar.addError(submission, message);
                    break;
                }
            }
        }

        this.in_progress -= 1;
        this.updateDownloadInfo();
    }
    updateDownloadInfo() {
        this.queue.forEach((submission, i) => {
            G_state_manager.updateDownloading(submission, { message: `Queued: ${i + 1}` });
        });
        G_info_bar.setProgress(this.downloading, this.in_progress, this.queue.length);
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function createCustomElement(name: string, mode?: ShadowRootMode) {
    mode ??= 'closed';
    const container = document.createElement(`art-saver-${name}`);
    container.setAttribute('data-art-saver', name);
    const shadow = container.attachShadow({ mode });
    return { container, shadow };
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

function initalButtonContainer() {
    const custom = createCustomElement('submission');
    custom.container.style.display = 'contents';
    setShadowStyle(custom.shadow, [G_style_vars, G_ui_styles.common, G_ui_styles.submission]);
    return custom;
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class OkResponse {
    url: string;
    headers: Headers;
    body: Blob;
    constructor(url: string, headers: Headers, body: Blob) {
        this.url = url;
        this.headers = headers;
        this.body = body;
    }
    async text() {
        return await this.body.text();
    }
    async json() {
        const obj = JSON.parse(await this.text());
        if (typeof obj !== 'object' || !obj) {
            throw new Error('JSON data does not exist');
        }
        return obj;
    }
    async dom() {
        const parser = new DOMParser();
        return parser.parseFromString(await this.text(), 'text/html');
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class BackgroundPort {
    port: Browser.Runtime.Port;
    is_running = false;
    constructor() {
        this.port = browser.runtime.connect();
    }
    async send<T>(message: WorkMessage, progressfn?: (loaded: number, total: number) => void) {
        this.is_running = true;
        // bug the background script to prevent it from unloading
        (async () => {
            while (this.is_running) {
                this.port.postMessage({});
                await timer(10);
            }
        })();
        return await new Promise<T>((resolve, reject) => {
            this.port.onMessage.addListener((message) => {
                const m = message as WorkResponse<T>;
                switch (m.message) {
                    case 'progress':
                        progressfn?.(m.loaded, m.total);
                        break;

                    case 'result':
                        this.is_running = false;
                        resolve(m.result);
                        break;

                    case 'error':
                        reject(m.error);
                        break;
                }
            });
            this.port.onDisconnect.addListener((p) => {
                if (p.error) {
                    reject(p.error.message);
                }
            });
            this.port.postMessage(message);
        });
    }
    disconnect() {
        this.port.disconnect();
    }
}

//- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

class WorkFetch {
    port: BackgroundPort;
    constructor() {
        this.port = new BackgroundPort();
    }
    async fetchOk(url: RequestInfo, init?: RequestInit, progressfn?: (loaded: number, total: number) => void) {
        const result: WorkFetchResult = await this.port.send({ action: 'work_fetch', url, init }, progressfn);
        return new OkResponse(result.url, new Headers(result.headers), result.body);
    }
    async testOk(url: RequestInfo) {
        try {
            await this.fetchOk(url, { method: 'HEAD' });
            return true;
        } catch (error) {
            return false;
        }
    }
    disconnect() {
        this.port.disconnect();
    }
}

//---------------------------------------------------------------------------------------------------------------------
// info bar
//---------------------------------------------------------------------------------------------------------------------

class InfoBar {
    container: HTMLElement;
    stay_down = false;
    e: Record<string, HTMLElement | null>;
    constructor(root: HTMLElement, nodes: NodeListOf<ChildNode>) {
        const { container, shadow } = createCustomElement('info-bar');
        if (!G_options.infoBar) {
            container.style.display = 'none';
        }
        setShadowStyle(shadow, [G_style_vars, G_ui_styles.common, G_ui_styles.info_bar]);
        shadow.append(...nodes);
        shadow.querySelectorAll<HTMLElement>('#info-bar, #show-area').forEach((element) => {
            element.setAttribute('data-theme', G_options.theme);
            G_themed_elements.push(element);
        });

        this.e = {};
        for (const element of shadow.querySelectorAll<HTMLElement>('[id]')) {
            this.e[element.id.replaceAll('-', '_')] = element;
        }

        this.e.collapse?.addEventListener('click', () => {
            this.stay_down = true;
            this.hide();
        });
        this.e.show_area?.addEventListener('click', () => {
            this.stay_down = false;
            this.show();
        });

        this.e.submissions_stat?.addEventListener('click', () => {
            const toggled = this.e.submissions_stat?.toggleAttribute('data-open');
            this.e.submissions?.classList.toggle('hide', !toggled);
        });
        this.e.files_stat?.addEventListener('click', () => {
            const toggled = this.e.files_stat?.toggleAttribute('data-open');
            this.e.files?.classList.toggle('hide', !toggled);
        });
        this.e.errors_stat?.addEventListener('click', () => {
            const toggled = this.e.errors_stat?.toggleAttribute('data-open');
            this.e.errors?.classList.toggle('hide', !toggled);
        });

        this.e.folder_switch?.addEventListener('input', () => {
            const checked = (this.e.folder_switch as HTMLInputElement | null)?.checked;
            this.e.list_files?.classList.toggle('show-folders', checked);
        });

        this.e.errors_retry?.addEventListener('click', () => {
            for (const submission_manager of G_state_manager.submission_map.values()) {
                if (submission_manager.button_info.type === 'error') {
                    const submission = submission_manager.submission_info.submission;
                    this.removeError(submission);
                    downloadButtonAction(submission);
                }
            }
        });

        root.append(container);
        this.container = container;
        // this.test();
    }
    show() {
        this.e.info_bar?.classList.add('show');
    }
    hide() {
        this.e.info_bar?.classList.remove('show');
    }
    toggle() {
        this.e.info_bar?.classList.toggle('show');
    }
    addSubmission(submission: Submission, files: { id: number; path: string }[], user: string, title?: string) {
        const row = tryCloneTemplate(this.e.submission_row_template);
        if (row) {
            let label = `${submission}`;
            if (files.length > 1) {
                label = `${label} (${files.length})`;
            }
            label = `${label} ${user}`;
            if (title) {
                label = `${label} : ${title}`;
            }
            row.querySelector('[data-label]')?.replaceChildren(label);
            row.querySelector('[data-link]')?.setAttribute('href', submissionLink(submission));
            this.e.list_submissions?.append(row);
        }
        this.e.stat_submissions?.replaceChildren(`${this.e.list_submissions?.childElementCount ?? 0}`);
        for (const file of files) {
            this.addFile(file.path, file.id);
        }
    }
    addFile(path: string, id: number) {
        const row = tryCloneTemplate(this.e.file_row_template);
        if (row) {
            const regex_result = /^(.*\/)?(.+)$/.exec(path);
            const folder = document.createElement('span');
            folder.classList.add('folder-path');
            folder.append(regex_result?.[1] ?? '');
            row.querySelector('[data-label]')?.replaceChildren(folder, regex_result?.[2] ?? '');
            row.querySelector('[data-show]')?.addEventListener('click', () => {
                browser.runtime.sendMessage({ action: 'background_show_download', id } as BackgroundMessage);
            });
            this.e.list_files?.append(row);
        }
        this.e.stat_files?.replaceChildren(`${this.e.list_files?.childElementCount ?? 0}`);
    }
    addError(submission: Submission, message: string) {
        this.e.errors_stat?.classList.remove('hide');
        const row = tryCloneTemplate(this.e.error_row_template);
        if (row) {
            row.firstElementChild?.setAttribute('data-submission-id', `${submission}`);
            row.querySelector('[data-message]')?.replaceChildren(message);
            row.querySelector('[data-label]')?.replaceChildren(`${submission}`);
            row.querySelector('[data-link]')?.setAttribute('href', submissionLink(submission));
            row.querySelector('[data-retry]')?.addEventListener('click', () => {
                this.removeError(submission);
                downloadButtonAction(submission);
            });
            this.e.list_errors?.append(row);
        }
        this.e.stat_errors?.replaceChildren(`${this.e.list_errors?.childElementCount ?? 0}`);
    }
    removeError(submission: Submission) {
        for (const error_row of this.e.list_errors?.querySelectorAll(`[data-submission-id="${submission}"]`) ?? []) {
            error_row.parentElement?.removeChild(error_row);
        }
        const total_errors = this.e.list_errors?.childElementCount ?? 0;
        if (total_errors === 0) {
            this.e.errors_stat?.classList.add('hide');
            this.e.errors_stat?.removeAttribute('data-open');
            this.e.errors?.classList.add('hide');
        }
        this.e.stat_errors?.replaceChildren(`${total_errors}`);
    }
    setProgress(downloading: number, in_progress: number, queued: number) {
        this.e.queue?.classList.toggle('hide', downloading === 0);
        if (downloading > 0) {
            if (!this.stay_down) {
                this.show();
            }
            const percent = ((downloading - (queued + in_progress)) / downloading) * 100;
            this.e.progress_bar?.style.setProperty('width', `${percent}%`);
            this.e.progress_label?.replaceChildren(`${Math.floor(percent)}%`);
        }

        this.e.stat_downloading?.replaceChildren(`${downloading}`);
        this.e.stat_progress?.replaceChildren(`${in_progress}`);
        this.e.stat_queued?.replaceChildren(`${queued}`);

        this.e.queued_stat?.classList.toggle('hide', queued === 0);
    }
    // test() {
    //     for (let i = 0; i < 20; i++) {
    //         const n = 12345 + i;
    //         this.addSubmission(
    //             n,
    //             [
    //                 {
    //                     path: `folder/${n}_title_1_by_user.ext`,
    //                     id: 1,
    //                 },
    //                 {
    //                     path: `folder/${n}_title_2_by_user.ext`,
    //                     id: 2,
    //                 },
    //             ],
    //             'user',
    //             'title of the submission',
    //         );
    //     }
    //     for (let i = 0; i < 20; i++) {
    //         const n = 12345 + i;
    //         const error = new Error('Files failed to download');
    //         this.addError(n, `${error}`);
    //     }
    //     this.setProgress(10, 2, 3);
    //     this.show();
    // }
}

function tryCloneTemplate(template: HTMLElement | null) {
    return (template as HTMLTemplateElement | null)?.content?.cloneNode(true) as DocumentFragment | undefined;
}

//---------------------------------------------------------------------------------------------------------------------
// check log cache: to avoid repeating the same console log when checking submissions
//---------------------------------------------------------------------------------------------------------------------

class CheckLogCache {
    cache = new Map<HTMLElement | string, string>();
    log(id: HTMLElement | string, message: string) {
        const cache_message = this.cache.get(id);
        if (cache_message !== message) {
            logDebug(id, message);
            this.cache.set(id, message);
        }
    }
}
