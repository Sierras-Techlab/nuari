import { describe, expect, it, vi } from 'vitest';
import { hasWeeklySlot, publicationIssue } from './publication-readiness.js';

const business = [{ weekday: 1, startMinute: 540, endMinute: 720 }];
const service = { id: 'service', durationMinutes: 30, staffSelectionMode: 'NO_ASSIGNMENT' as const };

describe('publicación del turnero', () => {
  it('requires a full aligned slot in the business and staff overlap', () => {
    expect(hasWeeklySlot(business, 30, 15)).toBe(true);
    expect(hasWeeklySlot([{ weekday: 1, startMinute: 541, endMinute: 574 }], 30, 15)).toBe(false);
    expect(hasWeeklySlot(business, 30, 15, [{ weekday: 2, startMinute: 540, endMinute: 720 }])).toBe(false);
    expect(hasWeeklySlot(business, 30, 15, [{ weekday: 1, startMinute: 690, endMinute: 750 }])).toBe(true);
    expect(hasWeeklySlot([{ weekday: 1, startMinute: 540, endMinute: 555 }, { weekday: 1, startMinute: 555, endMinute: 570 }], 30, 15)).toBe(true);
    expect(hasWeeklySlot([{ weekday: 7, startMinute: 1425, endMinute: 1440 }, { weekday: 1, startMinute: 0, endMinute: 15 }], 30, 15)).toBe(true);
  });

  it('checks active tenant staff and their calendars for both assignment modes', async () => {
    const tx = {
      bookingCalendar: { findFirst: vi.fn().mockResolvedValue({ weeklyWindows: business }), findMany: vi.fn().mockResolvedValue([]) },
      schedulingSettings: { findUnique: vi.fn().mockResolvedValue({ slotStepMinutes: 15 }) },
      staffService: { findMany: vi.fn().mockResolvedValue([{ staffMemberId: 'staff' }]) },
    };
    expect(await publicationIssue('org', service, tx as never)).toBeNull();
    for (const staffSelectionMode of ['CUSTOMER_CHOICE', 'AUTO_ASSIGN'] as const) {
      expect(await publicationIssue('org', { ...service, staffSelectionMode }, tx as never)).toMatch(/horario semanal/);
    }
    expect(tx.staffService.findMany).toHaveBeenCalledWith({ where: { organizationId: 'org', serviceId: 'service', staffMember: { active: true } }, select: { staffMemberId: true } });
    tx.bookingCalendar.findMany.mockResolvedValue([{ weeklyWindows: business }]);
    expect(await publicationIssue('org', { ...service, staffSelectionMode: 'AUTO_ASSIGN' }, tx as never)).toBeNull();
    tx.staffService.findMany.mockResolvedValue([]);
    expect(await publicationIssue('org', { ...service, staffSelectionMode: 'CUSTOMER_CHOICE' }, tx as never)).toMatch(/profesional activo/);
    tx.bookingCalendar.findFirst.mockResolvedValue(null);
    expect(await publicationIssue('org', service, tx as never)).toMatch(/horarios semanales/);
  });
});
