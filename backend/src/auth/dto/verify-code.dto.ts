import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { UserDto } from '../../common/dto/user.dto';

export class VerifyCodeDto {
  @ApiProperty({ example: '+7 (999) 123-45-67' })
  @IsString()
  @Matches(/^\+?[0-9\s()\-]{10,20}$/, { message: 'Некорректный формат номера телефона' })
  phone: string;

  @ApiProperty({ example: '0000', description: 'Тестовый код подтверждения' })
  @IsString()
  @Length(4, 4)
  code: string;

  @ApiPropertyOptional({ example: 'Мария' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Сидорова' })
  @IsOptional()
  @IsString()
  lastName?: string;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ type: UserDto })
  user: UserDto;
}
