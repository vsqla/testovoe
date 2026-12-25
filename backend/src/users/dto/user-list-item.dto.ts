import { ApiProperty } from '@nestjs/swagger';

export class UserListItemDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Иван' })
  firstName: string;

  @ApiProperty({ example: 'Петров' })
  lastName: string;

  @ApiProperty({ example: '79991112233' })
  phone: string;

  @ApiProperty({ example: '2026-12-25T10:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: false, description: 'Есть ли профиль преподавателя' })
  isAdmin: boolean;
}
