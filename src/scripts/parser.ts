type ModUpper = {
    type: 'upper';
};
type ModLower = {
    type: 'lower';
};
type ModAdd = {
    type: 'add';
    change: number;
};
type ModBase = {
    type: 'base';
    radix: number;
};
type ModPad = {
    type: 'pad';
    direction: 'start' | 'end';
    length: number;
    fill?: string;
};
type ModSlice = {
    type: 'slice';
    start?: number;
    end?: number;
};
type ModSubstitute = {
    type: 'substitute';
    search: string;
    replacement: string;
    flags?: string;
};

type Modifier = ModUpper | ModLower | ModAdd | ModBase | ModPad | ModSlice | ModSubstitute;

type MetaString = {
    type: 'string';
    value: string;
};

type ArraySlice = {
    type: 'slice';
    start?: number;
    end?: number;
};

type ArrayIndex = {
    type: 'index';
    index: number;
};

type FormatArray = ArraySlice | ArrayIndex;

type MetaStrings = {
    type: 'string[]';
    value: string[];
    format?: FormatArray;
};

type MetaDate = {
    type: 'Date';
    value: Date;
    format?: string;
};

type Meta = MetaString | MetaStrings | MetaDate;

type PartMeta = {
    type: 'meta';
    value: Meta;
    modifiers?: Modifier[];
};

type PartString = {
    type: 'string';
    value: string;
};

type Part = PartString | PartMeta;
type TemplateType = 'text' | 'json' | 'path';

function partsToString(parts: Part[], type?: TemplateType) {
    const s = parts.map((part) => partToString(part, type)).join('');
    if (type === 'path') {
        return s
            .split('/')
            .map((p) => p.trim().replace(/^\./, '．').replace(/\s+/g, ' '))
            .join('/')
            .replaceAll('./', '．/'); // \uff0e
    }
    return s;
}

function partToString(part: Part, type?: TemplateType) {
    switch (part.type) {
        case 'string':
            return part.value;
        case 'meta':
            return partMetaToString(part, type);
    }
}

function tryBigInt(value: string): bigint | undefined {
    try {
        return BigInt(value);
    } catch (e) {
        console.error(`Invalid BigInt: ${value}`);
    }
}
function tryRegExp(pattern: string, flags?: string): RegExp | undefined {
    try {
        return new RegExp(pattern, flags);
    } catch (e) {
        console.error(`Invalid RegExp: ${pattern}`);
    }
}

function modifyString(value: string, mod: Modifier) {
    switch (mod.type) {
        case 'upper': {
            return value.toUpperCase();
        }
        case 'lower': {
            return value.toLowerCase();
        }
        case 'add': {
            const n = tryBigInt(value);
            if (n == null) {
                return value;
            }
            return `${n + BigInt(mod.change)}`;
        }
        case 'base': {
            const n = tryBigInt(value);
            if (n == null) {
                return value;
            }
            const radix = mod.radix;
            if (radix >= 2 && radix <= 36) {
                return n.toString(radix);
            }
            return value;
        }
        case 'pad': {
            switch (mod.direction) {
                case 'start':
                    return value.padStart(mod.length, mod.fill);
                case 'end':
                    return value.padEnd(mod.length, mod.fill);
            }
        }
        case 'slice': {
            return value.slice(mod.start, mod.end);
        }
        case 'substitute': {
            const re = tryRegExp(mod.search, mod.flags);
            if (re == null) {
                return value;
            }
            return value.replace(re, mod.replacement);
        }
    }
}

function partMetaToString(part: PartMeta, type?: TemplateType) {
    let value = metaToString(part.value, type);
    for (const modifier of part.modifiers ?? []) {
        value = modifyString(value, modifier);
    }
    return value;
}

function sanitizePathComponent(text: string) {
    return text
        .replaceAll('\\', '＼') // \uff3c
        .replaceAll('/', '／') // \uff0f
        .replaceAll(':', '：') // \uff1a
        .replaceAll('*', '＊') // \uff0a
        .replaceAll('?', '？') // \uff1f
        .replaceAll('"', '＂') // \uff02
        .replaceAll('<', '＜') // \uff1c
        .replaceAll('>', '＞') // \uff1e
        .replaceAll('|', '｜') // \uff5c
        .replaceAll('%', '％') // \uff05 // firefox automatically sets '%' to '_'
        .replaceAll(/[\u00a0\u202f]/g, ' ') // no-break space, narrow NBSP
        .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, ''); // remove zero width and bidirectional formatting characters.
    // not illegal in windows but firefox errors when trying to download a filename with them.
}

function metaToString(meta: Meta, type?: TemplateType) {
    function metaValue(meta: Meta) {
        switch (meta.type) {
            case 'string': {
                return meta.value;
            }
            case 'string[]': {
                const format = meta.format;
                if (format) {
                    switch (format.type) {
                        case 'index':
                            return meta.value.at(format.index);
                        case 'slice':
                            return meta.value.slice(format.start, format.end);
                    }
                }
                return meta.value;
            }
            case 'Date': {
                const format = meta.format;
                if (format) {
                    return formatDate(format, meta.value);
                }
                return meta.value.toISOString();
            }
        }
    }

    const value = metaValue(meta);

    switch (type) {
        case 'path': {
            let string_value = `${value}`;
            if (G_options.replace) {
                string_value = string_value.replace(/\s/g, '_');
            }
            return sanitizePathComponent(string_value);
        }
        case 'json': {
            if (value == null) {
                return 'undefined';
            }
            return JSON.stringify(value);
        }
        default:
            return `${value}`;
    }
}

type MetaRecord = Record<string, string | string[] | Date | undefined>;

function parseTemplate(template: string, values: MetaRecord[], type?: TemplateType) {
    return partsToString(matchParts(template, values), type);
}

function matchParts(template: string, values: MetaRecord[]): Part[] {
    const parts: Part[] = [];
    let s = template;
    while (s.length > 0) {
        const [part, s_adv] = matchPart(s, values);
        parts.push(part);
        s = s_adv;
    }
    return parts;
}

function matchPart(s: string, values: MetaRecord[]): [Part, string] {
    const res = matchMeta(s, values);
    if (res) {
        return res;
    }
    return matchString(s);
}

function matchAdv(m: string, s: string): string | undefined {
    if (s.startsWith(m)) {
        return s.slice(m.length);
    }
}

function matchString(s: string): [PartString, string] {
    const n = s.indexOf('{', 1);
    if (n < 0) {
        return [{ type: 'string', value: s }, ''];
    } else {
        return [{ type: 'string', value: s.slice(0, n) }, s.slice(n)];
    }
}

function matchFormat(s: string): [string, string] | undefined {
    let s_adv = matchAdv(':', s);
    if (!s_adv) {
        return;
    }
    const n = s_adv.search(/!|}/);
    if (n < 0) {
        return;
    } else {
        return [s_adv.slice(0, n), s_adv.slice(n)];
    }
}

function tryModifier(search: RegExp, s: string): [RegExpExecArray, string] | undefined {
    const res = search.exec(s);
    if (res) {
        const s_adv = s.slice(res[0].length);
        const n = s_adv.search(/!|}/);
        if (n === 0) {
            return [res, s_adv];
        }
    }
    return;
}

function matchModifier(s: string): [Modifier, string] | undefined {
    const mods = {
        upper: {
            re: /u/,
            from_re(re: RegExpExecArray): ModUpper {
                return { type: 'upper' };
            },
        },
        lower: {
            re: /l/,
            from_re(re: RegExpExecArray): ModLower {
                return { type: 'lower' };
            },
        },
        add: {
            re: /[+-]\d+/,
            from_re(re: RegExpExecArray): ModAdd {
                const change = Number(re);
                return { type: 'add', change };
            },
        },
        base: {
            re: /b(\d\d?)/,
            from_re(re: RegExpExecArray): ModBase {
                const radix = Number(re[1]);
                return { type: 'base', radix };
            },
        },
        pad: {
            re: /(.?)([<>])(\d+)/,
            from_re(re: RegExpExecArray): ModPad {
                const fill = re[1] || ' ';
                const length = Number(re[3]);
                let direction: 'start' | 'end';
                if (re[2] === '>') {
                    direction = 'start';
                } else {
                    direction = 'end';
                }
                return { type: 'pad', fill, direction, length };
            },
        },
        slice: {
            re: /\[(-?\d+)?:(-?\d+)?\]/,
            from_re(re: RegExpExecArray): ModSlice {
                const start = re[1] ? Number(re[1]) : undefined;
                const end = re[2] ? Number(re[2]) : undefined;
                return { type: 'slice', start, end };
            },
        },
        substitute: {
            re: /s\/((?:\\\/|[^/])*)\/((?:\\\/|[^/])*)\/([gimsuv]*)/,
            from_re(re: RegExpExecArray): ModSubstitute {
                const search = re[1].replaceAll('\\/', '/');
                const replacement = re[2].replaceAll('\\/', '/');
                const flags = re[3];
                return { type: 'substitute', search, replacement, flags };
            },
        },
    };

    const s_adv = matchAdv('!', s);
    if (s_adv == null) {
        return;
    }
    for (const mod of Object.values(mods)) {
        const res = tryModifier(mod.re, s_adv);
        if (res) {
            const [re, s_adv] = res;
            return [mod.from_re(re), s_adv];
        }
    }
}

function matchMeta(s: string, values: MetaRecord[]): [PartMeta, string] | undefined {
    let s_adv = matchAdv('{', s);
    if (s_adv == null) {
        return;
    }

    const key_result = /^([a-zA-Z]+)(\^*)/.exec(s_adv);
    if (!key_result) {
        return;
    }
    const key = key_result[1];
    const index = key_result[2].length;
    const value = values[index]?.[key];

    s_adv = s_adv.slice(key_result[0].length);

    let format;
    const fmt_res = matchFormat(s_adv);
    if (fmt_res) {
        [format, s_adv] = fmt_res;
    }

    let modifiers: Modifier[] | undefined = [];
    let mod_res = matchModifier(s_adv);
    while (mod_res) {
        const mod = mod_res[0];
        modifiers.push(mod);

        s_adv = mod_res[1];
        mod_res = matchModifier(s_adv);
    }

    s_adv = matchAdv('}', s_adv);
    if (s_adv == null) {
        return;
    }

    let meta: Meta;
    if (typeof value === 'string') {
        meta = { type: 'string', value };
    } else if (Array.isArray(value)) {
        meta = { type: 'string[]', value, format: format ? tryArrayFormat(format) : undefined };
    } else if (value instanceof Date) {
        meta = { type: 'Date', value, format };
    } else {
        modifiers = undefined;
        meta = { type: 'string', value: 'undefined' };
    }
    return [{ type: 'meta', value: meta, modifiers }, s_adv];
}

function tryArrayFormat(s: string): FormatArray | undefined {
    const formats = {
        index: {
            re: /^\[(-?\d+)\]$/,
            from_re(re: RegExpExecArray): ArrayIndex {
                const index = Number(re[1]);
                return { type: 'index', index };
            },
        },
        slice: {
            re: /^\[(-?\d+)?:(-?\d+)?\]$/,
            from_re(re: RegExpExecArray): ArraySlice {
                const start = re[1] ? Number(re[1]) : undefined;
                const end = re[2] ? Number(re[2]) : undefined;
                return { type: 'slice', start, end };
            },
        },
    };

    for (const format of Object.values(formats)) {
        let res = format.re.exec(s);
        if (res) {
            return format.from_re(res);
        }
    }
}

function formatDate(format: string, date: Date): string {
    return format.replace(/%./g, (match: string) => {
        const utc: Intl.DateTimeFormatOptions = { timeZone: 'UTC', hourCycle: 'h23' };
        const fmt = (options: Intl.DateTimeFormatOptions, locales?: Intl.LocalesArgument) => {
            return new Intl.DateTimeFormat(locales, { ...utc, ...options }).format(date);
        };
        switch (match) {
            case '%Y':
                return fmt({ year: 'numeric' }).toString().padStart(4, '0');
            case '%y':
                return fmt({ year: '2-digit' });
            case '%m':
                return fmt({ month: '2-digit' });
            case '%d':
                return fmt({ day: '2-digit' });
            case '%e':
                return fmt({ day: 'numeric' });
            case '%H':
                return fmt({ hour: '2-digit' });
            case '%I':
                return fmt({ hour: '2-digit', hour12: true }, 'en-US').split(' ')[0];
            case '%M':
                return fmt({ minute: '2-digit' });
            case '%S':
                return fmt({ second: '2-digit' });
            case '%f':
                return fmt({ fractionalSecondDigits: 3 });
            case '%A':
                return fmt({ weekday: 'long' });
            case '%a':
                return fmt({ weekday: 'short' });
            case '%B':
                return fmt({ month: 'long' });
            case '%b':
                return fmt({ month: 'short' });
            case '%p':
                return fmt({ hour: '2-digit', hour12: true }, 'en-US').split(' ')[1];
            case '%s':
                return date.valueOf().toString();
            case '%F':
                return formatDate('%Y-%m-%d', date);
            case '%T':
                return formatDate('%H:%M:%S', date);
            case '%%':
                return '%';
            default:
                return match;
        }
    });
}

function renderPath(template: string, ...metas: MetaRecord[]) {
    return parseTemplate(template, [...metas], 'path');
}
function renderJson(template: string, ...metas: MetaRecord[]) {
    return parseTemplate(template, [...metas], 'json');
}
function renderText(template: string, ...metas: MetaRecord[]) {
    return parseTemplate(template, [...metas], 'text');
}
