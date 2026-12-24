import { ApiProperty } from '@nestjs/swagger';
import { SLOT_DURATION_MINUTES } from '../time';
import { ScheduleDayDto } from './schedule-day.dto';

export type BookingFormat = 'individual' | 'group';

export class ScheduleDto {
  @ApiProperty({ enum: ['individual', 'group'], example: 'individual' })
  format: BookingFormat;

  @ApiProperty({
    example: 1,
    nullable: true,
    description: 'Максимум участников для группового формата; для индивидуального всегда 1',
  })
  maxParticipants: number | null;

  @ApiProperty({ example: SLOT_DURATION_MINUTES, description: 'Фиксированная длительность слота (минуты)' })
  slotDurationMinutes: number;

  @ApiProperty({
    type: [ScheduleDayDto],
    description: 'Рабочие календарные даты с часами. Даты вне списка считаются выходными.',
  })
  days: ScheduleDayDto[];
}
