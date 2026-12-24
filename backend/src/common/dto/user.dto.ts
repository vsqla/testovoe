import { ApiProperty } from '@nestjs/swagger';

export class UserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Иван' })
  firstName: string;

  @ApiProperty({ example: 'Петров' })
  lastName: string;

  @ApiProperty({ example: '79991234567', description: 'Нормализованный номер телефона' })
  phone: string;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  createdAt: string;
}
