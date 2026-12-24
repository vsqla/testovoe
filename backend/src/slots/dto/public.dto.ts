import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ScheduleDto } from '../../common/dto/schedule.dto';

export class PublicAdminDto {
  @ApiProperty({ example: 'Иван Петров' })
  adminName: string;

  @ApiProperty({ example: 'Салон красоты', nullable: true })
  businessName: string | null;

  @ApiProperty({ example: 'a7k2m9px' })
  slug: string;

  @ApiProperty({ type: ScheduleDto })
  schedule: ScheduleDto;
}
