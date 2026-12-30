export type DateTimeString = string & { __brand__: "ISO Date-Time String. Used to create JS Date Object" };

export type DateStringShort = string & { __brand__: "Date String yyyymmdd" };
export type DateStringLong = string & { __brand__: "Date String yyyymmdd" };

export const dateTimeString = (date: Date | DateTimeString = new Date()) => {
    return typeof date === "string" ? date : (date.toISOString() as DateTimeString);
};

export const yyyymmdd = (date: Date | DateTimeString | DateStringShort) => {
    const str = typeof date === "string" ? date : date.toISOString();

    return str.split("T")[0] as DateStringShort;
};

export const dateString = (year: number, month: number, day: number) => {
    //TODO: validate ranges

    //TODO: pad the zeros

    return `${year}-${month}-${day}` as DateStringShort;
};

// JS parses ISO strings without a time (2011, 2011-07, 2011-07-04) as midnight UTC, not local time.
const isoDateOnly = /^\d{4}(-\d{2}(-\d{2})?)?$/;

// Gets a date string in a human readable format as July 4, 2011
export const dateStringLong = (date: Date | string) => {
    const parsed = typeof date === "string" ? new Date(date) : date;
    if (isNaN(parsed.getTime())) {
        throw new Error(`dateStringLong: "${String(date)}" does not parse to a valid date`);
    }
    // Format date-only strings in UTC so the calendar day doesn't shift in timezones behind UTC.
    const timeZone = typeof date === "string" && isoDateOnly.test(date) ? { timeZone: "UTC" } : {};
    return parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", ...timeZone }) as DateStringLong;
};
