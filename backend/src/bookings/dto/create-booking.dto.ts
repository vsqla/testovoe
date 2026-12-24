import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ example: 'a7k2m9px', description: 'Ссылка на календарь администратора' })
  @IsString()
  slug: string;

  @ApiProperty({ example: '2026-12-25' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Дата в формате YYYY-MM-DD' })
  date: string;

  @ApiProperty({ example: '10:00' })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Время в формате HH:mm' })
  startTime: string;

  @ApiProperty({ example: 'Мария' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName: string;

  @ApiProperty({ example: 'Сидорова' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName: string;

  @ApiProperty({ example: '+7 (999) 123-45-68' })
  @IsString()
  @Matches(/^\+?[0-9\s()\-]{10,20}$/, { message: 'Некорректный формат номера телефона' })
  phone: string;
}
