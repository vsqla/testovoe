import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UserDto } from '../../common/dto/user.dto';

export class RegisterAdminDto {
  @ApiProperty({ example: 'Иван' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName: string;

  @ApiProperty({ example: 'Петров' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName: string;

  @ApiProperty({ example: '+7 (999) 123-45-67' })
  @IsString()
  @Matches(/^\+?[0-9\s()\-]{10,20}$/, { message: 'Некорректный формат номера телефона' })
  phone: string;

  @ApiPropertyOptional({ example: 'Салон красоты', description: 'Название бизнеса (необязательно)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string;
}

export class RegisterAdminResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ type: UserDto })
  user: UserDto;

  @ApiProperty({ example: 'a7k2m9px', description: 'Уникальный идентификатор ссылки на календарь' })
  slug: string;

  @ApiProperty({ example: 'http://localhost:9000/book/a7k2m9px' })
  calendarUrl: string;
}

export class RegisterCurrentAdminDto {
  @ApiProperty({ example: 'Салон красоты' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  businessName?: string;
}
