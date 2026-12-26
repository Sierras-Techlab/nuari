import type { TransactionContext } from '../common/transaction.js';
import type { StaffSelectionMode } from '../generated/prisma/client.js';

type WeeklyWindow = { weekday: number; startMinute: number; endMinute: number };
type PublicationService = { id: string; durationMinutes: number; staffSelectionMode: StaffSelectionMode };

// A recurring window must contain at least one start aligned to the booking step.
export function hasWeeklySlot(business: WeeklyWindow[], duration: number, step: number, staff?: WeeklyWindow[]): boolean {
  const week = 7 * 1440;
  const intervals = business.flatMap(window => {
    const intersections = staff === undefined ? [window] : staff.filter(other => other.weekday === window.weekday)
      .map(other => ({ weekday: window.weekday, startMinute: Math.max(window.startMinute, other.startMinute), endMinute: Math.min(window.endMinute, other.endMinute) }));
    return intersections.filter(part => part.endMinute > part.startMinute).map(part => ({
      start: (part.weekday - 1) * 1440 + part.startMinute, end: (part.weekday - 1) * 1440 + part.endMinute,
    }));
  }).sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of intervals) {
    const previous = merged.at(-1);
    if (previous && interval.start <= previous.end) previous.end = Math.max(previous.end, interval.end);
    else merged.push({ ...interval });
  }
  if (merged.length > 1 && merged[0]!.start === 0 && merged.at(-1)!.end === week) {
    merged.at(-1)!.end += merged[0]!.end;
  }
  return merged.some(part => Math.ceil(part.start / step) * step + duration <= part.end);
}

export async function publicationIssue(organizationId: string, service: PublicationService, tx: TransactionContext, proposedStep?: number): Promise<string | null> {
  const business = await tx.bookingCalendar.findFirst({ where: { organizationId, kind: 'BUSINESS' }, select: { weeklyWindows: true } });
  const settings = proposedStep === undefined
    ? await tx.schedulingSettings.findUnique({ where: { organizationId }, select: { slotStepMinutes: true } })
    : null;
  const step = proposedStep ?? settings?.slotStepMinutes ?? 15;
  if (!business?.weeklyWindows.length || !hasWeeklySlot(business.weeklyWindows, service.durationMinutes, step)) {
    return 'Configurá horarios semanales del negocio que permitan la duración del servicio.';
  }
  if (service.staffSelectionMode === 'NO_ASSIGNMENT') return null;
  const links = await tx.staffService.findMany({ where: { organizationId, serviceId: service.id, staffMember: { active: true } }, select: { staffMemberId: true } });
  if (!links.length) return 'Habilitá al menos un profesional activo para este servicio.';
  const calendars = await tx.bookingCalendar.findMany({
    where: { organizationId, kind: 'STAFF', staffMemberId: { in: links.map(link => link.staffMemberId) } },
    select: { weeklyWindows: true },
  });
  if (!calendars.some(calendar => hasWeeklySlot(business.weeklyWindows, service.durationMinutes, step, calendar.weeklyWindows))) {
    return 'Configurá un horario semanal del profesional habilitado que coincida con el negocio y la duración del servicio.';
  }
  return null;
}
