import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { BookingFormat } from '../../common/dto/schedule.dto';

export class UpdateScheduleDto {
  @ApiProperty({ example: [1, 2, 3, 4, 5], description: 'ISO дни недели: 1=Пн ... 7=Вс' })
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  workingDays: number[];

  @ApiProperty({ example: '09:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Время в формате HH:mm' })
  startTime: string;

  @ApiProperty({ example: '18:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Время в формате HH:mm' })
  endTime: string;

  @ApiProperty({ enum: ['individual', 'group'], example: 'individual' })
  @IsIn(['individual', 'group'])
  format: BookingFormat;

  @ApiPropertyOptional({ example: 4, description: 'Обязательно для группового формата (1..100)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxParticipants?: number;
}
