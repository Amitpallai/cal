
export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

type GenerateRecurringStartTimesInput = {
  startTime: Date;
  frequency: RecurrenceFrequency;
  interval?: number;
  timezone: string;
  occurrenceCount?: number | null;
  endDate?: Date | null;
  maxOccurrences?: number;
};

type LocalDateTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
};

function getLocalDateTime(date: Date, timezone: string): LocalDateTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    millisecond: date.getUTCMilliseconds(),
  };
}

function localDateTimeToUtc(
  local: LocalDateTime,
  timezone: string,
): Date {
  const targetUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
    local.millisecond,
  );

  let candidate = targetUtc;

  // Resolve the timezone offset iteratively.
  for (let attempt = 0; attempt < 4; attempt++) {
    const actual = getLocalDateTime(new Date(candidate), timezone);

    const actualAsUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
      actual.millisecond,
    );

    const difference = targetUtc - actualAsUtc;

    if (difference === 0) {
      return new Date(candidate);
    }

    candidate += difference;
  }

  const result = new Date(candidate);
  const actual = getLocalDateTime(result, timezone);

  if (
    actual.year !== local.year ||
    actual.month !== local.month ||
    actual.day !== local.day ||
    actual.hour !== local.hour ||
    actual.minute !== local.minute
  ) {
    throw new Error(
      "A recurring booking falls in a daylight-saving time gap.",
    );
  }

  return result;
}

function addCalendarDays(
  date: LocalDateTime,
  days: number,
): LocalDateTime {
  const result = new Date(
    Date.UTC(date.year, date.month - 1, date.day + days),
  );

  return {
    ...date,
    year: result.getUTCFullYear(),
    month: result.getUTCMonth() + 1,
    day: result.getUTCDate(),
  };
}

function addCalendarMonths(
  date: LocalDateTime,
  months: number,
): LocalDateTime {
  const firstOfTargetMonth = new Date(
    Date.UTC(date.year, date.month - 1 + months, 1),
  );

  const year = firstOfTargetMonth.getUTCFullYear();
  const month = firstOfTargetMonth.getUTCMonth() + 1;

  const lastDay = new Date(
    Date.UTC(year, month, 0),
  ).getUTCDate();

  return {
    ...date,
    year,
    month,
    day: Math.min(date.day, lastDay),
  };
}

export function generateRecurringStartTimes({
  startTime,
  frequency,
  interval = 1,
  timezone,
  occurrenceCount,
  endDate,
  maxOccurrences = 12,
}: GenerateRecurringStartTimesInput): Date[] {
  if (Number.isNaN(startTime.getTime())) {
    throw new Error("Invalid recurring booking start time.");
  }

  if (!Number.isInteger(interval) || interval < 1 || interval > 12) {
    throw new Error("Recurrence interval must be between 1 and 12.");
  }

  if (!Number.isInteger(maxOccurrences) || maxOccurrences < 1) {
    throw new Error("Maximum occurrences must be a positive integer.");
  }

  if (
    occurrenceCount !== null &&
    occurrenceCount !== undefined &&
    (!Number.isInteger(occurrenceCount) || occurrenceCount < 1)
  ) {
    throw new Error("Occurrence count must be a positive integer.");
  }

  // Validate the IANA timezone.
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    throw new Error("Invalid timezone.");
  }

  if (
    endDate &&
    (Number.isNaN(endDate.getTime()) || endDate < startTime)
  ) {
    throw new Error("The recurrence end date must be after the start.");
  }

  const requestedCount = Math.min(
    occurrenceCount ?? maxOccurrences,
    maxOccurrences,
  );

  const firstLocal = getLocalDateTime(startTime, timezone);
  const results: Date[] = [];

  for (let index = 0; index < requestedCount; index++) {
    let nextLocal: LocalDateTime;

    if (frequency === "DAILY") {
      nextLocal = addCalendarDays(firstLocal, index * interval);
    } else if (frequency === "WEEKLY") {
      nextLocal = addCalendarDays(firstLocal, index * interval * 7);
    } else if (frequency === "MONTHLY") {
      nextLocal = addCalendarMonths(firstLocal, index * interval);
    } else {
      throw new Error("Unsupported recurrence frequency.");
    }

    const nextStart = localDateTimeToUtc(nextLocal, timezone);

    if (endDate && nextStart > endDate) {
      break;
    }

    results.push(nextStart);
  }

  if (results.length === 0) {
    throw new Error("No recurring booking dates could be generated.");
  }

  return results;
}
