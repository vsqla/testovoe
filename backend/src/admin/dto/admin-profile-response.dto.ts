import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../common/dto/user.dto';
import { ScheduleDto } from '../../common/dto/schedule.dto';

export class AdminProfileDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Салон красоты', nullable: true })
  businessName: string | null;

  @ApiProperty({ example: 'a7k2m9px' })
  slug: string;

  @ApiProperty({ example: 'http://localhost:9000/book/a7k2m9px' })
  calendarUrl: string;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  createdAt: string;
}

export class AdminMeResponseDto {
  @ApiProperty({ type: UserDto })
  user: UserDto;

  @ApiProperty({ type: AdminProfileDto })
  adminProfile: AdminProfileDto;

  @ApiProperty({ type: ScheduleDto })
  schedule: ScheduleDto;
}
