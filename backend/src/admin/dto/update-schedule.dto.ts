import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { BookingFormat } from '../../common/dto/schedule.dto';
import { ScheduleDayDto } from '../../common/dto/schedule-day.dto';

export class UpdateScheduleDto {
  @ApiProperty({ enum: ['individual', 'group'], example: 'individual' })
  @IsIn(['individual', 'group'])
  format: BookingFormat;

  @ApiPropertyOptional({ example: 4, description: 'Обязательно для группового формата (1..100)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxParticipants?: number;

  @ApiProperty({
    type: [ScheduleDayDto],
    example: [
      { date: '2026-12-25', startTime: '09:00', endTime: '18:00' },
      { date: '2026-12-26', startTime: '10:00', endTime: '15:00' },
    ],
    description: 'Список рабочих календарных дат со своими часами (максимум 366). Не указанные даты — выходные.',
  })
  @IsArray()
  @ArrayMaxSize(366)
  @ValidateNested({ each: true })
  @Type(() => ScheduleDayDto)
  days: ScheduleDayDto[];

  @ApiPropertyOptional({
    example: true,
    description: 'Подтверждение принудительного удаления занятий с записями учеников',
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}
