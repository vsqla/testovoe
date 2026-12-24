import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class ScheduleDayDto {
  @ApiProperty({ example: '2026-12-25', description: 'Конкретная календарная дата (YYYY-MM-DD)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Дата в формате YYYY-MM-DD' })
  date: string;

  @ApiProperty({ example: '09:00', description: 'Начало рабочего окна в этот день' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Время в формате HH:mm' })
  startTime: string;

  @ApiProperty({ example: '18:00', description: 'Окончание рабочего окна в этот день' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Время в формате HH:mm' })
  endTime: string;
}
