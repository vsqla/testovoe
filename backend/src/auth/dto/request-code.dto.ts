import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class RequestCodeDto {
  @ApiProperty({ example: '+7 (999) 123-45-67', description: 'Номер телефона' })
  @IsString()
  @Matches(/^\+?[0-9\s()\-]{10,20}$/, { message: 'Некорректный формат номера телефона' })
  phone: string;
}

export class RequestCodeResponseDto {
  @ApiProperty({ example: '79991234567' })
  phone: string;

  @ApiPropertyOptional({ example: '0000', description: 'Тестовый код подтверждения (только в dev-режиме)' })
  devCode?: string;
}
