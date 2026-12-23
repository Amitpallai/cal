
import { getGoogleCalendarBusyTimes } from "@/lib/google-calendar";

export async function hasGoogleCalendarConflict(input: {
  userId: string;
  startTime: Date;
  endTime: Date;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}): Promise<boolean> {
  const {
    userId,
    startTime,
    endTime,
    bufferBeforeMinutes,
    bufferAfterMinutes,
  } = input;

  const searchStart = new Date(
    startTime.getTime() - bufferBeforeMinutes * 60_000,
  );

  const searchEnd = new Date(
    endTime.getTime() + bufferAfterMinutes * 60_000,
  );

  const busyTimes = await getGoogleCalendarBusyTimes(
    userId,
    searchStart,
    searchEnd,
  );

  return busyTimes.some(
    (busy) =>
      searchStart < busy.end &&
      searchEnd > busy.start,
  );
}
