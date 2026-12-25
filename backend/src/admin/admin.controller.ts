import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { AdminMeResponseDto } from './dto/admin-profile-response.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { ScheduleDto } from '../common/dto/schedule.dto';
import { BookingDto } from '../common/dto/booking.dto';
import { CurrentUser, JwtPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
@ApiBearerAuth('jwt')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('me')
  @ApiOperation({ summary: 'Профиль администратора, ссылка на календарь и расписание' })
  @ApiResponse({ status: 200, type: AdminMeResponseDto })
  me(@CurrentUser() user: JwtPayload): AdminMeResponseDto {
    return this.admin.getMe(user.sub);
  }

  @Put('schedule')
  @ApiOperation({ summary: 'Настроить рабочие календарные даты с часами и формат записи (слот 60 мин)' })
  @ApiResponse({ status: 200, type: ScheduleDto })
  @ApiResponse({ status: 400, description: 'Некорректное расписание' })
  @ApiResponse({ status: 409, description: 'Есть записи на удаляемые занятия; нужен force' })
  updateSchedule(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateScheduleDto,
  ): Promise<ScheduleDto> {
    return this.admin.updateSchedule(user.sub, dto);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Записи в календаре администратора' })
  @ApiQuery({ name: 'from', required: false, example: '2026-12-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-12-31' })
  @ApiResponse({ status: 200, type: [BookingDto] })
  getBookings(
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): BookingDto[] {
    return this.admin.getAdminBookings(user.sub, from, to);
  }
}
