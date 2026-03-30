import { faker } from "@faker-js/faker";

const parseParams = (params = "") => params.split(",");

const parseDate = (v) => {
    if (!v) return new Date();
    if (v === "now") return new Date();

    if (v.endsWith("d")) {
        const days = Number(v.replace("d", ""));
        const d = new Date();
        d.setDate(d.getDate() + days);
        return d;
    }

    return new Date(v);
};

const pad = (n) => String(n).padStart(2, "0");

const formatDate = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const formatTime = (d) =>
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const formatMs = (d) =>
    String(d.getMilliseconds()).padStart(3, "0");

const formatTimezonePG = (offsetMinutes) => {
    const pad = (n) => String(n).padStart(2, "0");

    const sign = offsetMinutes <= 0 ? "+" : "-";
    const abs = Math.abs(offsetMinutes);

    const h = pad(Math.floor(abs / 60));
    const m = pad(abs % 60);

    return `${sign}${h}${m}`;
};

const formatTimezone = (offsetMinutes) => {
    const sign = offsetMinutes <= 0 ? "+" : "-";
    const abs = Math.abs(offsetMinutes);
    const h = pad(Math.floor(abs / 60));
    const m = pad(abs % 60);
    return `${sign}${h}:${m}`;
};

const parseKeyValueParams = (params = "") => {
    return params.split(",").reduce((acc, part) => {
        const [k, v] = part.split("=");
        if (k && v) acc[k.trim()] = v.trim();
        return acc;
    }, {});
};

export const expressions = {

    system: {
        uuid: () => faker.string.uuid(),
        boolean: () => faker.datatype.boolean(),
        runningNumber: (params = "", index = 0) => {
            const { start = "1", pad, step = "1" } = parseKeyValueParams(params);
            const num = Number(start) + index * Number(step);
            if (pad) {
                return String(num).padStart(Number(pad), "0");
            }
            return String(num);
        }
    },

    person: {
        fullName: () => faker.person.fullName(),
        firstName: () => faker.person.firstName(),
        lastName: () => faker.person.lastName(),
        age: () => faker.number.int({ min: 10, max: 100 }),
        gender: () => faker.person.sex(),
        phone: () => faker.phone.number(),
        phoneTH: () =>
            "0" + faker.number.int({ min: 600000000, max: 999999999 }),
        username: () => faker.internet.username(),
        email: () => faker.internet.email(),

        gmail: () =>
            `${faker.person.firstName().toLowerCase()}${faker.number.int({
                min: 1,
                max: 999
            })}@gmail.com`
    },
    patient: {
        hn: () => `07-{{number:min=01,max=03,pad=true}}-{{number:min=100000,max=999999}}`
    },
    location: {
        city: () => faker.location.city()
    },

    numeric: {
        number: (params = "") => {
            try {
                const { min = 0, max = 100, pad = false } = parseKeyValueParams(params);

                const minN = Number(min);
                const maxN = Number(max);

                const num = faker.number.int({ min: minN, max: maxN });

                if (!pad) return num;

                const width = Math.max(min.length, max.length);

                return String(num).padStart(width, "0");
            } catch (error) {
                console.log(error);

            }
        },

        float: (params = "") => {
            const [min = 0, max = 100, decimal = 2] = parseParams(params);

            return faker.number
                .float({
                    min: Number(min),
                    max: Number(max),
                    fractionDigits: Number(decimal)
                })
                .toFixed(decimal);
        },

        price: (params = "") => {
            const [min = 10, max = 50000] = parseParams(params);

            return faker.number
                .float({
                    min: Number(min),
                    max: Number(max),
                    fractionDigits: 2
                })
                .toFixed(2);
        }
    },

    text: {
        lorem: (params = "5") => faker.lorem.words(Number(params)),
        sentence: (params = "10") => faker.lorem.sentence(Number(params)),
        slug: () => faker.lorem.slug(),
        letter: (params = "") => {
            const [length = 1, casing] = parseParams(params);

            if (casing === "upper") {
                return faker.string.alpha({
                    length: Number(length),
                    casing: "upper"
                });
            }

            if (casing === "lower") {
                return faker.string.alpha({
                    length: Number(length),
                    casing: "lower"
                });
            }

            return faker.string.alpha(Number(length));
        }
    },

    date: {
        date: (params = "") => {
            try {

                const { from = "-7d", to = "now" } = parseKeyValueParams(params);

                const fromR = parseDate(from);
                const toR = parseDate(to);

                const d = faker.date.between({ from: fromR, to: toR });

                return formatDate(d);

            } catch (error) {
                console.log(error);
            }
        },

        datetime: (params = "") => {
            let d;

            if (!params) {
                d = faker.date.anytime();
            } else {
                const [from, to] = parseParams(params);

                d = faker.date.between({
                    from: parseDate(from),
                    to: parseDate(to)
                });
            }

            return `${formatDate(d)} ${formatTime(d)}`;
        },

        datetimez: (params = "") => {
            let d;

            if (!params) {
                d = faker.date.anytime();
            } else {
                const [from, to] = parseParams(params);

                d = faker.date.between({
                    from: parseDate(from),
                    to: parseDate(to)
                });
            }

            const tz = formatTimezonePG(d.getTimezoneOffset());

            return `${formatDate(d)} ${formatTime(d)} ${tz}`;
        },

        time: () => {
            const d = faker.date.anytime();
            return formatTime(d);
        },

        timez: () => {
            const d = faker.date.anytime();
            const tz = formatTimezonePG(d.getTimezoneOffset());

            return `${formatTime(d)} ${tz}`;
        },
        month: () => faker.date.month(),

        monthShort: () => faker.date.month({ abbreviated: true }),

        monthNumber: () => String(faker.number.int({ min: 1, max: 12 })).padStart(2, "0"),
    },

    helper: {
        list: (params = "") => {

            const [itemsRaw, optionsRaw] = params.split(";");

            const items = itemsRaw.split(",");

            const { count } = parseKeyValueParams(optionsRaw || "");

            const size = count ? Number(count) : faker.number.int({ min: 1, max: items.length });

            return faker.helpers.arrayElements(items, size);
        },
        enum: (params = "") => {
            const options = parseParams(params);
            return faker.helpers.arrayElement(options);
        },

        phoneTH: () =>
            "0" + faker.number.int({ min: 600000000, max: 999999999 })
    },
    custom: {
        custom: () => "{{}}"
    }
};