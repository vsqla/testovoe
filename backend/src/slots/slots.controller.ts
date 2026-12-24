import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SlotsService } from './slots.service';
import { PublicAdminDto } from './dto/public.dto';
import { GetSlotsResponseDto } from '../common/dto/slot.dto';

@ApiTags('Public')
@Controller('public')
export class SlotsController {
  constructor(private readonly slots: SlotsService) {}

  @Get(':slug')
  @ApiOperation({ summary: 'Информация о календаре администратора по ссылке' })
  @ApiParam({ name: 'slug', example: 'a7k2m9px' })
  @ApiResponse({ status: 200, type: PublicAdminDto })
  @ApiResponse({ status: 404, description: 'Календарь не найден' })
  getAdmin(@Param('slug') slug: string): PublicAdminDto {
    return this.slots.getPublicAdmin(slug);
  }

  @Get(':slug/slots')
  @ApiOperation({ summary: 'Доступные слоты на дату или диапазон дат' })
  @ApiParam({ name: 'slug', example: 'a7k2m9px' })
  @ApiQuery({ name: 'date', required: false, example: '2026-12-25', description: 'Одна дата (приоритет над from/to)' })
  @ApiQuery({ name: 'from', required: false, example: '2026-12-25' })
  @ApiQuery({ name: 'to', required: false, example: '2027-01-07' })
  @ApiResponse({ status: 200, type: GetSlotsResponseDto })
  getSlots(
    @Param('slug') slug: string,
    @Query('date') date?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): GetSlotsResponseDto {
    return this.slots.getSlots(slug, date, from, to);
  }
}
