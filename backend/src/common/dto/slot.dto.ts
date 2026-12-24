import { ApiProperty } from '@nestjs/swagger';

export class SlotDto {
  @ApiProperty({ example: '09:00' })
  start: string;

  @ApiProperty({ example: '10:00' })
  end: string;

  @ApiProperty({ example: 3, description: 'Вместимость слота' })
  capacity: number;

  @ApiProperty({ example: 1, description: 'Подтверждённых записей' })
  booked: number;

  @ApiProperty({ example: 2, description: 'Свободных мест' })
  available: number;
}

export class DaySlotsDto {
  @ApiProperty({ example: '2026-12-25' })
  date: string;

  @ApiProperty({ example: true })
  workingDay: boolean;

  @ApiProperty({ type: [SlotDto] })
  slots: SlotDto[];
}

export class GetSlotsResponseDto {
  @ApiProperty({ type: [DaySlotsDto] })
  days: DaySlotsDto[];
}
