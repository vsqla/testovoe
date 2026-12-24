import { ApiProperty } from '@nestjs/swagger';
import { BookingFormat } from './schedule.dto';

export class BookingDto {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({ example: 1 })
  adminProfileId: number;

  @ApiProperty({ example: 'Иван Петров' })
  adminName: string;

  @ApiProperty({ example: 'Салон красоты', nullable: true })
  businessName: string | null;

  @ApiProperty({ example: 'a7k2m9px' })
  slug: string;

  @ApiProperty({ example: 2 })
  clientId: number;

  @ApiProperty({ example: 'Мария' })
  clientFirstName: string;

  @ApiProperty({ example: 'Сидорова' })
  clientLastName: string;

  @ApiProperty({ example: '79991234568' })
  clientPhone: string;

  @ApiProperty({ example: '2026-12-25' })
  date: string;

  @ApiProperty({ example: '10:00' })
  startTime: string;

  @ApiProperty({ example: '11:00' })
  endTime: string;

  @ApiProperty({ enum: ['individual', 'group'], example: 'individual' })
  format: BookingFormat;

  @ApiProperty({ enum: ['confirmed', 'cancelled'], example: 'confirmed' })
  status: 'confirmed' | 'cancelled';

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: null, nullable: true })
  cancelledAt: string | null;
}
