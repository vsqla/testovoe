import {
  addDays,
  generateSlotStarts,
  isoWeekday,
  isValidDate,
  minutesToTime,
  slotEnd,
  timeToMinutes,
} from './time';

describe('время и слоты', () => {
  it('генерирует слоты по 60 минут внутри рабочего окна', () => {
    expect(generateSlotStarts({ startTime: '09:00', endTime: '12:00' })).toEqual([
      '09:00',
      '10:00',
      '11:00',
    ]);
    expect(generateSlotStarts({ startTime: '09:30', endTime: '11:30' })).toEqual(['09:30', '10:30']);
    expect(generateSlotStarts({ startTime: '09:00', endTime: '09:30' })).toEqual([]);
  });

  it('конвертирует время и считает конец слота', () => {
    expect(timeToMinutes('09:30')).toBe(570);
    expect(minutesToTime(570)).toBe('09:30');
    expect(slotEnd('10:00')).toBe('11:00');
  });

  it('проверяет даты и день недели без влияния таймзоны', () => {
    expect(isValidDate('2026-12-25')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('25.12.2026')).toBe(false);
    expect(isoWeekday('2026-12-21')).toBe(1); // Пн
    expect(isoWeekday('2026-12-27')).toBe(7); // Вс
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
