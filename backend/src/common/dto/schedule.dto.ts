import { ApiProperty } from '@nestjs/swagger';
import { SLOT_DURATION_MINUTES } from '../time';

export type BookingFormat = 'individual' | 'group';

export class ScheduleDto {
  @ApiProperty({ example: [1, 2, 3, 4, 5], description: 'ISO дни недели: 1=Пн ... 7=Вс' })
  workingDays: number[];

  @ApiProperty({ example: '09:00' })
  startTime: string;

  @ApiProperty({ example: '18:00' })
  endTime: string;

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
}
